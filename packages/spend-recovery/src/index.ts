import type { Context } from '@deepseek-ai/cordis'
import type { Agent } from '@deepseek-ai/dsh-agent'
import type {} from '@deepseek-ai/dsh-api-session-controller'
import type {} from '@dsh-extensions/spend-limit'
import type { SpendContinuationHandler } from '@dsh-extensions/spend-limit/continuation'
import type { RecoveryServices } from './types.ts'
import { HarnessError } from '@deepseek-ai/dsh-llm'

/** Service owners needed for ordinary conversation restoration. */
export const inject = [
  'spendLimit',
  'sessionController',
  'sessions',
  'agents',
]
export const name = 'spend-recovery'

/**
 * Restore through the original API controller and retain its durable flush barrier.
 * @param services - Original conversation and Session owners.
 * @returns Cancellation-aware restoration provider; unavailable writers retain their ledger claim.
 */
export function restorationFor(services: RecoveryServices): SpendContinuationHandler {
  return async (claim, signal) => {
    signal.throwIfAborted()
    const result = await services.controller.resolveAgent(claim.sessionId)
    signal.throwIfAborted()
    if ('error' in result) {
      if (result.error.code === 'session/not-found')
        return 'missing'
      throw result.error
    }
    return {
      agent: result.agent,
      flush: async () => {
        signal.throwIfAborted()
        if (!await services.sessions.flush(result.agent.session)) {
          throw new HarnessError('The recovered continuation was not durably acknowledged.', 'SPEND_CONTINUATION_NOT_DURABLE')
        }
      },
    }
  }
}

/** Ordinary conversations retain API ownership; side and delegated Agents have other lifecycle owners. */
export function capturable(agent: Agent | undefined): boolean {
  return agent !== undefined && agent.session.header.origin !== 'side' && agent.session.header.origin !== 'subagent'
}

/**
 * Register one draining recovery provider without replacing the original session controller.
 * @param ctx - Profile owner whose original API owns restoration and persistence.
 */
export function apply(ctx: Context): void {
  ctx.effect(() => ctx.spendLimit.registerContinuation(restorationFor({
    controller: ctx.sessionController,
    sessions: ctx.sessions,
  }), id => capturable(ctx.agents.get(id))))
}
