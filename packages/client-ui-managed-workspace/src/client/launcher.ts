import type { WorkspaceId } from '@deepseek-ai/dsh-workspace/types'
import type { ManagedWorkspaceResult } from '../types.ts'

/** One creation flight; navigation made during preparation always wins. */
export class ManagedSessionLauncher {
  private pending: Promise<void> | undefined
  private generation = 0
  private readonly lifetime = new AbortController()
  constructor(private readonly actions: {
    ensure: (signal: AbortSignal) => Promise<ManagedWorkspaceResult>
    selection: () => string
    open: (id: WorkspaceId) => Promise<void>
  }) {}

  /** Start a project-free session with deduplicated preparation. */
  async start(): Promise<void> {
    this.pending ??= this.create().finally(() => {
      this.pending = undefined
    })
    return this.pending
  }

  /** @param id - Explicitly chosen project. @returns Normal native workspace navigation. */
  async project(id: WorkspaceId): Promise<void> {
    this.generation++
    this.lifetime.signal.throwIfAborted()
    await this.actions.open(id)
  }

  /** Cancel pending preparation on plugin unload. */
  close(): void {
    this.generation++
    this.lifetime.abort()
  }

  private async create(): Promise<void> {
    const generation = ++this.generation
    const selection = this.actions.selection()
    const result = await this.actions.ensure(this.lifetime.signal)
    if (!this.lifetime.signal.aborted && this.generation === generation && this.actions.selection() === selection)
      await this.actions.open(result.workspaceId)
  }
}
