import type WorkspaceRegistry from '@deepseek-ai/dsh-workspace'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { WorkspaceId } from '@deepseek-ai/dsh-workspace'
import { afterEach, expect, it, vi } from 'vitest'
import { ManagedWorkspace } from '../src/managed.ts'

const roots: string[] = []
afterEach(async () => {
  await Promise.all(roots.splice(0).map(async path => rm(path, { recursive: true, force: true })))
})

async function fixture() {
  const root = await mkdtemp(join(tmpdir(), 'dsh-managed-workspace-'))
  roots.push(root)
  type Workspace = Awaited<ReturnType<WorkspaceRegistry['create']>>
  const records = new Map<string, Workspace>()
  const registry = {
    resolveByPath: vi.fn(async (path: string) => records.get(path)),
    create: vi.fn(async (path: string, title?: string) => {
      const value = {
        id: WorkspaceId('managed'),
        title,
      } as Workspace
      records.set(path, value)
      return value
    }),
  }
  const path = join(root, 'workspaces/ungrouped')
  return {
    root,
    path,
    records,
    registry,
    managed: new ManagedWorkspace(path, registry),
  }
}

it('creates one real managed directory and reuses the native account across requests and plugin restarts', async () => {
  const f = await fixture()
  const signal = new AbortController().signal
  const results = await Promise.all(Array.from({ length: 4 }, async () => f.managed.ensure('未分组', signal)))
  expect(new Set(results.map(row => row.workspaceId)).size).toBe(1)
  expect(f.registry.create).toHaveBeenCalledExactlyOnceWith(results[0]!.path, '未分组')
  await writeFile(join(f.path, 'notes.txt'), 'existing user content')
  const restarted = new ManagedWorkspace(f.path, f.registry)
  expect(await restarted.ensure('Ungrouped', signal)).toEqual(results[0])
  expect(f.registry.create).toHaveBeenCalledTimes(1)
  expect(await readFile(join(f.path, 'notes.txt'), 'utf8')).toBe('existing user content')
  expect(f.records.get(results[0]!.path)?.title).toBe('未分组')
})

it('does no work for a cancelled call and can recover after a failed registry operation', async () => {
  const f = await fixture()
  const abort = new AbortController()
  abort.abort()
  await expect(f.managed.ensure('未分组', abort.signal)).rejects.toMatchObject({ name: 'AbortError' })
  expect(f.registry.create).not.toHaveBeenCalled()
  f.registry.create.mockRejectedValueOnce(new Error('disk unavailable'))
  await expect(f.managed.ensure('未分组', new AbortController().signal)).rejects.toThrow('disk unavailable')
  expect(await f.managed.ensure('未分组', new AbortController().signal)).toMatchObject({ workspaceId: 'managed' })
})
