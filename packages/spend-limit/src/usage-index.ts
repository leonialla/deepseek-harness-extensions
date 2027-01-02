import type { SessionId } from '@deepseek-ai/dsh-session'
/** SQLite estimates are a cache keyed by session revision and rates. Auxiliary counters are independent receipts. */
import type { DatabaseSync } from 'node:sqlite'
import type { AuxiliaryUsage } from './session-usage.ts'
import type { SessionSpendUsage, SpendRequest } from './types.ts'
import { z } from 'zod'

const count = z.number().int().nonnegative()
const parts = z.object({
  input: count,
  cacheRead: count,
  cacheWrite: count,
  output: count,
  search: count,
})
const request = z.object({
  seq: count,
  time: count,
  turn: count.nullable(),
  step: count.nullable(),
  kind: z.enum([
    'answer',
    'retry',
    'prediction',
    'memory',
    'summary',
    'title',
    'search',
  ]),
  provider: z.string().nullable(),
  model: z.string().nullable(),
  input: count.nullable(),
  cacheRead: count.nullable(),
  cacheWrite: count.nullable(),
  output: count.nullable(),
  searches: count.nullable(),
  firstTokenMs: count.nullable(),
  durationMs: count.nullable(),
  parts: parts.nullable(),
  cost: count.nullable(),
})
const receipt = z.object({
  usage: z.object({
    inputTokens: count,
    outputTokens: count,
    cacheReadTokens: count.default(0),
    cacheWriteTokens: count.default(0),
  }).optional(),
  searches: count,
  durationMs: count,
})

/** Stable address of a title or search request recorded before dispatch. */
export interface UsageAddress {
  id: SessionId
  created: number
  seq: number
  time: number
}

/** Content-free account index. Each writer uses the ledger's connection and lifetime. */
export class UsageIndex {
  /** @param db - Open spending database, with transactions controlled by the ledger. */
  constructor(private readonly db: DatabaseSync) {}

  /** Create both tables within the owner's migration transaction. */
  migrate(): void {
    this.db.exec(`CREATE TABLE IF NOT EXISTS usage_receipts (
      session_id TEXT NOT NULL, created INTEGER NOT NULL, seq INTEGER NOT NULL, value TEXT NOT NULL,
      PRIMARY KEY(session_id, created, seq)) STRICT;
      CREATE TABLE IF NOT EXISTS usage_cache (
      session_id TEXT PRIMARY KEY, created INTEGER NOT NULL, revision TEXT NOT NULL, prices TEXT NOT NULL,
      total INTEGER NOT NULL, unpriced INTEGER NOT NULL, rows TEXT NOT NULL) STRICT;
      CREATE TABLE IF NOT EXISTS usage_views (
      session_id TEXT PRIMARY KEY, created INTEGER NOT NULL, revision TEXT NOT NULL, prices TEXT NOT NULL,
      total INTEGER NOT NULL, unpriced INTEGER NOT NULL, count INTEGER NOT NULL) STRICT;
      CREATE TABLE IF NOT EXISTS usage_rows (
      session_id TEXT NOT NULL, seq INTEGER NOT NULL, time INTEGER NOT NULL, cost INTEGER, value TEXT NOT NULL,
      PRIMARY KEY(session_id, seq)) STRICT;
      CREATE INDEX IF NOT EXISTS usage_rows_order ON usage_rows(session_id, time, seq);
      CREATE TABLE IF NOT EXISTS usage_receipt_revisions (
      session_id TEXT NOT NULL, created INTEGER NOT NULL, revision INTEGER NOT NULL,
      PRIMARY KEY(session_id, created)) STRICT`)
    // The old blob cache is disposable; provider receipts remain authoritative.
    this.db.exec('DELETE FROM usage_cache')
  }

