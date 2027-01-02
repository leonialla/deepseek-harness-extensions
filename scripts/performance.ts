// @env node
/** Repeatable synthetic scale probes; never opens an installed profile or provider connection. */
import type { DatabaseSync } from 'node:sqlite'
import type { MemoryId, MemoryRecord } from '../packages/memory/src/types.ts'
import { Buffer } from 'node:buffer'
import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { performance } from 'node:perf_hooks'
import process from 'node:process'
import { gzipSync } from 'node:zlib'
import { SessionId } from '@deepseek-ai/dsh-session'
import { BalanceHistoryStore } from '../packages/balance/src/history-store.ts'
import { MemoryDocuments, retrieveMemories } from '../packages/memory/src/retrieval.ts'
import { SpendLedger } from '../packages/spend-limit/src/ledger.ts'
import { assertIsolatedRepository } from './isolation-context.ts'

const root = resolve(import.meta.dirname, '..')
assertIsolatedRepository(root)

function measure(work: () => unknown): { medianMs: number, maxMs: number } {
  for (let index = 0; index < 3; index++) work()
  const values: number[] = []
  for (let index = 0; index < 9; index++) {
    const start = performance.now()
    work()
    values.push(performance.now() - start)
  }
  values.sort((a, b) => a - b)
  return {
    medianMs: Number(values[4]!.toFixed(3)),
    maxMs: Number(values.at(-1)!.toFixed(3)),
  }
}

const memory = [100, 1000, 10000].map((count) => {
  const records: MemoryRecord[] = Array.from({ length: count }, (_, i) => ({
    id: `m${i}` as MemoryId,
    version: 1,
    type: 'project-fact',
    status: 'enabled',
    contentHash: `h${i}`,
    scope: { global: true },
    source: { kind: 'user', confirmed: true },
    createdAt: '2027-01-01T00:00:00Z',
    updatedAt: '2027-01-01T00:00:00Z',
    content: `项目配置和部署记录 ${i}，使用独立目录进行构建测试，检查会话状态、日志与性能。`.repeat(10),
  }))
  const request = {
    query: '项目配置 性能',
    scope: {
      workspaceKeys: [],
      sessionId: SessionId('benchmark'),
      freshChild: false,
    },
  }
  const limits = {
    maxEntries: 6,
    maxEntryChars: 800,
    maxContextBytes: 4096,
    minRelevance: 0.2,
    maxContentChars: 4000,
  }
  const documents = new MemoryDocuments()
  const expected = retrieveMemories(records, request, limits, 0)
  const actual = retrieveMemories(records, request, limits, 0, documents.read)
  if (actual.text !== expected.text)
    throw new Error('Cached retrieval changed the selected context')
  return {
    records: count,
    uncached: measure(() => retrieveMemories(records, request, limits, 0)),
    cached: measure(() => retrieveMemories(records, request, limits, 0, documents.read)),
  }
})

const ledger = []
for (const count of [0, 1000, 10000, 100000]) {
  const now = Date.now()
  const owner = await SpendLedger.open(':memory:', () => now)
  try {
    const db = (owner as unknown as { db: DatabaseSync }).db
    const insert = db.prepare('INSERT INTO charges VALUES (?, \'synthetic\', 0, ?, 100, 100, \'settled\')')
    db.exec('BEGIN')
    for (let i = 0; i < count; i++) insert.run(`c${i}`, now - count + i)
    db.exec('COMMIT')
    const start = performance.now()
    owner.snapshot()
    const coldMs = performance.now() - start
    ledger.push({
      records: count,
      coldMs: Number(coldMs.toFixed(3)),
      snapshot: measure(() => owner.snapshot()),
      recovery: measure(() => owner.claimBlockedSessions()),
      disabledAdmission: measure(() => owner.limitsEnabled()),
    })
  }
  finally {
    owner.close()
  }
}

const history = await BalanceHistoryStore.open(':memory:')
let balance: { records: number, appendAndSnapshot: ReturnType<typeof measure>, snapshot: ReturnType<typeof measure>, snapshotBytes: number } | undefined
try {
  let now = Date.now()
  history.importLegacy([
    [
      'benchmark',
      Array.from({ length: 172800 }, (_, i) => ({
        time: now - (172800 - i) * 15000,
        wallets: [
          { currency: 'CNY' as const, toppedUp: '100.00', granted: '0' },
        ],
      })),
    ],
  ])
  balance = {
    records: 172800,
    appendAndSnapshot: measure(() => {
      history.append('benchmark', {
        time: now++,
        wallets: [
          { currency: 'CNY', toppedUp: '99.00', granted: '0' },
        ],
      }, { mode: 'age', count: 2000, days: 30 }, 864001, now)
      history.snapshot('benchmark', 'history', 240)
    }),
    snapshot: measure(() => history.snapshot('benchmark', 'history', 240)),
    snapshotBytes: Buffer.byteLength(JSON.stringify(history.snapshot('benchmark', 'history', 240))),
  }
  if (history.snapshot('benchmark', 'history', 240).samples.length > 240)
    throw new Error('History exceeded its chart budget')
}
finally {
  history.close()
}

const bundles: { name: string, bytes: number, gzipBytes: number }[] = []
for (const name of await readdir(join(root, 'packages'))) {
  const bytes = await readFile(join(root, 'packages', name, 'lib/client.js')).catch(() => undefined)
  if (bytes !== undefined)
    bundles.push({ name, bytes: bytes.length, gzipBytes: gzipSync(bytes).length })
}
const result = {
  node: process.version,
  memory,
  ledger,
  balance,
  bundles,
  bundleTotal: {
    count: bundles.length,
    bytes: bundles.reduce((sum, item) => sum + item.bytes, 0),
    gzipBytes: bundles.reduce((sum, item) => sum + item.gzipBytes, 0),
  },
}
const output = join(root, 'artifacts/performance.json')
await mkdir(join(root, 'artifacts'), { recursive: true })
await writeFile(output, `${JSON.stringify(result, null, 2)}\n`)
process.stdout.write(`Synthetic performance results: ${output}\n${JSON.stringify(result, null, 2)}\n`)
