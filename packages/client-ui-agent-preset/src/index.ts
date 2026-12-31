/** Permissioned mode changes use public maintenance and preset recomposition APIs. */
import type { Context } from '@deepseek-ai/cordis'
import type {} from '@deepseek-ai/dsh-agent-preset-registry'
import type {} from '@deepseek-ai/dsh-api-remote-access'
import type {} from '@deepseek-ai/dsh-api-session-controller'
import type { SessionId } from '@deepseek-ai/dsh-session'
import type {} from '@deepseek-ai/dsh-session-store'
import type {} from '@deepseek-ai/dsh-typert-registry'
import type {} from './types.ts'
import { Service } from '@deepseek-ai/cordis'
import { Remote, RemoteError, TypertRemoteService } from '@deepseek-ai/dsh-typert-protocol'
import z from '@deepseek-ai/schemastery'
import { modeFailureProjection } from './mode-failure-projection.ts'
import { modeContribution } from './remote.ts'

declare module '@deepseek-ai/cordis' { interface Context { extensionModes: ModeController } }
/** Specialized-mode ordering retained independently of original settings. */
export const Config = z.object({
  modeOrder: z.array(z.string()).default(['security', 'reverse', 'writing']).volatile(),
})
/** Owns mode changes without taking ownership of the normal Session writer. */
export default class ModeController extends TypertRemoteService {
  static inject = [
    'agentPresets',
    'sessionController',
    'remoteAccess',
    'typert',
    'sessions',
    'sessionProjections',
  ]

  static Config = Config
  constructor(ctx: Context) {
    super(ctx, 'extensionModes')
    ctx.effect(() => ctx.typert.register(modeContribution))
  }

  protected async [Service.init](): Promise<void> {
    await this.ctx.sessionProjections.register(modeFailureProjection)
  }

  /** @param sessionId - Exact authorized Session. @param id - Registered preset identity. @param signal - Cancellation before changing composition. @returns The identity committed to the original Session log. */
  @Remote({
    resources: {
      session: (sessionId: SessionId) => sessionId,
    },
  })
  async change(sessionId: SessionId, id: string, signal: AbortSignal): Promise<{ id: string }> {
    if (!this.ctx.remoteAccess.allows({ kind: 'session', id: sessionId }))
      throw new RemoteError('remote-access/denied', 'Mode selection access denied', { action: 'extensionModes/change', reason: 'no-allow' })
    signal.throwIfAborted()
    const result = await this.ctx.sessionController.resolveAgent(sessionId)
    if ('error' in result)
      throw result.error
    const agent = result.agent
    if (agent.status !== 'idle')
      throw new RemoteError('extension-modes/refused', 'Wait for the current task to finish before changing modes.', { reason: 'busy' })
    return agent.runMaintenance(async (maintenance) => {
      AbortSignal.any([signal, maintenance]).throwIfAborted()
      if (this.ctx.agentPresets.presetForSession(agent.session) === id)
        return { id }
      const preset = await this.ctx.agentPresets.recompose(agent.ctx, id)
      agent.session.append('agent-preset/selected', { agentPreset: preset.id })
      if (!await this.ctx.sessions.flush(agent.session))
        throw new RemoteError('extension-modes/refused', 'The mode changed in memory but its log could not be flushed. Reopen this conversation before retrying.', { reason: 'persistence-failed' })
      return { id: preset.id }
    })
  }
}
