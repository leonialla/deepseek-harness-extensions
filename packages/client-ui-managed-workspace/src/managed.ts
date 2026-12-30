import type WorkspaceRegistry from '@deepseek-ai/dsh-workspace'
import type { ManagedWorkspaceResult } from './types.ts'
import { mkdir, realpath } from 'node:fs/promises'

/** Resolves one durable real workspace without storing a parallel membership index. */
export class ManagedWorkspace {
  private pending: Promise<ManagedWorkspaceResult> | undefined
  constructor(private readonly path: string, private readonly registry: Pick<WorkspaceRegistry, 'resolveByPath' | 'create'>) {}

  /** @param title - Initial localized title; existing user titles are retained. @param signal - Caller lifetime. @returns The native Workspace account and its execution directory. */
  async ensure(title: string, signal: AbortSignal): Promise<ManagedWorkspaceResult> {
    signal.throwIfAborted()
    this.pending ??= this.resolve(title).finally(() => {
      this.pending = undefined
    })
    const result = await this.pending
    signal.throwIfAborted()
    return result
  }

  private async resolve(title: string): Promise<ManagedWorkspaceResult> {
    await mkdir(this.path, { recursive: true })
    const path = await realpath(this.path)
    const workspace = await this.registry.resolveByPath(path) ?? await this.registry.create(path, title)
    return { workspaceId: workspace.id, path }
  }
}
