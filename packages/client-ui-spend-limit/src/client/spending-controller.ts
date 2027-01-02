import type { SpendSnapshot } from '@dsh-extensions/spend-limit/types'
import type { SpendingChangeStream, SpendingFrame, SpendingState } from './types.ts'
/** Root-owned spending polling and serialized writes; closing Settings never owns a request. */
import { createSnapshotStore } from '@deepseek-ai/dsh-client-store'

export type { SpendingChangeStream, SpendingFrame, SpendingState } from './types.ts'

/** Polls the durable ledger without overlapping reads or publishing stale pre-write results. */
export class SpendingController {
  /** Shared observations and feedback, retained independently of visible Settings panels. */
  readonly state = createSnapshotStore<SpendingState>({
    data: undefined,
    failed: false,
    saving: false,
    toast: null,
  })

  private closed = false
  private readonly lifetime = new AbortController()
  private readonly frames = createSnapshotStore<{ frame: SpendingFrame | undefined, ended: boolean }>({ frame: undefined, ended: false })
  private watching = false
  private stream: SpendingChangeStream | undefined
  private streamTask: Promise<void> | undefined
  private writtenAt = -1
  private revision = 0
  private sequence = 0
  private timer: ReturnType<typeof setTimeout> | undefined
  private read: Promise<void> | undefined
  private write: Promise<boolean> | undefined
  /** @param query - Authenticated ledger read. @param pollMs - UI refresh interval. */
  constructor(private readonly query: () => Promise<SpendSnapshot>, private readonly pollMs = 2000, private readonly openStream?: () => SpendingChangeStream) {
    if (openStream === undefined)
      this.refresh()
    else this.streamTask = this.follow()
  }

  private async follow(): Promise<void> {
    this.watching = true
    try {
      this.stream = this.openStream!()
      for await (const frame of this.stream) {
        if (this.closed)
          break
        this.frames.set({ frame, ended: false })
        if (this.write === undefined && this.accepts(frame.value.snapshot)) {
          this.state.set({
            ...this.state.getSnapshot(),
            data: frame.value.snapshot,
            failed: false,
          })
        }
        frame.accept()
      }
    }
    catch {
      if (!this.closed) {
        this.state.set({
          ...this.state.getSnapshot(),
          failed: true,
        })
      }
    }
    finally {
      this.watching = false
      this.frames.set({ frame: undefined, ended: true })
      if (!this.closed)
        this.refresh()
    }
  }

  /** A report subscribes to the already-open Host stream, rather than opening another remote watcher. */
  changes(): SpendingChangeStream | undefined {
    if (this.openStream === undefined || !this.watching)
      return undefined
    const stop = new AbortController()
    const signal = AbortSignal.any([stop.signal, this.lifetime.signal])
    const frames = this.frames
    let detach = (): void => {}
    let wake = Promise.withResolvers<void>()
    return {
      async* [Symbol.asyncIterator]() {
        let seen: SpendingFrame | undefined
        const dirty = new Set<import('@deepseek-ai/dsh-session/types').SessionId>()
        let unknownHistory = false
        let legacyHistory = false
        const notify = (): void => {
          const frame = frames.getSnapshot().frame
          for (const id of frame?.value.sessions ?? []) dirty.add(id)
          if (frame?.value.historyChanged === true && frame.value.sessions.length === 0)
            unknownHistory = true
          if (frame !== undefined && frame.value.historyChanged === undefined)
            legacyHistory = true
          wake.resolve()
        }
        const off = frames.subscribe(notify)
        notify()
        signal.addEventListener('abort', notify, { once: true })
        detach = (): void => {
          off()
          signal.removeEventListener('abort', notify)
        }
        try {
          while (!signal.aborted) {
            const current = frames.getSnapshot()
            if (current.ended)
              throw new Error('Shared spending stream ended')
            const frame = current.frame
            if (frame !== undefined && frame !== seen) {
              seen = frame
              const sessions = [...dirty]
              dirty.clear()
              const historyChanged = unknownHistory || sessions.length > 0
              const reportedSessions = unknownHistory
                ? []
                : sessions
              const value = { ...frame.value, sessions: reportedSessions }
              if (legacyHistory && !historyChanged)
                delete value.historyChanged
              else value.historyChanged = historyChanged
              unknownHistory = false
              legacyHistory = false
              yield {
                ...frame,
                value,
                accept: () => {},
              }
              continue
            }
            wake = Promise.withResolvers<void>()
            if (frames.getSnapshot() !== current)
              continue
            await wake.promise
          }
        }
        finally {
          detach()
        }
      },
      dispose: async () => {
        stop.abort()
        detach()
      },
    }
  }

