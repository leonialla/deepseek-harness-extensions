/** Conversation actions and revision-guarded prediction through public extension seats. @module */
import type { Context } from '@deepseek-ai/cordis'
import type {} from '@deepseek-ai/dsh-api-remotes/client'
import type {} from '@deepseek-ai/dsh-api-session-controller/client'
import type { CommandClaim } from '@deepseek-ai/dsh-client-input-trigger/client'
import type {} from '@deepseek-ai/dsh-client-locale/client'
import type {} from '@deepseek-ai/dsh-client-resources/client'
import type {} from '@deepseek-ai/dsh-client-ui-conversation/client'
import type {} from '@deepseek-ai/dsh-client-ui-renderer/client'
import type {} from '@deepseek-ai/dsh-client-ui-sidebar-right/client'
import type { PropsLocale, PropsRuntime } from '@deepseek-ai/dsh-client-ui-slots/client'
import type { SessionId } from '@deepseek-ai/dsh-session/types'
import type { ReactNode } from 'react'
import type { InteractionLocale } from '../prediction-language.ts'
import type { InteractionRequest, InteractionResult } from '../types.ts'
import type { InteractionKey } from './locales.ts'
import type { PredictionFeedback } from './types.ts'
import type { QuickQuestionBounds } from './views.tsx'
import { createSnapshotStore } from '@deepseek-ai/dsh-client-store'
import { Button, IconLoadingOutlineRegular, Tooltip } from '@deepseek-ai/dsh-client-ui-primitives/client'
import { withRemoteNamespaces } from '@dsh-extensions/core'
import { ErrorText } from '@dsh-extensions/ui-compat/client'
import { useEffect, useRef, useState } from 'react'
import { resolveInteractionLocale } from '../prediction-language.ts'
import { interactionsRemote } from '../remote.ts'
import { AsideIcon } from './AsideIcon.tsx'
import { interactionError } from './error.ts'
import css from './Interactions.module.css'
import { de, en, es, fr, ja, pt, ru, zh } from './locales.ts'
import { acceptPrediction } from './prediction.ts'
import { INTERACTION_ADDRESS, extensionInteractionsAddress as interactionAddress, extensionInteractionsResourceProvider as interactionResourceProvider, parseInteractionAddress } from './resource.ts'
import { InteractionConversation, InteractionTab, QuickQuestionOverlay, QuickQuestionPanel } from './views.tsx'

export const inject = ['remote']
const uiDependencies = [
  'sessions',
  'slots',
  'locale',
  'inputTriggers',
  'sidebarRight',
  'sidebarRightTabs',
  'resources',
  'uiConversation',
]
const NS = 'extensions.interactions'
type LocaleKey = InteractionKey
declare module '@deepseek-ai/dsh-client-ui-slots/client' { interface LocaleNamespaceMap { 'extensions.interactions': LocaleKey } }
interface Actions { run: (request: InteractionRequest, signal: AbortSignal) => Promise<InteractionResult>, open: (request: InteractionRequest) => Promise<void>, delay: number }
/** @param props - Session identity, localized launcher and independently owned action callbacks. @returns The title-bar side-conversation launcher. */
export function InteractionActions(props: Pick<PropsRuntime<'conversation.session.header.utilities'>, 'sessionId'> & PropsLocale<typeof NS> & Pick<Actions, 'open'> & { notify: (message: string) => void }): ReactNode {
  const { sessionId, t, open, notify } = props
  const [busy, setBusy] = useState(false)
  if (String(sessionId).startsWith('session-side-') || String(sessionId).startsWith('session-btw-'))
    return null
  return (
    <Tooltip
      label={busy
        ? t('loading')
        : t('side')}
      side="bottom"
      portal
    >
      <Button
        size="sm"
        variant="ghost"
        className={css.actionTrigger}
        aria-label={t('side')}
        aria-busy={busy}
        disabled={busy}
        onClick={() => {
          setBusy(true)
          void open({ kind: 'side', sessionId }).catch((failure: unknown) => {
            notify(`${t('failed')}: ${interactionError(failure, t)}`)
          }).finally(() => {
            setBusy(false)
          })
        }}
        icon={busy
          ? <IconLoadingOutlineRegular size={16} className={css.loading} />
          : <AsideIcon size={16} />}
      />
    </Tooltip>
  )
}

