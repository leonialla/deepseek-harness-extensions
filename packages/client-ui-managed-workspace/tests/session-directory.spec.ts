import { mkdir, mkdtemp, readdir, readFile, realpath, rm, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { basename, dirname, join } from 'node:path'
import { SessionId } from '@deepseek-ai/dsh-session'
import { afterEach, expect, it } from 'vitest'
import { ManagedSessionDirectories } from '../src/session-directory.ts'

const roots: string[] = []
afterEach(async () => {
  await Promise.all(roots.splice(0).map(async path => rm(path, { recursive: true, force: true })))
})

async function fixture() {
  const base = await mkdtemp(join(tmpdir(), 'dsh-session-directories-'))
  roots.push(base)
  const root = join(base, 'workspaces')
  const workspace = join(root, 'ungrouped')
  await mkdir(workspace, { recursive: true })
  return {
    base,
    root,
    workspace,
    directories: new ManagedSessionDirectories(workspace, root),
  }
}
const firstId = SessionId('session-00000000-0000-4000-8000-000000000001')
const secondId = SessionId('session-00000000-0000-4000-8000-000000000002')

it('gives each new main session a separate sibling directory without copying historical shared files', async () => {
  const f = await fixture()
  await writeFile(join(f.workspace, 'old.txt'), 'historical content')
  const [a, b] = await Promise.all([firstId, secondId].map(async id => f.directories.prepare({ id, cwd: f.workspace }, 'startup')))
  expect(a).toBeDefined()
  expect(b).toBeDefined()
  expect(a).not.toBe(b)
  expect(dirname(a!)).toBe(await realpath(f.root))
  expect(basename(a!)).toBe('default-00000000-0000-4000-8000-000000000001')
  await writeFile(join(a!, 'result.txt'), 'A')
  await writeFile(join(b!, 'result.txt'), 'B')
  expect(await readFile(join(a!, 'result.txt'), 'utf8')).toBe('A')
  expect(await readFile(join(b!, 'result.txt'), 'utf8')).toBe('B')
  await expect(readFile(join(a!, 'old.txt'))).rejects.toMatchObject({ code: 'ENOENT' })
  expect(await readFile(join(f.workspace, 'old.txt'), 'utf8')).toBe('historical content')
})

it('deduplicates preparation for the same session and retains already created files', async () => {
  const f = await fixture()
  const header = { id: firstId, cwd: f.workspace }
  const paths = await Promise.all(Array.from({ length: 4 }, async () => f.directories.prepare(header, 'startup')))
  expect(new Set(paths).size).toBe(1)
  await writeFile(join(paths[0]!, 'keep.txt'), 'keep')
  expect(await f.directories.prepare(header, 'startup')).toBe(paths[0])
  expect(await readFile(join(paths[0]!, 'keep.txt'), 'utf8')).toBe('keep')
})

it.each(['resume', 'clear', 'compact'] as const)('preserves the existing directory on %s', async (source) => {
  const f = await fixture()
  expect(await f.directories.prepare({ id: firstId, cwd: f.workspace }, source)).toBeUndefined()
  expect(await readdir(f.root)).toEqual(['ungrouped'])
})

it.each(['side', 'subagent'] as const)('keeps %s conversations in their parent execution environment', async (origin) => {
  const f = await fixture()
  expect(await f.directories.prepare({ id: firstId, cwd: f.workspace, origin }, 'startup')).toBeUndefined()
  expect(await readdir(f.root)).toEqual(['ungrouped'])
})

it('leaves explicit projects and a missing managed account untouched', async () => {
  const f = await fixture()
  expect(await f.directories.prepare({ id: firstId, cwd: f.base }, 'startup')).toBeUndefined()
  const missing = new ManagedSessionDirectories(join(f.base, 'absent'), f.root)
  expect(await missing.prepare({ id: firstId, cwd: f.base }, 'startup')).toBeUndefined()
  expect(await readdir(f.root)).toEqual(['ungrouped'])
})

it.each([
  { isSeeded: true },
  { isSeeded: true, origin: 'rewind' },
] as const)('copies the source files into a separate directory for main-session branch %j', async (branch) => {
  const f = await fixture()
  const parent = await f.directories.prepare({ id: firstId, cwd: f.workspace }, 'startup')
  await writeFile(join(parent!, 'result.txt'), 'parent')
  const child = await f.directories.prepare({
    id: secondId,
    cwd: f.workspace,
    ...branch,
  }, 'startup', undefined, parent)
  expect(child).not.toBe(parent)
  expect(await readFile(join(child!, 'result.txt'), 'utf8')).toBe('parent')
  await writeFile(join(child!, 'result.txt'), 'child')
  expect(await readFile(join(parent!, 'result.txt'), 'utf8')).toBe('parent')
  await f.directories.prepare({
    id: secondId,
    cwd: f.workspace,
    ...branch,
  }, 'startup', undefined, parent)
  expect(await readFile(join(child!, 'result.txt'), 'utf8')).toBe('child')
})

it('retries a failed branch copy without accepting a partial directory', async () => {
  const f = await fixture()
  const header = { id: secondId, cwd: f.workspace, isSeeded: true }
  await expect(f.directories.prepare(header, 'startup', undefined, join(f.base, 'missing'))).rejects.toMatchObject({ code: 'ENOENT' })
  expect(await readdir(f.root)).toEqual(['ungrouped'])
  const parent = await f.directories.prepare({ id: firstId, cwd: f.workspace }, 'startup')
  await writeFile(join(parent!, 'result.txt'), 'parent')
  const child = await f.directories.prepare(header, 'startup', undefined, parent)
  expect(await readFile(join(child!, 'result.txt'), 'utf8')).toBe('parent')
})

it('rejects a linked session directory and never redirects a session into another directory', async () => {
  const f = await fixture()
  await symlink(f.workspace, join(f.root, 'default-00000000-0000-4000-8000-000000000001'), 'dir')
  await expect(f.directories.prepare({ id: firstId, cwd: f.workspace }, 'startup')).rejects.toThrow('real directory')
})

it('stops cancelled preparation and reports filesystem failures', async () => {
  const f = await fixture()
  const control = new AbortController()
  control.abort()
  await expect(f.directories.prepare({ id: firstId, cwd: f.workspace }, 'startup', control.signal)).rejects.toMatchObject({ name: 'AbortError' })
  const blocked = join(f.base, 'not-a-directory')
  await writeFile(blocked, 'preserve')
  await expect(new ManagedSessionDirectories(f.workspace, blocked).prepare({ id: firstId, cwd: f.workspace }, 'startup')).rejects.toThrow()
  expect(await readFile(blocked, 'utf8')).toBe('preserve')
})

it('uses a UUID suffix for nonstandard imported session identities', async () => {
  const f = await fixture()
  const path = await f.directories.prepare({
    id: SessionId('../untrusted/name'),
    cwd: f.workspace,
  }, 'startup')
  expect(dirname(path!)).toBe(await realpath(f.root))
  expect(basename(path!)).toMatch(/^default-[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/u)
})