  private accepts(data: SpendSnapshot): boolean {
    const current = this.state.getSnapshot().data
    if (data.ledgerRevision !== undefined && current?.ledgerRevision !== undefined) {
      return data.ledgerRevision > current.ledgerRevision
        || (data.ledgerRevision === current.ledgerRevision && data.updatedAt >= current.updatedAt)
    }
    return data.updatedAt >= this.writtenAt && data.updatedAt >= (current?.updatedAt ?? -1)
  }

  /** Refresh coalesces behind a pending read and never races a settings write. */
  readonly refresh = (): void => {
    clearTimeout(this.timer)
    if (this.closed || this.read !== undefined || this.write !== undefined)
      return
    const revision = this.revision
    this.read = Promise.resolve().then(this.query).then((data) => {
      if (!this.closed && revision === this.revision && this.accepts(data)) {
        this.state.set({
          ...this.state.getSnapshot(),
          data,
          failed: false,
        })
      }
    }, () => {
      if (!this.closed && revision === this.revision) {
        this.state.set({
          ...this.state.getSnapshot(),
          failed: true,
        })
      }
    }).finally(() => {
      this.read = undefined
      if (!this.closed && !this.watching)
        this.timer = setTimeout(this.refresh, this.pollMs)
    })
  }

  /**
   * Persist one mutation and replace observations only with its committed response.
   * @param operation - Host mutation; synchronous throws are also reported.
   * @returns Whether this mutation succeeded.
   */
  readonly mutate = async (operation: () => Promise<SpendSnapshot>): Promise<boolean> => {
    if (this.closed || this.write !== undefined)
      return Promise.resolve(false)
    this.revision++
    clearTimeout(this.timer)
    this.state.set({
      ...this.state.getSnapshot(),
      saving: true,
    })
    this.write = Promise.resolve().then(operation).then((data) => {
      if (!this.closed) {
        this.writtenAt = data.updatedAt
        this.state.set({
          ...this.state.getSnapshot(),
          data,
          failed: false,
          toast: { id: ++this.sequence, success: true },
        })
      }
      return true
    }, () => {
      if (!this.closed) {
        this.state.set({
          ...this.state.getSnapshot(),
          toast: { id: ++this.sequence, success: false },
        })
      }
      return false
    }).finally(() => {
      this.write = undefined
      if (!this.closed) {
        this.state.set({
          ...this.state.getSnapshot(),
          saving: false,
        })
        this.refresh()
      }
    })
    return this.write
  }

  /** Clear the current feedback without dismissing a newer operation. @param id - Notification identity. */
  readonly dismiss = (id: number): void => {
    if (this.state.getSnapshot().toast?.id === id) {
      this.state.set({
        ...this.state.getSnapshot(),
        toast: null,
      })
    }
  }

  /** Stop polling and drain requests before releasing the Remote connection. @returns Quiescent completion. */
  async dispose(): Promise<void> {
    this.closed = true
    this.lifetime.abort()
    await this.stream?.dispose()
    clearTimeout(this.timer)
    await Promise.allSettled([this.read, this.write, this.streamTask])
  }
}
