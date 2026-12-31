import type WorkspaceRegistry from '@deepseek-ai/dsh-workspace'
import type { ManagedWorkspaceResult } from './types.ts'
import { mkdir, realpath } from 'node:fs/promises'
import { resolve } from 'node:path'

const legacyTitles = new Set([
  'Ungrouped',
  '未分组',
  '未分類',
  'Sin agrupar',
  'Sans groupe',
  'Nicht gruppiert',
  'Без группы',
  'Sem grupo',
])

/** Resolves one durable real workspace without storing a parallel membership index. */
export class ManagedWorkspace {
  private pending: Promise<ManagedWorkspaceResult> | undefined
  constructor(private readonly path: string, private readonly registry: Pick<WorkspaceRegistry, 'resolveByPath' | 'create'>) {}

  /** Read the configured registry anchor without creating directories or workspace records. */
  async location(): Promise<string> {
    try {
      return await realpath(this.path)
    }
    catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT')
        return resolve(this.path)
      throw error
    }
  }

  /** @param title - Initial localized title; existing user titles are retained. @param signal - Caller lifetime. @returns The native Workspace record and its stable registry anchor. */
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
    if (legacyTitles.has(workspace.title) && workspace.title !== title)
      await workspace.setTitle(title)
    return { workspaceId: workspace.id, path }
  }
}
