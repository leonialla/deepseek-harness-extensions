/** Recovery sleeps between commits and actual deadlines; other processes are probed without folding charges. */
import type { SpendLedger } from './ledger.ts'

export class RecoveryScheduler {
  private readonly stop: () => void
  private readonly probe: ReturnType<typeof setInterval>
  private deadline: ReturnType<typeof setTimeout> | undefined
  private token = ''
  private closed = false
  private active: Promise<void> | undefined
  private dirty = false

  constructor(private readonly ledger: SpendLedger, private readonly pollMs: number, private readonly recover: () => Promise<void>, private readonly report: (error: unknown) => void) {
    this.stop = ledger.onChange(this.changed)
    this.probe = setInterval(() => {
      if (ledger.changeToken() !== this.token)
        this.changed()
    }, pollMs)
    this.changed()
  }

  private readonly changed = (): void => {
    if (this.closed)
      return
    if (this.active !== undefined) {
      this.dirty = true
      return
    }
    this.dirty = false
    clearTimeout(this.deadline)
    this.active = Promise.resolve().then(async () => {
      if (this.closed)
        return
      if (this.ledger.hasPauses())
        await this.recover()
      if (this.closed)
        return
      this.token = this.ledger.changeToken()
      if (!this.ledger.hasPauses())
        return
      const snapshot = this.ledger.snapshot()
      const now = Date.now()
      let next = Infinity
      for (const row of snapshot.pausedSessions) {
        if (typeof row.resumeAt === 'number')
          next = Math.min(next, Math.max(now + this.pollMs, row.resumeAt))
      }
      // Waiting owners or claimed continuations may die without another database commit.
      if (this.ledger.needsOwnerProbe() || next <= now + this.pollMs)
        next = Math.min(next, now + this.pollMs)
      if (Number.isFinite(next))
        this.deadline = setTimeout(this.changed, Math.min(2_147_483_647, Math.max(1, next - now)))
    }).catch((error: unknown) => {
      this.report(error)
      if (!this.closed)
        this.deadline = setTimeout(this.changed, this.pollMs)
    }).finally(() => {
      this.active = undefined
      if (!this.closed && this.dirty) {
        clearTimeout(this.deadline)
        this.deadline = setTimeout(this.changed, this.pollMs)
      }
    })
  }

  async close(): Promise<void> {
    this.closed = true
    this.stop()
    clearInterval(this.probe)
    clearTimeout(this.deadline)
    await this.active
  }
}