  /**
   * Preserve auxiliary billing evidence without updating admission or the session log.
   * @param address - Log position of the original request.
   * @param value - Provider-reported counters and observed elapsed time.
   */
  record(address: UsageAddress, value: AuxiliaryUsage): void {
    this.db.exec('BEGIN IMMEDIATE')
    try {
      const data = receipt.parse(value)
      this.db.prepare('INSERT OR REPLACE INTO usage_receipts VALUES (?, ?, ?, ?)')
        .run(address.id, address.created, address.seq, JSON.stringify(data))
      this.db.prepare(`INSERT INTO usage_receipt_revisions VALUES (?, ?, 1)
      ON CONFLICT(session_id, created) DO UPDATE SET revision = revision + 1`).run(address.id, address.created)
      this.db.prepare('DELETE FROM usage_views WHERE session_id = ?').run(address.id)
      this.db.exec('COMMIT')
    }
    catch (error) {
      if (this.db.isTransaction)
        this.db.exec('ROLLBACK')
      throw error
    }
  }

  /**
   * Read auxiliary counters for one lifetime.
   * @param id - Session to inspect.
   * @param created - Session creation time, to exclude reused identifiers.
   * @returns Validated receipts indexed by request sequence.
   */
  receipts(id: SessionId, created: number): Map<number, AuxiliaryUsage> {
    const rows = this.db.prepare('SELECT seq, value FROM usage_receipts WHERE session_id = ? AND created = ?').all(id, created)
    return new Map(rows.map(row => [
      count.parse(row.seq),
      receipt.parse(JSON.parse(z.string().parse(row.value))),
    ]))
  }

  /**
   * Read only an exact current cache match.
   * @param id - Source conversation.
   * @param created - Session lifetime.
   * @param revision - Storage revision of the complete recorded history.
   * @param prices - Canonical price schedule used by the estimator.
   * @returns Stored charges or undefined when a new fold is needed.
   */
  lookup(id: SessionId, created: number, revision: string, prices: string): SpendRequest[] | undefined {
    return this.matches(id, created, revision, prices)
      ? this.page(id)
      : undefined
  }

  /** A receipt can change without advancing the Session log. */
  receiptRevision(id: SessionId, created: number): number {
    return Number(this.db.prepare('SELECT revision FROM usage_receipt_revisions WHERE session_id = ? AND created = ?').get(id, created)?.revision ?? 0)
  }

  /** Check only the small view header; paged readers never decode an entire session. */
  matches(id: SessionId, created: number, revision: string, prices: string): boolean {
    return this.db.prepare('SELECT 1 FROM usage_views WHERE session_id = ? AND created = ? AND revision = ? AND prices = ?')
      .get(id, created, revision, prices) !== undefined
  }

  count(id: SessionId): number {
    return Number(this.db.prepare('SELECT count FROM usage_views WHERE session_id = ?').get(id)?.count ?? 0)
  }

  /** Decode only the requested slice. The keyset cursor avoids growing OFFSET scans. */
  page(id: SessionId, offset = 0, limit = -1, after?: { time: number, seq: number }, range?: { from: number, to: number }): SpendRequest[] {
    const from = range?.from ?? 0
    const to = range?.to ?? Number.MAX_SAFE_INTEGER
    const rows = after === undefined
      ? this.db.prepare('SELECT value FROM usage_rows WHERE session_id = ? AND time >= ? AND time < ? ORDER BY time, seq LIMIT ? OFFSET ?').all(id, from, to, limit, offset)
      : this.db.prepare('SELECT value FROM usage_rows WHERE session_id = ? AND time >= ? AND time < ? AND (time, seq) > (?, ?) ORDER BY time, seq LIMIT ?').all(id, from, to, after.time, after.seq, limit)
    return rows.map(row => request.parse(JSON.parse(z.string().parse(row.value))))
  }

  /**
   * Replace one session's account estimate after reading its full local history.
   * @param id - Source conversation.
   * @param created - Session creation time.
   * @param revision - Observed storage revision.
   * @param prices - Effective prices at read time.
   * @param rows - Distinct request charges after dropping inherited events.
   */
  save(id: SessionId, created: number, revision: string, prices: string, rows: readonly SpendRequest[]): void {
    this.update(id, created, revision, prices, rows, [], true)
  }