/** @param props - Public draft state and cancellable prediction callbacks. @returns Suggestions whose dock stays mounted while the next draft is debounced. */
export function PredictionControls(props: Pick<PropsRuntime<'conversation.input.dock'>, 'sessionId' | 'useInput' | 'inputActions'> & PropsLocale<typeof NS> & Pick<Actions, 'run' | 'delay'> & { locale: () => InteractionLocale }): ReactNode {
  const { sessionId, useInput, inputActions, t, run, delay } = props
  const input = useInput(state => state)
  const current = useRef(input)
  current.current = input
  const [feedback, setFeedback] = useState<PredictionFeedback | null>(null)
  const [busy, setBusy] = useState(false)
  const pending = useRef<AbortController | undefined>(undefined)
  const eligible = input.phase === 'plain' && Boolean(input.draft.trim()) && !input.draft.trimStart().startsWith('/') && input.attachmentIds.length === 0
  useEffect(() => {
    setBusy(false)
    if (!eligible) {
      setFeedback(null)
      return
    }
    setFeedback(previous => previous?.sessionId === sessionId
      ? previous
      : null)
    const abort = new AbortController()
    pending.current = abort
    const timer = setTimeout(() => {
      if (abort.signal.aborted)
        return
      setBusy(true)
      void run({
        kind: 'predict',
        sessionId,
        draft: input.draft,
        revision: input.draftRev,
        locale: props.locale(),
      }, abort.signal).then((result) => {
        if (!abort.signal.aborted) {
          setFeedback(result.sessionId === sessionId && result.revision === input.draftRev
            ? {
                kind: 'result',
                sessionId,
                input,
                result,
              }
            : null)
        }
      }).catch((error: unknown) => {
        if (!abort.signal.aborted) {
          setFeedback({
            kind: 'error',
            sessionId,
            input,
            error,
          })
        }
      }).finally(() => {
        if (!abort.signal.aborted)
          setBusy(false)
      })
    }, delay)
    return () => {
      clearTimeout(timer)
      abort.abort()
      pending.current = undefined
    }
  }, [
    input.draft,
    input.draftRev,
    eligible,
    sessionId,
    run,
    delay,
  ])
  if (!eligible || feedback === null || feedback.sessionId !== sessionId)
    return null
  const fresh = feedback.input.draft === input.draft && feedback.input.draftRev === input.draftRev
  if (feedback.kind === 'result' && (feedback.result.suggestion === undefined || feedback.result.suggestion === ''))
    return null
  const refreshing = busy || !fresh
  return (
    <section className={css.dock} aria-label={t('prediction')} aria-busy={refreshing}>
      <div className={css.prediction}>
        <div className={css.predictionHeader}>
          <span>{t('prediction')}</span>
          {refreshing && (
            <>
              <span role="status" aria-label={t('loading')}>
                <IconLoadingOutlineRegular size={14} className={css.loading} />
              </span>
              <Button
                size="sm"
                onClick={() => {
                  pending.current?.abort()
                  setBusy(false)
                  setFeedback(null)
                }}
              >
                {t('cancel')}
              </Button>
            </>
          )}
        </div>
        <div className={css.predictionContent}>
          {fresh && feedback.kind === 'result' && (
            <Tooltip label={t('complete')} side="top" portal>
              <Button
                size="sm"
                className={css.suggestion}
                aria-label={t('complete')}
                onClick={() => {
                  acceptPrediction(feedback.input, feedback.result, () => current.current, inputActions)
                  setFeedback(null)
                }}
              >
                {feedback.result.suggestion}
              </Button>
            </Tooltip>
          )}
          {fresh && feedback.kind === 'error' && (
            <p role="alert" className={css.notice}>
              {t('failed')}
              :
              <ErrorText error={feedback.error} summary={interactionError(feedback.error, t)} />
            </p>
          )}
        </div>
      </div>
    </section>
  )
}
/** @param ctx - Public Client services. @param config - Shared deployment options. @returns Completion of scoped Remote and UI registration. */
export async function apply(ctx: Context, config: { predictionDebounceMs?: number } = {}): Promise<void> {
  const dispose = await ctx.remote.$mount(interactionsRemote)
  ctx.effect(() => dispose)
  withRemoteNamespaces(ctx, ['interactions'], (scope) => {
    try {
      registerUi(scope, config)
    }
    catch (error) {
      console.error('@dsh-extensions/interactions Client registration failed', error)
      throw error
    }
  }, uiDependencies)
}

