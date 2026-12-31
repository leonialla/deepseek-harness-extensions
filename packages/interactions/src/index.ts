import type { Context } from '@deepseek-ai/cordis'
import type { AgentHandle, ModelSelection } from '@deepseek-ai/dsh-agent'
import type {} from '@deepseek-ai/dsh-agent-preset-registry'
import type {} from '@deepseek-ai/dsh-api-remote-access'
import type {} from '@deepseek-ai/dsh-api-session-controller'
import type {} from '@deepseek-ai/dsh-permission-presets'
import type {} from '@deepseek-ai/dsh-session-persistence'
import type {} from '@deepseek-ai/dsh-session-store'
import type {} from '@deepseek-ai/dsh-typert-registry'
import type {} from '@deepseek-ai/dsh-working-directory'
import type { InteractionConfig, InteractionRequest, InteractionResult } from './types.ts'
import { Buffer } from 'node:buffer'
/** Independent owners for persistent side questions, quick questions and predictions. @module */
import { randomUUID } from 'node:crypto'
import { Service } from '@deepseek-ai/cordis'
import { installModelSelection } from '@deepseek-ai/dsh-agent'
import { HarnessError, ReasoningEffortId } from '@deepseek-ai/dsh-llm'
import { setSandboxMode } from '@deepseek-ai/dsh-sandbox-policy'
import { SessionId } from '@deepseek-ai/dsh-session'
import { Remote, RemoteError, TypertRemoteService } from '@deepseek-ai/dsh-typert-protocol'
import { setApprovalPolicy } from '@deepseek-ai/dsh-user-approval'
import z from '@deepseek-ai/schemastery'
import { installAsideContext } from './aside-context.ts'
import { currentSide, nativeAsideKind, sideIdentity } from './aside-identity.ts'
import { predictionTurn, predictionTurnProjection } from './prediction-turn.ts'
import { completedPredictionEvents, predictionContext, predictionReasoningEffort, PredictionRequests, predictionSurface, requestPrediction } from './prediction.ts'
import { interactionContribution } from './remote.ts'

export type { InteractionRequest, InteractionResult } from './types.ts'
declare module '@deepseek-ai/cordis' { interface Context { interactions: InteractionController } }
/** Validated deployment limits; no unbounded draft or model output enters a request. */
export const Config: z<Partial<InteractionConfig>, InteractionConfig> = z.object({
  sideContextBytes: z.natural().min(1024).default(32000),
  btwContextBytes: z.natural().min(1024).default(12000),
  btwMaxTokens: z.natural().min(1).default(1024),
  btwReasoningEffort: z.string().default('low'),
  clearOnClose: z.boolean().default(false),
  predictionMaxTokens: z.natural().min(1).default(512),
  predictionReasoningEffort: z.string().default('off'),
  predictionContextBytes: z.natural().min(1024).default(12000),
  predictionSuggestionBytes: z.natural().min(1).default(1024),
  predictionDraftBytes: z.natural().min(1).default(16000),
  predictionTimeoutMs: z.natural().min(1).max(2147483647).default(30000),
  predictionDebounceMs: z.natural().min(1).default(800),
})
/** Owns only handles this extension creates; ordinary API writers retain their original owner. */
export default class InteractionController extends TypertRemoteService {
  static inject = [
    'agents',
    'agentPresets',
    'sessionController',
    'sessions',
    'sessionQuery',
    'sessionProjections',
    'remoteAccess',
    'llm',
    'typert',
  ]

  static Config = Config
  private readonly handles = new Map<SessionId, AgentHandle>()
  private readonly queues = new Map<SessionId, Promise<InteractionResult>>()
  private readonly predictions = new PredictionRequests()
  private readonly bindings = new Map<SessionId, import('@deepseek-ai/cordis').Fiber>()
  private closed = false
  constructor(ctx: Context, private readonly config: InteractionConfig) {
    super(ctx, 'interactions')
    ctx.effect(() => ctx.typert.register(interactionContribution))
    ctx.on('agent/created', async ({ agent }) => {
      const binding = agent.ctx.plugin({
        name: 'extension-interaction-agent',
        apply: async (scope: Context) => installAsideContext(scope, agent, config),
      })
      await binding
      this.bindings.set(agent.id, binding)
    })
    ctx.on('agent/disposed', ({ agent }) => {
      this.bindings.delete(agent.id)
    })
    ctx.effect(() => async () => {
      this.closed = true
      await this.predictions.close()
      await Promise.allSettled(this.queues.values())
      const results = await Promise.allSettled([
        ...this.handles.values(),
      ].map(async handle => handle.dispose()))
      const scopes = await Promise.allSettled([
        ...this.bindings.values(),
      ].map(async (binding) => {
        await binding.dispose()
      }))
      const errors = [
        ...results,
        ...scopes,
      ].filter(result => result.status === 'rejected').map((result): unknown => result.reason)
      if (errors.length)
        throw new AggregateError(errors, 'Interaction agents could not all close')
      this.handles.clear()
      this.bindings.clear()
    })
  }

