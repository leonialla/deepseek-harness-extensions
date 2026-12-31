import type WorkspaceRegistry from '@deepseek-ai/dsh-workspace'
import { mkdtemp, readFile, realpath, rm, stat, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { WorkspaceId } from '@deepseek-ai/dsh-workspace'
import { afterEach, expect, it, vi } from 'vitest'
import { de, en, es, fr, ja, pt, ru, zh } from '../src/locales.ts'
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
        setTitle: async (next: string) => { Object.assign(value, { title: next }) },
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
  const results = await Promise.all(Array.from({ length: 4 }, async () => f.managed.ensure('默认工作区', signal)))
  expect(new Set(results.map(row => row.workspaceId)).size).toBe(1)
  expect(f.registry.create).toHaveBeenCalledExactlyOnceWith(results[0]!.path, '默认工作区')
  await writeFile(join(f.path, 'notes.txt'), 'existing user content')
  const restarted = new ManagedWorkspace(f.path, f.registry)
  expect(await restarted.ensure('Default workspace', signal)).toEqual(results[0])
  expect(f.registry.create).toHaveBeenCalledTimes(1)
  expect(await readFile(join(f.path, 'notes.txt'), 'utf8')).toBe('existing user content')
  expect(f.records.get(results[0]!.path)?.title).toBe('默认工作区')
})

it.each([
  ['未分组', zh],
  ['Ungrouped', en],
  ['未分類', ja],
  ['Sin agrupar', es],
  ['Sans groupe', fr],
  ['Nicht gruppiert', de],
  ['Без группы', ru],
  ['Sem grupo', pt],
] as const)('renames the legacy %s title without recreating its workspace or moving files', async (oldTitle, messages) => {
  const f = await fixture()
  const signal = new AbortController().signal
  const original = await f.managed.ensure(oldTitle, signal)
  await writeFile(join(f.path, 'notes.txt'), 'preserve me')
  expect(await new ManagedWorkspace(f.path, f.registry).ensure(messages.defaultWorkspace, signal)).toEqual(original)
  expect(f.records.get(original.path)?.title).toBe(messages.defaultWorkspace)
  expect(f.registry.create).toHaveBeenCalledTimes(1)
  expect(await readFile(join(f.path, 'notes.txt'), 'utf8')).toBe('preserve me')
})

it('preserves a title chosen by the user', async () => {
  const f = await fixture()
  const signal = new AbortController().signal
  const original = await f.managed.ensure('我的工作台', signal)
  await f.managed.ensure('默认工作区', signal)
  expect(f.records.get(original.path)?.title).toBe('我的工作台')
  expect(f.registry.create).toHaveBeenCalledTimes(1)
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

it.each(Object.entries({ en, zh, ja, es, fr, de, ru, pt }))('creates the managed workspace with the %s locale title', async (_locale, messages) => {
  const f = await fixture()
  const result = await f.managed.ensure(messages.defaultWorkspace, new AbortController().signal)
  expect(f.records.get(result.path)?.title).toBe(messages.defaultWorkspace)
  expect(f.registry.create).toHaveBeenCalledExactlyOnceWith(result.path, messages.defaultWorkspace)
})

it('reads the configured location without creating directories or registry records', async () => {
  const f = await fixture()
  expect(await f.managed.location()).toBe(f.path)
  await expect(stat(f.path)).rejects.toMatchObject({ code: 'ENOENT' })
  expect(f.registry.resolveByPath).not.toHaveBeenCalled()
  expect(f.registry.create).not.toHaveBeenCalled()
  const anchor = await f.managed.ensure('Default workspace', new AbortController().signal)
  expect(await f.managed.location()).toBe(anchor.path)
  const link = join(f.root, 'linked-workspace')
  await symlink(f.path, link, 'junction')
  expect(await new ManagedWorkspace(link, f.registry).location()).toBe(await realpath(f.path))
})
