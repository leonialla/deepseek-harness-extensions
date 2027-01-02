import type { BalanceSample } from '../src/types.ts'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, expect, it } from 'vitest'
import { BalanceEngine } from '../src/engine.ts'
import { BalanceHistoryStore } from '../src/history-store.ts'

const stores: BalanceHistoryStore[] = []
const paths: string[] = []
afterEach(async () => {
  for (const store of stores.splice(0)) store.close()
  for (const path of paths.splice(0)) await rm(path, { recursive: true, force: true })
})
async function open(path = ':memory:'): Promise<BalanceHistoryStore> {
  const store = await BalanceHistoryStore.open(path)
  stores.push(store)
  return store
}
function sample(time: number, toppedUp: string, granted = '0'): BalanceSample {
  return {
    time,
    wallets: [
      { currency: 'CNY', toppedUp, granted },
    ],
  }
}
const retention = { mode: 'off' as const, count: 2000, days: 30 }

it('imports each account once across interrupted migrations and retains every original decimal', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'balance-index-'))
  paths.push(dir)
  const path = join(dir, 'balance.sqlite')
  const first = await open(path)
  function* interrupted(): Generator<[string, readonly BalanceSample[]]> {
    yield [
      'one',
      [
        sample(1, '100.000000000000001'),
        sample(2, '99.99'),
      ],
    ]
    throw new Error('interrupted')
  }
  expect(() => first.importLegacy(interrupted())).toThrow('interrupted')
  expect(first.migrated).toBe(false)
  stores.splice(stores.indexOf(first), 1)
  first.close()
  const second = await open(path)
  second.importLegacy([
    [
      'one',
      [
        sample(1, '100.000000000000001'),
        sample(2, '99.99'),
      ],
    ],
    [
      'two',
      [
        sample(3, '7'),
      ],
    ],
  ])
  expect(second.migrated).toBe(true)
  expect(second.page('one').map(row => row.sample.wallets[0]?.toppedUp)).toEqual(['100.000000000000001', '99.99'])
  expect(second.snapshot('two', 'history', 240).sampleCount).toBe(1)
  second.importLegacy([
    [
      'one',
      [
        sample(4, '1000'),
      ],
    ],
  ])
  expect(second.page('one')).toHaveLength(2)
})

it('bounds charts while calculating every decrease across intervening recharges', async () => {
  const store = await open()
  const values = Array.from({ length: 5000 }, (_, i) => sample(i, String(i % 3 === 0
    ? 100
    : i % 3 === 1
      ? 110
      : 105)))
  store.importLegacy([
    ['one', values],
  ])
  for (const limit of [2, 3, 4, 240]) {
    const result = store.range('one', 0, 5000, limit)
    expect(result.samples.length).toBeLessThanOrEqual(limit)
    expect(result.samples[0]?.time).toBe(0)
    expect(result.samples.at(-1)?.time).toBe(4999)
    expect(result.sampleCount).toBe(5000)
    const expected = values.slice(1).reduce((total, row, i) => total + Math.max(0, Number(values[i]!.wallets[0]!.toppedUp) - Number(row.wallets[0]!.toppedUp)), 0)
    expect(result.audit?.debits).toBe(expected * 1_000_000)
  }
  expect(store.range('one', 0, 3, 2).audit).toMatchObject({ debits: 5_000_000, start: 0, end: 2 })
})

