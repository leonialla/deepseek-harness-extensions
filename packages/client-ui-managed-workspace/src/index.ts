import type { Context } from '@deepseek-ai/cordis'
import type {} from '@deepseek-ai/dsh-agent'
import type {} from '@deepseek-ai/dsh-api-remote-access'
import type {} from '@deepseek-ai/dsh-typert-registry'
import type {} from '@deepseek-ai/dsh-working-directory'
import type {} from '@deepseek-ai/dsh-workspace'
import type { ManagedWorkspaceConfig, ManagedWorkspaceResult } from './types.ts'
import { dshHomePath } from '@deepseek-ai/dsh-home-paths'
import { Remote, RemoteError, TypertRemoteService } from '@deepseek-ai/dsh-typert-protocol'
import z from '@deepseek-ai/schemastery'
import { ManagedWorkspace } from './managed.ts'
import { managedWorkspaceContribution } from './remote.ts'
import { ManagedSessionDirectories } from './session-directory.ts'

declare module '@deepseek-ai/cordis' { interface Context { managedWorkspace: ManagedWorkspaceController } }
export const Config = z.object({
  path: z.string().default(dshHomePath('workspaces', 'ungrouped')),
  sessionRoot: z.string().default(dshHomePath('workspaces')),
})

/** Creates the managed account only after an authorized user requests a new session. */
export default class ManagedWorkspaceController extends TypertRemoteService {
  static inject = [
    'workspaceRegistry',
    'workingDirectory',
    'remoteAccess',
    'typert',
  ]

  static Config = Config
  private readonly managed: ManagedWorkspace
  constructor(ctx: Context, config: ManagedWorkspaceConfig) {
    super(ctx, 'managedWorkspace')
    this.managed = new ManagedWorkspace(config.path, ctx.workspaceRegistry)
    ctx.effect(() => ctx.typert.register(managedWorkspaceContribution))
    const directories = new ManagedSessionDirectories(config.path, config.sessionRoot)
    ctx.on('agent/created', async ({ agent, source, signal }) => {
      const directory = await directories.prepare(agent.session.header, source, signal, ctx.workingDirectory.get(agent.session))
      if (directory !== undefined)
        await ctx.workingDirectory.set(agent, directory, signal)
    }, { prepend: true })
  }

  /** @param title - Initial display title. @param signal - Request lifetime. @returns Existing or newly durable native Workspace. */
  @Remote('ensure')
  async ensure(title: string, signal: AbortSignal): Promise<ManagedWorkspaceResult> {
    if (!this.ctx.remoteAccess.allows({ kind: 'global' }))
      throw new RemoteError('remote-access/denied', 'Managed workspace access denied', { action: 'managedWorkspace/ensure', reason: 'no-allow' })
    return this.managed.ensure(title, signal)
  }

  /** Return the configured managed anchor for display without creating a workspace. */
  @Remote('location')
  async location(): Promise<string> {
    if (!this.ctx.remoteAccess.allows({ kind: 'global' }))
      throw new RemoteError('remote-access/denied', 'Managed workspace access denied', { action: 'managedWorkspace/location', reason: 'no-allow' })
    return this.managed.location()
  }
}