function registerUi(ctx: Context, config: { predictionDebounceMs?: number }): void {
  ctx.effect(() => ctx.locale.register(NS, { en, zh, ja, es, fr, de, ru, pt }))
  const t = ctx.locale.bind(NS)
  const lifetime = new AbortController()
  ctx.effect(() => () => {
    lifetime.abort()
  })
  const run = async (request: InteractionRequest, signal: AbortSignal): Promise<InteractionResult> => {
    const result = await interactionsRemote.methods['interactions/execute'].invoke(ctx.remote, { request }, AbortSignal.any([signal, lifetime.signal]))
    if (!result.ok)
      throw result.error
    return result.value
  }
  const quickQuestions = createSnapshotStore<ReadonlyMap<SessionId, SessionId>>(new Map())
  const quickBounds = createSnapshotStore<ReadonlyMap<SessionId, QuickQuestionBounds>>(new Map())
  const resolveInteraction = async (request: InteractionRequest): Promise<InteractionResult> => {
    const current = request.kind === 'btw'
      ? quickQuestions.getSnapshot().get(request.sessionId)
      : undefined
    return current === undefined
      ? run(request, lifetime.signal)
      : { sessionId: current }
  }
  const present = (request: InteractionRequest, result: InteractionResult): void => {
    if (request.kind === 'btw') {
      quickQuestions.set(new Map(quickQuestions.getSnapshot()).set(request.sessionId, result.sessionId))
    }
    else {
      ctx.sidebarRight.openResource(interactionAddress(result.sessionId), { kind: 'extension-interaction' })
    }
  }
  const open = async (request: InteractionRequest): Promise<void> => {
    present(request, await resolveInteraction(request))
  }
  const closeQuick = async (parent: SessionId): Promise<void> => {
    const child = quickQuestions.getSnapshot().get(parent)
    if (child === undefined)
      return
    await run({ kind: 'close-btw', sessionId: child }, lifetime.signal)
    const next = new Map(quickQuestions.getSnapshot())
    next.delete(parent)
    quickQuestions.set(next)
  }
  ctx.effect(() => ctx.resources.register(interactionResourceProvider(ctx.sessions, ctx.uiConversation)))
  ctx.effect(() => ctx.sidebarRightTabs.register({
    id: '@dsh-extensions/interactions',
    kind: 'extension-interaction',
    patterns: [`${INTERACTION_ADDRESS}**`],
    title: () => t('side'),
  }))
  ctx.effect(() => ctx.sidebarRight.registerCloseHandler('extension-interaction', (_parent, tab) => {
    const sessionId = parseInteractionAddress(tab.contentId)
    if (sessionId && String(sessionId).startsWith('session-side-')) {
      void run({ kind: 'reset', sessionId, cause: 'close' }, lifetime.signal).catch((error: unknown) => {
        ctx.logger.error(`${t('failed')}: ${error instanceof Error
          ? error.message
          : String(error)}`)
      })
    }
  }))
  ctx.effect(() => ctx.slots.inject('sidebar.right.pane.tab', () => ctx.slots.register({
    name: 'sidebar.right.pane.tab',
    key: '@dsh-extensions/interactions',
    locale: NS,
    children: {
      'extensions.interaction.conversation': { kind: 'single', scope: 'session' },
    },
    inject: () => ({
      reset: async (sessionId: SessionId) => open({ kind: 'reset', sessionId, cause: 'manual' }),
    }),
  }, InteractionTab)))
  ctx.effect(() => ctx.slots.inject('extensions.interaction.conversation', () => ctx.slots.register({ name: 'extensions.interaction.conversation' }, InteractionConversation)))
  ctx.effect(() => ctx.slots.inject('extensions.interaction.quick-conversation', () => ctx.slots.register({ name: 'extensions.interaction.quick-conversation' }, InteractionConversation)))
  ctx.effect(() => ctx.slots.inject('conversation.input.dock', () => ctx.slots.register({
    name: 'conversation.input.dock',
    id: 'extension-interactions',
    locale: NS,
    inject: () => ({
      run,
      delay: config.predictionDebounceMs ?? 800,
      locale: () => resolveInteractionLocale(ctx.locale.getSnapshot().active),
    }),
  }, PredictionControls)))
  ctx.effect(() => ctx.slots.inject('conversation.session.header.utilities', () => ctx.slots.register({
    name: 'conversation.session.header.utilities',
    id: 'extension-side-question',
    order: -20,
    locale: NS,
    inject: (sessionId) => {
      const actx = ctx.sessions.scope(sessionId)
      if (actx === undefined)
        throw new Error(t('errorSessionRequired'))
      const conversation = actx.get('conversation')
      if (conversation === undefined)
        throw new Error(t('errorConversationUnavailable'))
      return {
        open,
        notify: (message: string) => {
          conversation.input.for(actx).notify('error', message)
        },
      }
    },
  }, InteractionActions)))
  ctx.effect(() => ctx.slots.inject('conversation.input.dock', () => ctx.slots.register({
    name: 'conversation.input.dock',
    id: 'extension-quick-question-anchor',
    order: 10,
    inject: sessionId => ({
      hooks: { quickQuestions },
      measure: (bounds: QuickQuestionBounds | undefined) => {
        const current = quickBounds.getSnapshot()
        const previous = current.get(sessionId)
        if (bounds === undefined && previous === undefined)
          return
        if (bounds !== undefined && previous !== undefined && bounds.left === previous.left && bounds.top === previous.top && bounds.width === previous.width && bounds.height === previous.height)
          return
        const next = new Map(current)
        if (bounds === undefined)
          next.delete(sessionId)
        else next.set(sessionId, bounds)
        quickBounds.set(next)
      },
    }),
  }, QuickQuestionPanel)))
  ctx.effect(() => ctx.slots.inject('shell.overlay', () => ctx.slots.register({
    name: 'shell.overlay',
    id: 'extension-quick-question',
    locale: NS,
    children: {
      'extensions.interaction.quick-conversation': { kind: 'single', scope: 'session' },
    },
    inject: () => ({
      hooks: { quickQuestions, quickBounds },
      close: closeQuick,
    }),
  }, QuickQuestionOverlay)))
  const claim = (name: 'side' | 'btw'): CommandClaim => ({
    name,
    token: `/${name} `,
    submit: async (args, actx, attachments) => {
      if (attachments.length)
        throw new Error(t('errorTextOnly'))
      const sessionId = ctx.sessions.scopeOf(actx)
      if (!sessionId)
        throw new Error(t('errorSessionRequired'))
      const request: InteractionRequest = { kind: name, sessionId }
      const result = await resolveInteraction(request)
      present(request, result)
      if (args.trim()) {
        await ctx.sessions.using(result.sessionId, {
          source: 'extensioninteractions',
          facets: { conversation: true },
          signal: lifetime.signal,
        }, async (reference) => {
          const binding = await reference.ready
          const conversation = binding.ctx.get('conversation')
          if (conversation === undefined)
            throw new Error(t('errorConversationUnavailable'))
          const input = conversation.input.for(binding.ctx)
          input.setDraft(args)
          input.submit()
        })
      }
      return { kind: 'success' }
    },
  })
  ctx.effect(() => ctx.inputTriggers.registerSource({
    trigger: '/',
    name: 'extension-interactions',
    order: 10,
    candidates: async (_session, request) => ['side', 'btw'].filter(name => name.startsWith(request.query)).map(name => ({
      name,
      label: t(name as 'side' | 'btw'),
    })),
    onPick: pick => ({
      claim: claim(pick.candidate.name === 'side'
        ? 'side'
        : 'btw'),
    }),
    matchSpace: (_session, token) => token === '/side' || token === '/btw'
      ? {
          claim: claim(token === '/side'
            ? 'side'
            : 'btw'),
        }
      : undefined,
    matchEnter: async (_session, line) => /^\/(?:side|btw)(?:\s|$)/u.test(line)
      ? {
          claim: claim(line.startsWith('/side')
            ? 'side'
            : 'btw'),
        }
      : undefined,
    matchClaim: async (_session, token) => token === '/side' || token === '/btw'
      ? claim(token === '/side'
          ? 'side'
          : 'btw')
      : undefined,
  }))
}
