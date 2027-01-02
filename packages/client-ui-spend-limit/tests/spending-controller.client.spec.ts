import type { SpendSnapshot } from '@dsh-extensions/spend-limit/types'
import type { SpendingFrame } from '../src/client/spending-controller.ts'
import { SessionId } from '@deepseek-ai/dsh-session/types'
import { expect, it, vi } from 'vitest'
import { SpendingController } from '../src/client/spending-controller.ts'

function snapshot(enabled: boolean): SpendSnapshot {
  return {
    preferences: {
      enabledPeriods: enabled
        ? ['5h']
        : [],
      autoResume: false,
      limits: {
        '15m': 5,
        '1h': 15,
        '5h': 50,
        '1d': 100,
        '7d': 500,
        '30d': 2000,
      },
    },
    windows: [],
    paused: false,
    pending: 0,
    waiting: 0,
    pausedSessions: [],
    nextExpiry: null,
    updatedAt: 1000,
  }
}

it('does not overwrite a committed save with an older poll response', async () => {
  const read = Promise.withResolvers<SpendSnapshot>()
  const controller = new SpendingController(async () => read.promise)
  try {
    expect(await controller.mutate(async () => snapshot(true))).toBe(true)
    read.resolve(snapshot(false))
    await read.promise
    await Promise.resolve()
    expect(controller.state.getSnapshot().data?.preferences.enabledPeriods).toEqual(['5h'])
  }
  finally {
    read.resolve(snapshot(false))
    await controller.dispose()
  }
})

it('serializes settings writes and reports synchronous failures', async () => {
  const controller = new SpendingController(async () => snapshot(false))
  try {
    const mutation = Promise.withResolvers<SpendSnapshot>()
    const pending = controller.mutate(async () => mutation.promise)
    expect(await controller.mutate(async () => snapshot(false))).toBe(false)
    mutation.resolve(snapshot(true))
    expect(await pending).toBe(true)
    expect(await controller.mutate(() => {
      throw new Error('offline')
    })).toBe(false)
    expect(controller.state.getSnapshot()).toMatchObject({
      saving: false,
      toast: { success: false },
    })
  }
  finally {
    await controller.dispose()
  }
})

it('drains pending writes on disposal without publishing late feedback', async () => {
  const controller = new SpendingController(async () => snapshot(false))
  const mutation = Promise.withResolvers<SpendSnapshot>()
  const pending = controller.mutate(async () => mutation.promise)
  const before = controller.state.getSnapshot()
  let disposed = false
  const closing = controller.dispose().then(() => {
    disposed = true
  })
  await Promise.resolve()
  expect(disposed).toBe(false)
  mutation.resolve(snapshot(true))
  await pending
  await closing
  expect(controller.state.getSnapshot()).toBe(before)
})

it('shares one Host watcher, coalesces every dirty session and never polls while that stream is healthy', async () => {
  vi.useFakeTimers()
  const queued: SpendingFrame[] = []
  let wake = Promise.withResolvers<void>()
  let closed = false
  let acknowledgements = 0
  const stopped = (): boolean => closed
  const stream = {
    async* [Symbol.asyncIterator]() {
      while (!stopped()) {
        const next = queued.shift()
        if (next !== undefined) {
          yield next
          continue
        }
        wake = Promise.withResolvers<void>()
        await wake.promise
      }
    },
    dispose: async () => {
      closed = true
      wake.resolve()
    },
  }
  const query = vi.fn(async () => snapshot(false))
  const open = vi.fn(() => stream)
  const controller = new SpendingController(query, 2000, open)
  const one = controller.changes()!
  const two = controller.changes()!
  const first = one[Symbol.asyncIterator]()
  const second = two[Symbol.asyncIterator]()
  const push = (revision: number, sessions: string[], legacy = false): void => {
    queued.push({
      generation: 1,
      value: {
        revision,
        sessions: sessions.map(SessionId),
        snapshot: {
          ...snapshot(false),
          ledgerRevision: revision,
          updatedAt: revision,
        },
        ...(legacy
          ? {}
          : { historyChanged: sessions.length > 0 }),
      },
      accept: () => { acknowledgements++ },
    })
    wake.resolve()
  }
  try {
    const initialOne = first.next()
    const initialTwo = second.next()
    push(1, [])
    expect((await initialOne).value?.value.revision).toBe(1)
    expect((await initialTwo).value?.value.revision).toBe(1)
    push(2, ['one'])
    push(3, ['two'])
    await vi.advanceTimersByTimeAsync(10_000)
    expect(new Set((await first.next()).value?.value.sessions)).toEqual(new Set(['one', 'two']))
    expect((await second.next()).value?.value.revision).toBe(3)
    expect(open).toHaveBeenCalledOnce()
    expect(query).not.toHaveBeenCalled()
    expect(acknowledgements).toBe(3)
    expect(controller.state.getSnapshot().data?.ledgerRevision).toBe(3)
    const legacy = first.next()
    push(4, [], true)
    expect((await legacy).value?.value.historyChanged).toBeUndefined()
  }
  finally {
    await one.dispose()
    await two.dispose()
    await controller.dispose()
    vi.useRealTimers()
  }
})
