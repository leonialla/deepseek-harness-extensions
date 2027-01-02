/** Append-only account samples with indexed range reads; old JSON histories are imported once and retained. */
import type { BalanceRetention } from './engine.ts'
import type { BalanceCleanupRequest, BalanceHourSummary, BalanceRangeSnapshot, BalanceSample, BalanceSidebarRange, BalanceStoredPoint } from './types.ts'
import { mkdir, open } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import Big from 'big.js'
import { balanceSample } from './sample-schema.ts'

const DAY = 86_400_000
const HOUR = 3_600_000

export class BalanceHistoryStore {
  private readonly cache = new Map<string, BalanceRangeSnapshot>()

  private constructor(private readonly db: DatabaseSync) {}

  static async open(path: string): Promise<BalanceHistoryStore> {
    if (path !== ':memory:') {
      path = resolve(path)
      await mkdir(dirname(path), { recursive: true, mode: 0o700 })
      const file = await open(path, 'wx', 0o600).catch((error: NodeJS.ErrnoException) => {
        if (error.code !== 'EEXIST')
          throw error
        return undefined
      })
      await file?.close()
    }
    const db = new DatabaseSync(path)
    try {
      db.exec('PRAGMA journal_mode = WAL; PRAGMA synchronous = FULL; PRAGMA busy_timeout = 5000')
      const version = Number(db.prepare('PRAGMA user_version').get()?.user_version)
      if (version > 1)
        throw new Error('balance: unsupported history database version')
      db.exec(`CREATE TABLE IF NOT EXISTS accounts (account TEXT PRIMARY KEY, revision INTEGER NOT NULL, sample_count INTEGER NOT NULL DEFAULT 0) STRICT;
        CREATE TABLE IF NOT EXISTS samples (id INTEGER PRIMARY KEY AUTOINCREMENT, account TEXT NOT NULL, position INTEGER NOT NULL, time INTEGER NOT NULL,
          value TEXT NOT NULL, cny INTEGER, unit REAL) STRICT;
        CREATE INDEX IF NOT EXISTS samples_range ON samples(account, time, id);
        CREATE UNIQUE INDEX IF NOT EXISTS samples_position ON samples(account, position);
        CREATE TABLE IF NOT EXISTS hourly (account TEXT NOT NULL, hour INTEGER NOT NULL, value TEXT NOT NULL,
          PRIMARY KEY(account, hour)) STRICT;
        CREATE TABLE IF NOT EXISTS migrations (name TEXT PRIMARY KEY) STRICT;
        PRAGMA user_version = 1`)
      return new BalanceHistoryStore(db)
    }
    catch (error) {
      db.close()
      throw error
    }
  }

  get migrated(): boolean {
    return this.db.prepare('SELECT 1 FROM migrations WHERE name = \'json-v1\'').get() !== undefined
  }

  /** Each account and its import marker commit together. Reopening after interruption cannot duplicate samples. */
  importLegacy(records: Iterable<readonly [string, readonly BalanceSample[]]>): void {
    if (this.migrated)
      return
    for (const [account, samples] of records) {
      this.transaction(() => {
        if (this.db.prepare('SELECT 1 FROM migrations WHERE name = ?').get(`account:${account}`))
          return
        for (const sample of samples) this.insert(account, balanceSample.parse(sample))
        const hours = this.db.prepare('SELECT DISTINCT CAST(time / ? AS INTEGER) * ? AS hour FROM samples WHERE account = ?').all(HOUR, HOUR, account)
        for (const row of hours) this.rebuildHour(account, Number(row.hour))
        this.bump(account)
        this.db.prepare('INSERT INTO migrations VALUES (?)').run(`account:${account}`)
      })
    }
    this.db.prepare('INSERT OR IGNORE INTO migrations VALUES (\'json-v1\')').run()
  }

  private transaction(work: () => void): void {
    this.db.exec('BEGIN IMMEDIATE')
    try {
      work()
      this.db.exec('COMMIT')
    }
    catch (error) {
      if (this.db.isTransaction)
        this.db.exec('ROLLBACK')
      throw error
    }
  }