it('keeps retention, account isolation, duplicate timestamps and indexed export paging exact', async () => {
  const store = await open()
  store.importLegacy([
    [
      'other',
      [
        sample(1, '8'),
      ],
    ],
  ])
  for (let i = 0; i < 8; i++) store.append('one', sample(100, String(i)), retention, 5, 100)
  expect(store.page('one', 0, 2).map(row => row.sample.wallets[0]?.toppedUp)).toEqual(['3', '4'])
  const cursor = store.page('one', 0, 2).at(-1)!.id
  expect(store.page('one', cursor).map(row => row.sample.wallets[0]?.toppedUp)).toEqual(['5', '6', '7'])
  store.clear('one', { mode: 'count', keep: 1 }, 100)
  expect(store.page('one').map(row => row.sample.wallets[0]?.toppedUp)).toEqual(['7'])
  expect(store.page('other')).toHaveLength(1)
  store.clear('one', { mode: 'age', days: 1 }, 10 * 86_400_000)
  expect(store.page('one')).toHaveLength(1)
  store.clear('one', { mode: 'all' }, 100)
  expect(store.snapshot('one', 'history', 240).sampleCount).toBe(0)
})

it('merges exact hourly decreases and reads partial boundary hours from raw samples', async () => {
  const store = await open()
  const hour = 3_600_000
  const values = [
    sample(hour - 2, '100'),
    sample(hour - 1, '110'),
    sample(hour + 1, '105'),
    sample(hour + 2, '103'),
    sample(2 * hour + 1, '120'),
    sample(2 * hour + 2, '110'),
  ]
  store.importLegacy([
    ['one', values],
  ])
  expect(store.range('one', 0, 3 * hour, 4)).toMatchObject({
    sampleCount: 6,
    audit: { debits: 17_000_000 },
  })
  expect(store.range('one', hour + 1, 2 * hour + 2, 4)).toMatchObject({
    sampleCount: 3,
    audit: { debits: 2_000_000, start: hour + 1, end: 2 * hour + 1 },
  })
  store.clear('one', { mode: 'count', keep: 3 }, 3 * hour)
  expect(store.range('one', 0, 3 * hour, 4)).toMatchObject({
    sampleCount: 3,
    audit: { debits: 10_000_000 },
  })
})

it('preserves age and count semantics after a backwards clock jump leaves holes in insertion positions', async () => {
  const store = await open()
  const day = 86_400_000
  store.importLegacy([
    [
      'one',
      [
        sample(3 * day, '100'),
        sample(day, '90'),
        sample(4 * day, '80'),
        sample(day, '70'),
      ],
    ],
  ])
  store.clear('one', { mode: 'age', days: 1 }, 3 * day)
  expect(store.page('one').map(row => row.sample.time)).toEqual([3 * day, 4 * day])
  store.append('one', sample(5 * day, '60'), { mode: 'count', count: 3, days: 30 }, 10, 5 * day)
  expect(store.page('one').map(row => row.sample.time)).toEqual([3 * day, 4 * day, 5 * day])
})

it('publishes bounded polling snapshots and rejects an account switch during range reads', async () => {
  const store = await open()
  store.importLegacy([
    [
      'one',
      Array.from({ length: 1000 }, (_, i) => sample(i, '100')),
    ],
  ])
  let current = true
  const engine = new BalanceEngine({
    history: store,
    identify: async () => ({
      key: 'one',
      account: 'api-key',
      current: async () => current,
      query: async () => [
        { currency: 'CNY', toppedUp: '95', granted: '0' },
      ],
    }),
    read: () => { throw new Error('Legacy full-array reads must not run') },
    write: async () => { throw new Error('Legacy full-array writes must not run') },
    displayLimit: 40,
    limit: 10000,
    timeoutMs: 1000,
    retention: () => retention,
    now: () => 1001,
  })
  const client = { version: 'test', locale: 'en', timezoneOffsetSeconds: 0 }
  try {
    const data = await engine.read(client, 'api', 'history')
    expect(data.sampleCount).toBe(1001)
    expect(data.samples.length).toBeLessThanOrEqual(40)
    expect(data.historyRevision).toBeGreaterThan(1)
    expect((await engine.range(client, 0, 1002)).audit?.debits).toBe(5_000_000)
    current = false
    expect((await engine.range(client, 0, 1002)).samples).toEqual([])
  }
  finally {
    await engine.close()
  }
})
