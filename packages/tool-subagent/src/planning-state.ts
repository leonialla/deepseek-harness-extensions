import type { Context } from '@deepseek-ai/cordis'
import type {} from '@deepseek-ai/dsh-agent-preset-registry'
import type {} from '@deepseek-ai/dsh-plan-mode'
import type { Session } from '@deepseek-ai/dsh-session'
import type { AssembleContext } from '@deepseek-ai/dsh-system-prompt'

/** Read the pending plan selection before step admission, including isolated preset controllers. */
export function planningState(ctx: Context): (context: AssembleContext) => boolean {
  const logged = new WeakMap<Session, boolean>()
  ctx.on('session/event', (session, event) => {
    if (event.type === 'plan/mode')
      logged.set(session, event.data.active)
  })
  return ({ agent, session = agent?.session }) => {
    if (agent !== undefined) {
      const controller = ctx.get('agentPresets')?.serviceFor(agent, 'planMode') ?? agent.ctx.get('planMode')
      const selection = controller?.get(agent)
      if (selection !== undefined)
        return selection.pending ?? selection.active
    }
    if (session === undefined)
      return false
    if (!logged.has(session))
      logged.set(session, session.snapshotEvents().findLast(event => event.type === 'plan/mode')?.data.active ?? false)
    return logged.get(session) === true
  }
}