  private bump(account: string): void {
    this.cache.clear()
    this.db.prepare('INSERT INTO accounts (account, revision) VALUES (?, 1) ON CONFLICT(account) DO UPDATE SET revision = revision + 1').run(account)
  }

  private insert(account: string, sample: BalanceSample): void {
    const wallet = sample.wallets.find(wallet => wallet.currency === 'CNY')
    const cny = wallet === undefined
      ? null
      : new Big(wallet.toppedUp).plus(wallet.granted).times(1_000_000).round().toNumber()
    if (cny !== null && !Number.isSafeInteger(cny))
      throw new RangeError('balance: sample exceeds exact micro-CNY arithmetic')
    const digits = wallet === undefined
      ? 2
      : Math.max(2, ...[wallet.toppedUp, wallet.granted].map(value => value.split('.')[1]?.length ?? 0))
    const position = Number(this.db.prepare('SELECT MAX(position) AS position FROM samples WHERE account = ?').get(account)?.position ?? 0) + 1
    this.db.prepare('INSERT INTO samples (account, position, time, value, cny, unit) VALUES (?, ?, ?, ?, ?, ?)')
      .run(account, position, sample.time, JSON.stringify(sample), cny, wallet === undefined
        ? null
        : 10 ** (6 - Math.min(6, digits)))
    this.db.prepare('INSERT INTO accounts (account, revision, sample_count) VALUES (?, 0, 1) ON CONFLICT(account) DO UPDATE SET sample_count = sample_count + 1').run(account)
  }

  append(account: string, sample: BalanceSample, retention: BalanceRetention, limit: number, now: number): void {
    this.transaction(() => {
      this.insert(account, balanceSample.parse(sample))
      const affected = this.keepCount(account, retention.mode === 'count'
        ? Math.min(limit, Math.max(2, Math.floor(retention.count)))
        : limit)
      affected.add(Math.floor(sample.time / HOUR) * HOUR)
      if (retention.mode === 'age') {
        for (const hour of this.keepAge(account, now - Math.max(1, Math.floor(retention.days)) * DAY)) affected.add(hour)
      }
      for (const hour of affected) this.rebuildHour(account, hour)
      this.bump(account)
    })
  }

  private keepCount(account: string, count: number): Set<number> {
    const size = Number(this.db.prepare('SELECT sample_count FROM accounts WHERE account = ?').get(account)?.sample_count ?? 0)
    if (size <= count)
      return new Set()
    const extent = this.db.prepare('SELECT (SELECT position FROM samples WHERE account = ? ORDER BY position LIMIT 1) AS first, (SELECT position FROM samples WHERE account = ? ORDER BY position DESC LIMIT 1) AS last').get(account, account)!
    const removed = Number(extent.last) - Number(extent.first) + 1 === size
      ? this.db.prepare('DELETE FROM samples WHERE account = ? AND position <= ? RETURNING time').all(account, Number(extent.last) - count)
      : this.db.prepare('DELETE FROM samples WHERE account = ? AND id NOT IN (SELECT id FROM samples WHERE account = ? ORDER BY position DESC LIMIT ?) RETURNING time').all(account, account, count)
    this.db.prepare('UPDATE accounts SET sample_count = sample_count - ? WHERE account = ?').run(removed.length, account)
    return new Set(removed.map(row => Math.floor(Number(row.time) / HOUR) * HOUR))
  }

  private keepAge(account: string, cutoff: number): Set<number> {
    const removed = this.db.prepare('DELETE FROM samples WHERE account = ? AND time < ? AND (EXISTS (SELECT 1 FROM samples WHERE account = ? AND time >= ?) OR id != (SELECT MAX(id) FROM samples WHERE account = ?)) RETURNING time')
      .all(account, cutoff, account, cutoff, account)
    this.db.prepare('UPDATE accounts SET sample_count = sample_count - ? WHERE account = ?').run(removed.length, account)
    return new Set(removed.map(row => Math.floor(Number(row.time) / HOUR) * HOUR))
  }