  protected async [Service.init](): Promise<void> {
    await this.ctx.sessionProjections.register(predictionTurnProjection)
  }

  /**
   * Authorize, serialize and execute one interaction for an exact Session.
   * @param request - Parent or child identity and operation.
   * @param signal - Peer cancellation before publication or during prediction.
   * @returns Published child identity or a revision-bound unsent prediction.
   */
  @Remote({
    resources: {
      session: (request: InteractionRequest) => request.sessionId,
    },
  })
  async execute(request: InteractionRequest, signal: AbortSignal): Promise<InteractionResult> {
    this.authorize(request.sessionId)
    if (this.closed)
      throw new RemoteError('extension-interactions/refused', 'Interaction service is closing', { reason: 'closing' })
    signal.throwIfAborted()
    if (request.kind === 'predict') {
      try {
        return await this.predict(request, signal)
      }
      catch (error) {
        if (error instanceof HarnessError) {
          throw new RemoteError('extension-interactions/prediction-failed', error.message, { code: error.code })
        }
        throw error
      }
    }
    if (request.kind === 'close-btw') {
      using source = await this.ctx.sessionQuery.observeSession(request.sessionId)
      const parent = source.header.parentSession
      if (parent === undefined || nativeAsideKind(request.sessionId, parent) !== 'btw')
        throw new RemoteError('extension-interactions/refused', 'Only a quick question can be closed', { reason: 'quick-only' })
      this.authorize(parent)
      await this.predictions.stop(request.sessionId)
      const agent = this.ctx.agents.get(request.sessionId)
      agent?.cancel({ kind: 'user' })
      await agent?.whenIdle()
      await this.handles.get(request.sessionId)?.dispose()
      this.handles.delete(request.sessionId)
      return { sessionId: request.sessionId }
    }
    let parent = request.sessionId
    if (request.kind === 'reset') {
      using source = await this.ctx.sessionQuery.observeSession(parent)
      const owner = source.header.parentSession
      if (!owner || nativeAsideKind(parent, owner) !== 'side')
        throw new RemoteError('extension-interactions/refused', 'Only a native side conversation can be reset', { reason: 'side-only' })
      parent = owner
      this.authorize(parent)
    }
    const previous = this.queues.get(parent)
    const operation = (async (): Promise<InteractionResult> => {
      if (previous)
        await Promise.allSettled([previous])
      signal.throwIfAborted()
      const run = async (): Promise<InteractionResult> => this.open(parent, request, signal)
      // Deterministic child identities use the original persistence writer claim across processes.
      return run()
    })()
    this.queues.set(parent, operation)
    try {
      return await operation
    }
    finally {
      if (this.queues.get(parent) === operation)
        this.queues.delete(parent)
    }
  }

  private authorize(id: SessionId): void {
    if (!this.ctx.remoteAccess.allows({ kind: 'session', id }))
      throw new RemoteError('remote-access/denied', 'Interaction access denied', { action: 'interactions/execute', reason: 'no-allow' })
  }

