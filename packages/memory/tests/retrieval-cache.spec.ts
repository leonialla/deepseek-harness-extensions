import type { MemoryId, MemoryRecord } from '../src/types.ts'
import { SessionId } from '@deepseek-ai/dsh-session'
import { expect, it } from 'vitest'
import { MemoryDocuments, retrieveMemories, searchMemories } from '../src/retrieval.ts'

const record: MemoryRecord = {
  id: 'one' as MemoryId,
  type: 'project-fact',
  content: '项目使用 PostgreSQL 数据库，构建在独立目录进行。',
  title: '项目配置',
  status: 'enabled',
  version: 1,
  contentHash: 'one',
  scope: { global: true },
  source: { kind: 'user', confirmed: true },
  createdAt: '2027-01-01T00:00:00Z',
  updatedAt: '2027-01-01T00:00:00Z',
}
const limits = {
  maxEntries: 6,
  maxEntryChars: 800,
  maxContextBytes: 4096,
  minRelevance: 0.2,
  maxContentChars: 4000,
}
const scope = {
  workspaceKeys: [],
  freshChild: false,
  sessionId: SessionId('session'),
}

it('reuses immutable document tokens and preserves substring ranking and management search', () => {
  const cache = new MemoryDocuments()
  expect(cache.read(record)).toBe(cache.read(record))
  for (const query of [
    '项目配置',
    'postgre',
    '独立目录',
    'irrelevant',
  ]) {
    expect(retrieveMemories([record], { query, scope }, limits, 0, cache.read))
      .toEqual(retrieveMemories([record], { query, scope }, limits, 0))
    expect(searchMemories([record], { query }, 6, 0, cache.read))
      .toEqual(searchMemories([record], { query }, 6, 0))
  }
})

it('rechecks authoritative status and versions before using cached text', () => {
  const cache = new MemoryDocuments()
  const request = {
    query: '项目',
    scope,
    excludeVersions: {
      one: [1, 3],
    },
  }
  expect(retrieveMemories([record], request, limits, 0, cache.read).selection.entries).toEqual([])
  const edited = {
    ...record,
    version: 2,
    content: '项目改用 SQLite 数据库。',
    contentHash: 'two',
  }
  expect(cache.read(edited)).not.toBe(cache.read(record))
  expect(retrieveMemories([edited], request, limits, 0, cache.read).text).toContain('SQLite')
  expect(retrieveMemories([
    { ...edited, status: 'disabled' },
  ], request, limits, 0, cache.read).text).toBe('')
  expect(retrieveMemories([], request, limits, 0, cache.read).text).toBe('')
})
