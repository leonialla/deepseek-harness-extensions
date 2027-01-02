import type { SpendRequest } from '../src/types.ts'
import { DatabaseSync } from 'node:sqlite'
import { SessionId } from '@deepseek-ai/dsh-session'
import { expect, it } from 'vitest'
import { UsageIndex } from '../src/usage-index.ts'

function row(seq: number, cost: number | null = seq): SpendRequest {
  return {
    seq,
    time: Math.floor(seq / 3),
    kind: 'answer',
    turn: 1,
    step: seq,
    provider: 'p',
    model: 'm',
    input: 1,
    cacheRead: 0,
    cacheWrite: 0,
    output: 1,
    searches: 0,
    firstTokenMs: 1,
    durationMs: 2,
    parts: null,
    cost,
  }
}

it('pages indexed request rows without decoding the full session and preserves exact cumulative totals', () => {
  using db = new DatabaseSync(':memory:')
  const index = new UsageIndex(db)
  index.migrate()
  const id = SessionId('long')
  const rows = Array.from({ length: 10001 }, (_, i) => row(i, i % 100 === 0
    ? null
    : i))
  index.save(id, 1, 'v1', 'prices', rows)
  const all: SpendRequest[] = []
  let after: { time: number, seq: number } | undefined
  for (;;) {
    const page = index.page(id, 0, 500, after)
    all.push(...page)
    const last = page.at(-1)
    if (last === undefined)
      break
    after = { time: last.time, seq: last.seq }
  }
  expect(all).toEqual(rows)
  const summary = index.summary([id])
  expect(summary.requests).toBe(rows.length)
  expect(summary.unpricedRequests).toBe(101)
  expect(summary.total).toBe(rows.reduce((sum, row) => sum + (row.cost ?? 0), 0) / 1_000_000)
  expect(summary.points).toHaveLength(240)
  expect(summary.points.at(-1)?.total).toBe(summary.total)
  // A corrupt unrelated row proves that a small page never parses the other 10k values.
  db.prepare('UPDATE usage_rows SET value = ? WHERE seq = ?').run('not-json', 10000)
  expect(index.page(id, 0, 1)).toEqual([rows[0]])
})

it('atomically replaces attempts, rejects a stale delta base, and invalidates changed provider receipts', () => {
  using db = new DatabaseSync(':memory:')
  const index = new UsageIndex(db)
  index.migrate()
  const id = SessionId('session')
  index.save(id, 7, 'first', 'prices', [
    row(1, null),
    row(2, 20),
  ])
  expect(index.update(id, 7, 'second', 'prices', [
    row(3, 30),
  ], [1], false, 'first')).toBe(true)
  expect(index.summary([id])).toMatchObject({ requests: 2, unpricedRequests: 0, total: 0.00005 })
  expect(index.update(id, 7, 'stale', 'prices', [
    row(4),
  ], [], false, 'first')).toBe(false)
  expect(index.page(id).map(row => row.seq)).toEqual([2, 3])
  index.record({ id, created: 7, seq: 5, time: 1 }, { searches: 2, durationMs: 3 })
  expect(index.matches(id, 7, 'second', 'prices')).toBe(false)
  expect(index.receiptRevision(id, 7)).toBe(1)
  index.migrate()
  expect(index.receipts(id, 7).get(5)?.searches).toBe(2)
})