  /** Atomically publish new request facts and their bounded header; reservations are untouched. */
  update(id: SessionId, created: number, revision: string, prices: string, rows: readonly SpendRequest[], removed: readonly number[], reset: boolean, expectedRevision?: string): boolean {
    this.db.exec('BEGIN IMMEDIATE')
    try {
      const previous = this.db.prepare('SELECT created, revision, prices, total, unpriced, count FROM usage_views WHERE session_id = ?').get(id)
      if (!reset && (previous === undefined || previous.revision !== expectedRevision || previous.created !== created || previous.prices !== prices)) {
        this.db.exec('ROLLBACK')
        return false
      }
      let total = reset
        ? 0
        : Number(previous?.total ?? 0)
      let unpriced = reset
        ? 0
        : Number(previous?.unpriced ?? 0)
      let count = reset
        ? 0
        : Number(previous?.count ?? 0)
      if (reset)
        this.db.prepare('DELETE FROM usage_rows WHERE session_id = ?').run(id)
      const remove = this.db.prepare('DELETE FROM usage_rows WHERE session_id = ? AND seq = ? RETURNING cost')
      for (const seq of new Set([
        ...removed,
        ...rows.map(row => row.seq),
      ])) {
        const old = remove.get(id, seq)
        if (old !== undefined) {
          total -= Number(old.cost ?? 0)
          unpriced -= Number(old.cost === null)
          count--
        }
      }
      const insert = this.db.prepare('INSERT INTO usage_rows VALUES (?, ?, ?, ?, ?)')
      for (const row of rows) {
        insert.run(id, row.seq, row.time, row.cost, JSON.stringify(row))
        total += row.cost ?? 0
        unpriced += Number(row.cost === null)
        count++
      }
      this.db.prepare('INSERT OR REPLACE INTO usage_views VALUES (?, ?, ?, ?, ?, ?, ?)')
        .run(id, created, revision, prices, total, unpriced, count)
      this.db.exec('COMMIT')
      return true
    }
    catch (error) {
      if (this.db.isTransaction)
        this.db.exec('ROLLBACK')
      throw error
    }
  }

  /** Scalar account reconciliation keeps unrelated request rows on the Host. */
  rangeTotal(ids: readonly SessionId[], from: number, to: number): number {
    const query = this.db.prepare('SELECT COALESCE(SUM(cost), 0) AS total FROM usage_rows WHERE session_id = ? AND time >= ? AND time < ?')
    return ids.reduce((total, id) => total + Number(query.get(id, from, to)?.total ?? 0), 0)
  }

  /** Exact totals and at most 240 cumulative points, computed on the indexed rows. */
  summary(ids: readonly SessionId[]): SessionSpendUsage {
    if (!ids.length) {
      return {
        total: 0,
        requests: 0,
        unpricedRequests: 0,
        points: [],
      }
    }
    const slots = ids.map(() => '?').join(',')
    const totals = this.db.prepare(`SELECT COALESCE(SUM(total), 0) AS total, COALESCE(SUM(count), 0) AS count,
      COALESCE(SUM(unpriced), 0) AS unpriced FROM usage_views WHERE session_id IN (${slots})`).get(...ids)!
    const points = this.db.prepare(`WITH ordered AS (
      SELECT time, SUM(COALESCE(cost, 0)) OVER (ORDER BY time, session_id, seq) AS total,
      ROW_NUMBER() OVER (ORDER BY time, session_id, seq) - 1 AS position, COUNT(*) OVER () AS count
      FROM usage_rows WHERE session_id IN (${slots}))
      SELECT time, total FROM ordered WHERE count <= 240 OR position = ROUND(ROUND(position * 239.0 / (count - 1)) * (count - 1) / 239.0)
      ORDER BY position`).all(...ids) as { time: number, total: number }[]
    return {
      total: Number(totals.total) / 1_000_000,
      requests: Number(totals.count),
      unpricedRequests: Number(totals.unpriced),
      points: points.map(point => ({ time: point.time, total: point.total / 1_000_000 })),
    }
  }

  /**
   * Drop both kinds of per-session data.
   * @param id - Deleted conversation whose auxiliary data must not be retained.
   */
  forget(id: SessionId): void {
    this.db.prepare('DELETE FROM usage_receipts WHERE session_id = ?').run(id)
    this.db.prepare('DELETE FROM usage_cache WHERE session_id = ?').run(id)
    this.db.prepare('DELETE FROM usage_rows WHERE session_id = ?').run(id)
    this.db.prepare('DELETE FROM usage_views WHERE session_id = ?').run(id)
    this.db.prepare('DELETE FROM usage_receipt_revisions WHERE session_id = ?').run(id)
  }
}
