import type { SessionId } from '@deepseek-ai/dsh-session'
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
    create: (id: WorkspaceId) => Promise<SessionId>
    open: (id: SessionId) => void | Promise<void>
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
    const generation = ++this.generation
    this.lifetime.signal.throwIfAborted()
    await this.openNew(id, generation, this.actions.selection())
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
      await this.openNew(result.workspaceId, generation, selection)
  }

  private async openNew(id: WorkspaceId, generation: number, selection: string): Promise<void> {
    this.lifetime.signal.throwIfAborted()
    const sessionId = await this.actions.create(id)
    if (!this.lifetime.signal.aborted && this.generation === generation && this.actions.selection() === selection)
      await this.actions.open(sessionId)
  }
}