  clear(account: string, request: BalanceCleanupRequest, now: number): void {
    this.transaction(() => {
      if (request.mode === 'all') {
        this.db.prepare('DELETE FROM samples WHERE account = ?').run(account)
        this.db.prepare('DELETE FROM hourly WHERE account = ?').run(account)
        this.db.prepare('UPDATE accounts SET sample_count = 0 WHERE account = ?').run(account)
      }
      else {
        const affected = request.mode === 'count'
          ? this.keepCount(account, Math.max(1, Math.floor(request.keep)))
          : this.keepAge(account, now - Math.max(1, Math.floor(request.days)) * DAY)
        for (const hour of affected) this.rebuildHour(account, hour)
      }
      this.bump(account)
    })
  }

  private summarize(account: string, from: number, to: number): BalanceHourSummary {
    const rows = this.db.prepare('SELECT id, time, cny, unit FROM samples WHERE account = ? AND time >= ? AND time < ? ORDER BY time, id')
      .all(account, from, to) as unknown as BalanceStoredPoint[]
    let firstCny: BalanceStoredPoint | undefined
    let lastCny: BalanceStoredPoint | undefined
    let low: BalanceStoredPoint | undefined
    let high: BalanceStoredPoint | undefined
    let debits = 0
    let unit: number | null = null
    for (const row of rows) {
      if (row.cny === null)
        continue
      debits += Math.max(0, (lastCny?.cny ?? row.cny) - row.cny)
      firstCny ??= row
      lastCny = row
      if (low === undefined || row.cny < (low.cny ?? Infinity))
        low = row
      if (high === undefined || row.cny > (high.cny ?? -Infinity))
        high = row
      unit = Math.min(unit ?? Infinity, row.unit ?? Infinity)
    }
    const selected = [
      rows[0],
      rows.at(-1),
      low,
      high,
      firstCny,
      lastCny,
    ].filter((row): row is BalanceStoredPoint => row !== undefined)
    return {
      points: [
        ...new Map(selected.map(row => [row.id, row])).values(),
      ],
      count: rows.length,
      ...(firstCny === undefined
        ? {}
        : { firstCny }),
      ...(lastCny === undefined
        ? {}
        : { lastCny }),
      debits,
      unit,
    }
  }

  private rebuildHour(account: string, hour: number): void {
    const summary = this.summarize(account, hour, hour + HOUR)
    if (summary.count === 0)
      this.db.prepare('DELETE FROM hourly WHERE account = ? AND hour = ?').run(account, hour)
    else this.db.prepare('INSERT OR REPLACE INTO hourly VALUES (?, ?, ?)').run(account, hour, JSON.stringify(summary))
  }

  snapshot(account: string, view: 'history' | BalanceSidebarRange | undefined, limit: number): BalanceRangeSnapshot & { windowSampleCount?: number } {
    return this.read(() => {
      const all = this.db.prepare('SELECT sample_count AS count, (SELECT MAX(time) FROM samples WHERE account = ?) AS latest FROM accounts WHERE account = ?').get(account, account) ?? { count: 0, latest: 0 }
      const from = view === undefined || view === 'history'
        ? 0
        : Number(all.latest ?? 0) - Number(view) * DAY
      let range = this.range(account, from, Number.MAX_SAFE_INTEGER, limit)
      if (range.sampleCount === 1 && Number(all.count) > 1) {
        const previous = this.db.prepare('SELECT time FROM samples WHERE account = ? AND time < ? ORDER BY time DESC, id DESC LIMIT 1').get(account, from)
        if (previous !== undefined)
          range = this.range(account, Number(previous.time), Number.MAX_SAFE_INTEGER, limit)
      }
      return {
        ...range,
        sampleCount: Number(all.count),
        ...(view === undefined || view === 'history'
          ? {}
          : { windowSampleCount: range.sampleCount }),
      }
    })
  }

  /** Return at most limit points, retaining endpoints and each bin's balance extrema. Audit always uses every raw sample. */
  range(account: string, from: number, to: number, limit: number): BalanceRangeSnapshot {
    return this.read(() => this.readRange(account, from, to, limit))
  }

