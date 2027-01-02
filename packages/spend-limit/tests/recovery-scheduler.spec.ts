import { SessionId } from '@deepseek-ai/dsh-session'
import { afterEach, expect, it, vi } from 'vitest'
import { DEFAULT_PREFERENCES, SpendLedger } from '../src/ledger.ts'
import { RecoveryScheduler } from '../src/recovery-scheduler.ts'

afterEach(() => vi.useRealTimers())

it('stays off the aggregation path when idle, wakes for local pauses and sleeps through a manual pause', async () => {
  vi.useFakeTimers()
  const ledger = await SpendLedger.open(':memory:')
  const snapshot = vi.spyOn(ledger, 'snapshot')
  const recover = vi.fn(async () => {
    ledger.claimBlockedSessions()
  })
  const scheduler = new RecoveryScheduler(ledger, 1000, recover, (error) => {
    throw error
  })
  try {
    await vi.advanceTimersByTimeAsync(10_000)
    expect(recover).not.toHaveBeenCalled()
    expect(snapshot).not.toHaveBeenCalled()
    ledger.configure({
      ...DEFAULT_PREFERENCES,
      enabledPeriods: ['15m'],
      autoResume: false,
    })
    const full = ledger.reserve(5_000_000)
    if (full.kind !== 'reserved')
      throw new Error('Expected reservation')
    ledger.settle(full.id, 5_000_000)
    ledger.reserve(1_000_000)
    const id = ledger.waitForSession(SessionId('waiting'), 1_000_000)
    ledger.blockSession(id)
    await vi.advanceTimersByTimeAsync(1000)
    const count = recover.mock.calls.length
    await vi.advanceTimersByTimeAsync(10_000)
    expect(recover.mock.calls.length).toBe(count)
    ledger.resume()
    await vi.advanceTimersByTimeAsync(1000)
    expect(recover.mock.calls.length).toBeGreaterThan(count)
  }
  finally {
    await scheduler.close()
    ledger.close()
  }
})

it('expires cached totals even for disabled windows without aging out pending requests', async () => {
  let time = 1000
  const ledger = await SpendLedger.open(':memory:', () => time)
  try {
    ledger.configure({
      ...DEFAULT_PREFERENCES,
      enabledPeriods: ['15m'],
      autoResume: true,
    })
    const charge = ledger.reserve(1_000_000)
    const pending = ledger.reserve(2_000_000)
    if (charge.kind !== 'reserved' || pending.kind !== 'reserved')
      throw new Error('Expected admitted requests')
    ledger.settle(charge.id, 1_000_000)
    ledger.disableAll()
    expect(ledger.snapshot().windows[0]).toMatchObject({ spent: 1, reserved: 2 })
    time += 900_000
    expect(ledger.snapshot().windows[0]).toMatchObject({ spent: 0, reserved: 2 })
    expect(ledger.snapshot().windows[1]?.spent).toBe(1)
  }
  finally {
    ledger.close()
  }
})
