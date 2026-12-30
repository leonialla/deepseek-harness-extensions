import type { Context } from '@deepseek-ai/cordis'
import type {} from '@deepseek-ai/dsh-api-remote-access'
import type {} from '@deepseek-ai/dsh-typert-registry'
import type {} from '@deepseek-ai/dsh-workspace'
import type { ManagedWorkspaceConfig, ManagedWorkspaceResult } from './types.ts'
import { dshHomePath } from '@deepseek-ai/dsh-home-paths'
import { Remote, RemoteError, TypertRemoteService } from '@deepseek-ai/dsh-typert-protocol'
import z from '@deepseek-ai/schemastery'
import { ManagedWorkspace } from './managed.ts'
import { managedWorkspaceContribution } from './remote.ts'

declare module '@deepseek-ai/cordis' { interface Context { managedWorkspace: ManagedWorkspaceController } }
export const Config = z.object({
  path: z.string().default(dshHomePath('workspaces', 'ungrouped')),
})

/** Creates the managed account only after an authorized user requests a new session. */
export default class ManagedWorkspaceController extends TypertRemoteService {
  static inject = ['workspaceRegistry', 'remoteAccess', 'typert']
  static Config = Config
  private readonly managed: ManagedWorkspace
  constructor(ctx: Context, config: ManagedWorkspaceConfig) {
    super(ctx, 'managedWorkspace')
    this.managed = new ManagedWorkspace(config.path, ctx.workspaceRegistry)
    ctx.effect(() => ctx.typert.register(managedWorkspaceContribution))
  }

  /** @param title - Initial display title. @param signal - Request lifetime. @returns Existing or newly durable native Workspace. */
  @Remote('ensure')
  async ensure(title: string, signal: AbortSignal): Promise<ManagedWorkspaceResult> {
    if (!this.ctx.remoteAccess.allows({ kind: 'global' }))
      throw new RemoteError('remote-access/denied', 'Managed workspace access denied', { action: 'managedWorkspace/ensure', reason: 'no-allow' })
    return this.managed.ensure(title, signal)
  }
}