  private readRange(account: string, from: number, to: number, limit: number): BalanceRangeSnapshot {
    const revision = Number(this.db.prepare('SELECT revision FROM accounts WHERE account = ?').get(account)?.revision ?? 0)
    const key = JSON.stringify([account, from, to, limit, revision])
    const cached = this.cache.get(key)
    if (cached !== undefined)
      return cached
    const chunks = this.db.prepare('SELECT hour, value FROM hourly WHERE account = ? AND hour >= ? AND hour < ? ORDER BY hour')
      .all(account, Math.floor(from / HOUR) * HOUR, to)
      .map(row => from <= Number(row.hour) && Number(row.hour) + HOUR <= to
        ? JSON.parse(String(row.value)) as BalanceHourSummary
        : this.summarize(account, Math.max(from, Number(row.hour)), Math.min(to, Number(row.hour) + HOUR)))
    const candidates = [
      ...new Map(chunks.flatMap(chunk => chunk.points).map(row => [row.id, row])).values(),
    ]
      .sort((a, b) => a.time - b.time || a.id - b.id)
    const first = candidates[0]?.time ?? from
    const span = Math.max(1, (candidates.at(-1)?.time ?? first) - first + 1)
    const bins = Math.max(1, Math.floor(limit / 4))
    const grouped = Map.groupBy(candidates, point => Math.floor((point.time - first) * bins / span))
    const ids = new Set<number>()
    for (const rows of grouped.values()) {
      ids.add(rows[0]!.id)
      ids.add(rows.at(-1)!.id)
      if (limit >= 3) {
        ids.add(rows.reduce((a, b) => (a.cny ?? Infinity) <= (b.cny ?? Infinity)
          ? a
          : b).id)
      }
      if (limit >= 4) {
        ids.add(rows.reduce((a, b) => (a.cny ?? -Infinity) >= (b.cny ?? -Infinity)
          ? a
          : b).id)
      }
    }
    let firstCny: BalanceStoredPoint | undefined
    let lastCny: BalanceStoredPoint | undefined
    let debits = 0
    let unit = Infinity
    for (const chunk of chunks) {
      if (chunk.firstCny === undefined || chunk.lastCny === undefined)
        continue
      debits += chunk.debits + Math.max(0, (lastCny?.cny ?? chunk.firstCny.cny ?? 0) - (chunk.firstCny.cny ?? 0))
      firstCny ??= chunk.firstCny
      lastCny = chunk.lastCny
      unit = Math.min(unit, chunk.unit ?? Infinity)
    }
    const selected = ids.size === 0
      ? []
      : this.db.prepare(`SELECT value FROM samples WHERE id IN (${[...ids].map(() => '?').join(',')}) ORDER BY time, id`).all(...ids)
    const result: BalanceRangeSnapshot = {
      samples: selected.map(row => balanceSample.parse(JSON.parse(String(row.value)))),
      sampleCount: chunks.reduce((total, chunk) => total + chunk.count, 0),
      historyRevision: revision,
      ...(firstCny !== undefined && lastCny !== undefined && firstCny.time < lastCny.time
        ? {
            audit: {
              start: firstCny.time,
              end: lastCny.time,
              debits,
              unit,
            },
          }
        : {}),
    }
    this.cache.set(key, result)
    while (this.cache.size > 8) this.cache.delete(this.cache.keys().next().value!)
    return result
  }

  private read<T>(work: () => T): T {
    if (this.db.isTransaction)
      return work()
    this.db.exec('BEGIN')
    try {
      const value = work()
      this.db.exec('COMMIT')
      return value
    }
    catch (error) {
      if (this.db.isTransaction)
        this.db.exec('ROLLBACK')
      throw error
    }
  }

  /** Raw records are paged for exports; chart reads never need this path. */
  page(account: string, after = 0, limit = 500): { id: number, sample: BalanceSample }[] {
    return this.db.prepare('SELECT id, value FROM samples WHERE account = ? AND id > ? ORDER BY id LIMIT ?').all(account, after, limit).map(row => ({
      id: Number(row.id),
      sample: balanceSample.parse(JSON.parse(String(row.value))),
    }))
  }

  close(): void {
    this.db.close()
  }
}