  private async open(parent: SessionId, request: Exclude<InteractionRequest, { kind: 'predict' | 'close-btw' }>, signal: AbortSignal): Promise<InteractionResult> {
    const current = request.kind === 'btw'
      ? undefined
      : await currentSide(this.ctx, parent)
    if (current && (request.kind !== 'reset' || current.id !== request.sessionId || (request.cause === 'close' && !this.config.clearOnClose)))
      return { sessionId: current.id }
    if (request.kind === 'reset' && current) {
      this.authorize(current.id)
      const agent = this.ctx.agents.get(current.id)
      agent?.cancel({ kind: 'user' })
      await agent?.whenIdle()
      const handle = this.handles.get(current.id)
      if (handle) {
        await handle.dispose()
        this.handles.delete(current.id)
      }
    }
    const generation = (current?.generation ?? -1) + 1
    if (!Number.isSafeInteger(generation))
      throw new TypeError('Side generation is exhausted')
    const id = request.kind === 'btw'
      ? SessionId(`session-btw-${randomUUID()}`)
      : sideIdentity(parent, generation)
    this.authorize(id)
    using source = await this.ctx.sessionQuery.observeSession(request.kind === 'reset' && current
      ? current.id
      : parent, { projectionMode: 'all' })
    const preset = source.events.findLast(event => event.type === 'agent-preset/selected')?.data.agentPreset ?? source.header.agentPreset
    const directory = source.events.findLast(event => event.type === 'workspace-root/change')?.data.cwd ?? source.header.cwd
    const selection = source.events.findLast(event => event.type === 'model/selection')?.data ?? source.events.findLast(event => event.type === 'request/header')?.data.header.config
    const options: ModelSelection | undefined = selection === undefined
      ? undefined
      : {
          provider: selection.provider,
          model: selection.model,
          ...selection.reasoningEffort === undefined
            ? {}
            : {
                reasoningEffort: ReasoningEffortId(selection.reasoningEffort),
              },
        }
    const quick = request.kind === 'btw'
    let effort: ReasoningEffortId | undefined
    if (quick && options && this.config.btwReasoningEffort) {
      const model = await this.ctx.llm.resolveModelInfo(options.provider, options.model)
      if (model.reasoning?.efforts.some(row => String(row.id) === this.config.btwReasoningEffort))
        effort = ReasoningEffortId(this.config.btwReasoningEffort)
    }
    const handle = await this.ctx.agents.create({
      sessionId: id,
      signal,
      meta: {
        parentSession: parent,
        origin: 'side',
        ...directory === undefined
          ? {}
          : { cwd: directory },
        ...preset === undefined
          ? {}
          : { agentPreset: preset },
      },
      agentOptions: {
        ...options,
        ...effort === undefined
          ? {}
          : { reasoningEffort: effort },
        ...quick
          ? { maxTokens: this.config.btwMaxTokens }
          : {},
      },
      setup: async (scope, agent) => {
        installModelSelection(scope)
        if (!quick && preset !== undefined && preset !== '')
          await this.ctx.agentPresets.mount(scope, preset)
        const permission = scope.get('permissionPresets')
        if (quick) {
          if (!permission)
            throw new RemoteError('extension-interactions/refused', 'Quick questions require read-only permission enforcement', { reason: 'read-only' })
          permission.set(agent.session, 'read-only')
        }
        else {
          const choice = source.projections?.values.permissions?.currentValue
          if (choice != null && choice !== '' && choice !== 'custom')
            permission?.set(agent.session, choice)
          const sandbox = source.events.findLast(event => event.type === 'sandbox/mode')
          const approval = source.events.findLast(event => event.type === 'approval/policy')
          if (sandbox?.type === 'sandbox/mode')
            setSandboxMode(agent.session, sandbox.data.mode)
          if (approval?.type === 'approval/policy')
            setApprovalPolicy(agent.session, approval.data.policy)
        }
      },
    })
    this.handles.set(id, handle)
    try {
      if (!await this.ctx.sessions.flush(handle.agent.session))
        throw new RemoteError('extension-interactions/refused', 'Interaction session was not durably acknowledged', { reason: 'persistence' })
      return { sessionId: id }
    }
    catch (error) {
      await handle.dispose()
      this.handles.delete(id)
      throw error
    }
  }

  private async predict(request: Extract<InteractionRequest, { kind: 'predict' }>, signal: AbortSignal): Promise<InteractionResult> {
    if (Buffer.byteLength(request.draft) > this.config.predictionDraftBytes)
      throw new RemoteError('extension-interactions/refused', 'Draft exceeds prediction limit', { reason: 'draft-limit' })
    if (request.draft !== '')
      return { sessionId: request.sessionId, revision: request.revision, suggestion: '' }
    return this.predictions.run(request.sessionId, AbortSignal.any([
      signal,
      AbortSignal.timeout(this.config.predictionTimeoutMs),
    ]), async (cancellation) => {
      const result = await this.ctx.sessionController.resolveAgent(request.sessionId)
      if ('error' in result)
        throw result.error
      const agent = result.agent
      if (request.draft === '') {
        const completed = agent.session.snapshotEvents().reduce<number | null>(predictionTurn, null)
        if (agent.status !== 'idle' || completed === null || completed !== request.afterTurnSeq)
          return { sessionId: agent.id, revision: request.revision, suggestion: '' }
      }
      const route = agent.model.current()
      if (!route)
        throw new RemoteError('extension-interactions/refused', 'Select a model before requesting input predictions', { reason: 'model-required' })
      const model = await this.ctx.llm.resolveModelInfo(route.provider, route.model, cancellation)
      const reasoningEffort = predictionReasoningEffort(model.reasoning, this.config.predictionReasoningEffort)
      const surface = predictionSurface(agent.id, agent.session.header.parentSession, request.draft)
      const parent = agent.session.header.parentSession ?? agent.id
      this.authorize(parent)
      using source = await this.ctx.sessionQuery.observeSession(parent)
      const context = predictionContext(surface, completedPredictionEvents(source.events), agent.status, this.config.predictionContextBytes)
      const suggestion = await requestPrediction({
        session: agent.session,
        surface,
        draft: request.draft,
        revision: request.revision,
        ...(request.afterTurnSeq === undefined
          ? {}
          : { afterTurnSeq: request.afterTurnSeq }),
        context,
        locale: request.locale,
        ...route,
        ...(reasoningEffort === undefined
          ? {}
          : { reasoningEffort }),
        signal: cancellation,
        maxTokens: this.config.predictionMaxTokens,
        maxSuggestionBytes: this.config.predictionSuggestionBytes,
        stream: options => this.ctx.llm.stream(options),
      })
      return { sessionId: agent.id, suggestion, revision: request.revision }
    })
  }
}
