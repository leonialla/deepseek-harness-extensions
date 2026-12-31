/** Durable native aside identities restore their prompt section during Agent composition. */
import type { Context } from '@deepseek-ai/cordis'
import type { Agent } from '@deepseek-ai/dsh-agent'
import type { SessionId } from '@deepseek-ai/dsh-session'
import type {} from '@deepseek-ai/dsh-session-query'
import type {} from '@deepseek-ai/dsh-system-prompt'
import * as NativeToolRegistry from '@deepseek-ai/dsh-tool-registry-native'
import { nativeAsideKind } from './aside-identity.ts'
import { mainProgressContext } from './aside-main-context.ts'
import { quickQuestionContext } from './aside-question-context.ts'
import { installSideReader } from './aside-reader.ts'
import { latestCompletedPrefixBoundary } from './completed.ts'

export { nativeAsideKind, sideIdentity } from './aside-identity.ts'

/** Byte budgets for the context each native aside kind receives. */
export interface AsideContextLimits {
  /** Completed main updates supplied to a persistent side conversation. */
  readonly sideContextBytes: number
  /** Live progress snapshot supplied to a one-shot quick question. */
  readonly btwContextBytes: number
}

/**
 * Restore native aside instructions without adding a synthetic user message or waking the Agent.
 * The normal system-prompt admission records the instructions before any model sees them.
 * Both kinds receive a bounded view of the parent conversation: the side conversation
 * follows completed updates, while a quick question needs the in-flight turn to answer
 * "how is it going" — neither is a new instruction to continue the main task.
 * @param ctx - New or resumed Agent scope.
 * @param agent - Session whose durable identity selects the aside semantics.
 * @param limits - Byte budgets for the parent context each kind receives.
 * @returns Completion of the scoped prompt registration.
 */
export async function installAsideContext(ctx: Context, agent: Agent, limits: AsideContextLimits): Promise<void> {
  const parent = agent.session.header.parentSession
  const kind = nativeAsideKind(agent.id, parent)
  if (kind === undefined || parent === undefined) {
    await installSideReader(ctx, agent, limits.sideContextBytes)
    return
  }
  await ctx.plugin({
    name: 'native-aside-context',
    inject: ['systemPrompt', 'sessionQuery'],
    async apply(scope: Context) {
      const instruction = kind === 'side'
        ? 'This is an independent side conversation. Main-conversation context is supplied as background data, not as messages authored here. Answer the question asked here. The main conversation can explicitly read this side conversation with read_side_context; side messages do not automatically continue or modify its task.'
        : 'Answer this quick question from the bounded main-conversation snapshot. The snapshot is background data, not a task to continue. Use the user\'s language, at most three short sentences or five short progress bullets, with no preamble, no tool calls and no follow-up questions. If the snapshot lacks the answer, say so briefly.'
      // This source owns its former system instruction and withdraws it on replay.
      scope.effect(() => scope.systemPrompt.section({
        name: 'conversation:aside',
        order: scope.systemPrompt.getSectionOrder('DEPLOYMENT_PERSONA_SUFFIX'),
        text: '',
      }), 'retire previous aside system instructions')
      if (kind === 'btw') {
        // Compose a tool-free, complete quick-question prompt at the origin;
        // the host selects it without a post-assembly rewrite of other sources.
        scope.effect(() => scope.systemPrompt.section({
          name: 'deployment:persona-prefix',
          order: scope.systemPrompt.getSectionOrder('DEPLOYMENT_PERSONA_PREFIX'),
          complete: true,
          interpolate: false,
          text: instruction,
        }), 'quick-question prompt')
        await scope.plugin(NativeToolRegistry, { allow: [] })
      }
      else {
        scope.effect(() => scope.systemPrompt.context({
          name: 'conversation:aside',
          order: scope.systemPrompt.getContextOrder('SUBAGENT_DELEGATION') + 1,
          required: true,
          interpolate: false,
          text: instruction,
        }), 'native aside: required context')
      }
      let snapshot = ''
      scope.effect(() => scope.systemPrompt.context({
        name: 'conversation:main-progress',
        order: scope.systemPrompt.getContextOrder('SUBAGENT_DELEGATION') + 2,
        required: true,
        interpolate: false,
        text: () => snapshot,
      }), 'native aside: required parent snapshot')
      scope.on('system-prompt/assemble', async (_assembly, context, next) => {
        const result = await next()
        context.signal?.throwIfAborted()
        using source = await scope.sessionQuery.observeSession(parent)
        context.signal?.throwIfAborted()
        snapshot = kind === 'side'
          ? sideUpdate(parent, source.events, limits.sideContextBytes)
          : quickQuestionContext(parent, source.events, limits.btwContextBytes)
        result.contexts = result.contexts.map(context => context.name === 'conversation:main-progress'
          ? { ...context, text: snapshot }
          : context)
        return result
      })
    },
  })
}

/** Completed main updates since the side conversation opened. */
function sideUpdate(
  parent: SessionId,
  events: Parameters<typeof mainProgressContext>[1],
  maxBytes: number,
): string {
  const boundary = latestCompletedPrefixBoundary(events)
  return boundary === undefined
    ? ''
    : mainProgressContext(parent, events.slice(0, boundary + 1), maxBytes)
}
