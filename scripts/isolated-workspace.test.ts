import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { chmod, lstat, mkdir, mkdtemp, readFile, rm, stat, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import process from 'node:process'
import { afterEach, expect, it } from 'vitest'
import { sourceFingerprint } from './fingerprint.ts'
import { assertDependencyIsolation, copyNativeResources, createIsolatedWorkspace, isolatedEnvironment, physicalPath, recordIsolatedResult, verifiedArchive } from './isolated-workspace.ts'
import { assertIsolatedRepository } from './isolation-context.ts'

const owned: string[] = []
afterEach(async () => {
  for (const path of owned.splice(0))
    await rm(path, { recursive: true, force: true })
})

async function repository(): Promise<{ source: string, home: string }> {
  const base = await mkdtemp(join(tmpdir(), 'isolation-regression-'))
  owned.push(base)
  const source = join(base, 'source')
  await mkdir(source)
  execFileSync('git', [
    'init',
    '--quiet',
    '--initial-branch=main',
    source,
  ])
  await writeFile(join(source, '.gitignore'), 'lib/\nnode_modules/\nartifacts/\n.env\n')
  await writeFile(join(source, 'package.json'), '{"name":"fixture","version":"1.0.0","private":true}')
  await writeFile(join(source, 'code.ts'), 'export const version = 1\n')
  await writeFile(join(source, 'removed.ts'), 'export const removed = true\n')
  execFileSync('git', ['add', '.'], { cwd: source })
  execFileSync('git', [
    '-c',
    'user.name=Fixture',
    '-c',
    'user.email=fixture@example.test',
    'commit',
    '--quiet',
    '-m',
    'fixture',
  ], { cwd: source })
  return {
    source,
    home: join(base, 'runs'),
  }
}

it('copies dirty authored inputs and an independent Git index, excludes live outputs and preserves inode independence', async () => {
  const { source, home } = await repository()
  await writeFile(join(source, 'code.ts'), 'export const version = 2\n')
  await writeFile(join(source, 'new.ts'), 'export const fresh = true\n')
  await rm(join(source, 'removed.ts'))
  await mkdir(join(source, 'lib'))
  await mkdir(join(source, 'node_modules'))
  await writeFile(join(source, 'lib/client.js'), 'live-client')
  await writeFile(join(source, '.env'), 'PERSONAL_PROFILE=never-copy')
  const index = await readFile(join(source, '.git/index'))
  const { context, marker } = await createIsolatedWorkspace(source, home)
  expect(assertIsolatedRepository(context.workspace, marker)).toEqual(context)
  expect(await sourceFingerprint(context.workspace)).toBe(await sourceFingerprint(source))
  expect(await readFile(join(context.workspace, 'code.ts'), 'utf8')).toContain('version = 2')
  expect(await readFile(join(context.workspace, 'new.ts'), 'utf8')).toContain('fresh')
  for (const path of [
    'removed.ts',
    'lib',
    'node_modules',
    '.env',
  ])
    await expect(lstat(join(context.workspace, path))).rejects.toThrow()
  expect((await stat(join(source, 'code.ts'))).ino).not.toBe((await stat(join(context.workspace, 'code.ts'))).ino)
  await writeFile(join(context.workspace, 'code.ts'), 'worker-only')
  expect(await readFile(join(source, 'code.ts'), 'utf8')).toContain('version = 2')
  expect(await readFile(join(source, '.git/index'))).toEqual(index)
  expect(await readFile(join(source, 'lib/client.js'), 'utf8')).toBe('live-client')
})

it('rejects source/ancestor/symlink storage and authored symlinks before they can alias running files', async () => {
  const { source, home } = await repository()
  await expect(createIsolatedWorkspace(source, join(source, 'runs'))).rejects.toThrow('outside')
  await expect(createIsolatedWorkspace(source, dirname(source))).rejects.toThrow('outside')
  const alias = join(dirname(source), 'alias')
  await symlink(source, alias, 'dir')
  await expect(createIsolatedWorkspace(source, join(alias, 'runs'))).rejects.toThrow('outside')
  await symlink(join(source, 'code.ts'), join(source, 'alias.ts'))
  await expect(createIsolatedWorkspace(source, home)).rejects.toThrow('regular files')
  expect(await physicalPath(join(alias, 'missing/deeper'))).toBe(join(source, 'missing/deeper'))
})

it('cannot authorize a live checkout with a worker marker, and clears inherited personal/resolution state', async () => {
  const { source, home } = await repository()
  const { context, marker } = await createIsolatedWorkspace(source, home)
  expect(() => assertIsolatedRepository(source, marker)).toThrow('independent workspace')
  expect(() => assertIsolatedRepository(source, '')).toThrow('independent workspace')
  const env = isolatedEnvironment(context, marker)
  expect(env.DSH_HOME).toBe(join(dirname(context.workspace), 'dsh-home'))
  expect(env.TMPDIR).toBe(join(dirname(context.workspace), 'tmp'))
  expect(env.NODE_PATH).toBeUndefined()
  expect(env.NODE_OPTIONS).toBeUndefined()
  expect(env.DEEPSEEK_API_KEY).toBeUndefined()
  expect(env.DSH_EXTENSION_ISOLATION).toBe(marker)
})

it('retains failed worker diagnostics and gives concurrent runs distinct outputs without changing live files', async () => {
  const { source, home } = await repository()
  await mkdir(join(source, 'lib'))
  await writeFile(join(source, 'lib/client.js'), 'live')
  const before = await sourceFingerprint(source)
  const [a, b] = await Promise.all([
    createIsolatedWorkspace(source, home),
    createIsolatedWorkspace(source, home),
  ])
  expect(a.context.workspace).not.toBe(b.context.workspace)
  expect(() => execFileSync(process.execPath, ['--input-type=module', '-e', 'import fs from "node:fs";fs.mkdirSync("lib");fs.writeFileSync("lib/client.js","broken");throw Error("injected build failure")'], {
    cwd: a.context.workspace,
    env: isolatedEnvironment(a.context, a.marker),
    stdio: 'pipe',
  })).toThrow()
  await recordIsolatedResult(a.context, 'check', 'failed')
  expect((JSON.parse(await readFile(join(dirname(a.context.workspace), 'result.json'), 'utf8')) as { status: string }).status).toBe('failed')
  expect(await sourceFingerprint(source)).toBe(before)
  expect(await readFile(join(source, 'lib/client.js'), 'utf8')).toBe('live')
  await expect(readFile(join(b.context.workspace, 'lib/client.js'))).rejects.toThrow()
  await expect(verifiedArchive(source, home)).rejects.toThrow()
})

it('only installs a successful matching archive and rejects tampered bytes and subsequent source changes', async () => {
  const { source, home } = await repository()
  const { context } = await createIsolatedWorkspace(source, home)
  const output = join(context.workspace, 'artifacts/release')
  await mkdir(output, { recursive: true })
  const archive = join(output, 'dsh-extensions-1.0.0.tgz')
  const bytes = 'accepted fixture archive'
  await writeFile(archive, bytes)
  await writeFile(join(output, 'manifest.json'), JSON.stringify({
    archive: 'dsh-extensions-1.0.0.tgz',
    sha256: createHash('sha256').update(bytes).digest('hex'),
  }))
  await recordIsolatedResult(context, 'check', 'success')
  expect(await verifiedArchive(source, home)).toBe(archive)
  await writeFile(archive, 'tampered')
  await expect(verifiedArchive(source, home)).rejects.toThrow('checksum')
  await writeFile(archive, bytes)
  await writeFile(join(source, 'code.ts'), 'changed after verification')
  await expect(verifiedArchive(source, home)).rejects.toThrow('Source changed')
})

it('rejects dependency aliases to the live checkout instead of executing against shared node_modules', async () => {
  const { source, home } = await repository()
  const { context } = await createIsolatedWorkspace(source, home)
  await mkdir(join(context.workspace, 'node_modules'))
  await symlink(source, join(context.workspace, 'node_modules', 'live-source'), 'dir')
  await expect(assertDependencyIsolation(context.workspace)).rejects.toThrow('escapes')
})

it('installs an accepted archive through the CLI, migrates old links and preserves unrelated profile state', async () => {
  const root = resolve(import.meta.dirname, '..')
  const base = await mkdtemp(join(tmpdir(), 'installer-isolation-'))
  owned.push(base)
  const home = join(base, 'runs')
  const { context } = await createIsolatedWorkspace(root, home)
  const output = join(context.workspace, 'artifacts/release')
  await mkdir(output, { recursive: true })
  const version = (JSON.parse(await readFile(join(root, 'package.json'), 'utf8')) as { version: string }).version
  const name = `dsh-extensions-${version}.tgz`
  const archive = join(output, name)
  const bytes = 'accepted installer fixture'
  await writeFile(archive, bytes)
  await writeFile(join(output, 'manifest.json'), JSON.stringify({
    archive: name,
    sha256: createHash('sha256').update(bytes).digest('hex'),
  }))
  await recordIsolatedResult(context, 'check', 'success')
  const cli = join(base, 'fake-dsh.mjs')
  await writeFile(cli, `#!/usr/bin/env node
import fs from 'node:fs'; import path from 'node:path';
const args=process.argv.slice(2); const base=process.env.DSH_HOME;
fs.appendFileSync(path.join(base,'calls.jsonl'),JSON.stringify(args)+'\\n');
const directory=path.join(base,'profiles',args[2]);fs.mkdirSync(directory,{recursive:true});
const file=path.join(directory,'package.json'); const m=fs.existsSync(file)?JSON.parse(fs.readFileSync(file,'utf8')):{dependencies:{},dsh:{profile:{bundles:[]}}};
if(args[3]==='remove'){for(const key of args.slice(4)){delete m.dependencies[key];m.dsh.profile.bundles=m.dsh.profile.bundles.filter(x=>x!==key)}}
else {m.dependencies['@dsh-extensions/bundle-all']=args[4];if(!m.dsh.profile.bundles.includes('@dsh-extensions/bundle-all'))m.dsh.profile.bundles.push('@dsh-extensions/bundle-all')}
fs.writeFileSync(file,JSON.stringify(m));
const installed=path.join(directory,'node_modules/@dsh-extensions/bundle-all');fs.mkdirSync(installed,{recursive:true});fs.writeFileSync(path.join(installed,'package.json'),JSON.stringify({version:${JSON.stringify(version)}}));
`)
  await chmod(cli, 0o755)
  for (const existing of [false, true]) {
    const data = join(base, existing ? 'existing-dsh-home' : 'new-dsh-home')
    const directory = join(data, 'profiles/web')
    await mkdir(directory, { recursive: true })
    const before = {
      dependencies: { 'deepseek-harness-extensions': 'link:old-source', '@dsh-extensions/bundle-all': 'link:old-bundle', '@local/other': '1.0.0' },
      dsh: {
        profile: {
          bundles: ['@dsh-extensions/bundle-all', '@local/other'],
        },
      },
    }
    if (existing) {
      await writeFile(join(directory, 'package.json'), JSON.stringify(before))
      await writeFile(join(directory, 'cordis.patch.yml'), '- id: user-owned\n  config:\n    preference: preserve\n')
    }
    execFileSync(process.execPath, [
      join(root, 'scripts/install-local.ts'),
      'web',
    ], {
      cwd: root,
      env: {
        ...process.env,
        DSH_HOME: data,
        DSH_EXTENSION_BUILD_HOME: home,
        DSH_EXTENSION_DSH_CLI: cli,
      },
      stdio: 'pipe',
    })
    const installed = JSON.parse(await readFile(join(directory, 'package.json'), 'utf8')) as typeof before
    const persistentArchive = installed.dependencies['@dsh-extensions/bundle-all']
    expect(persistentArchive).toContain(join(data, 'extension-backups'))
    expect(await readFile(persistentArchive, 'utf8')).toBe(bytes)
    expect(installed.dependencies['deepseek-harness-extensions']).toBeUndefined()
    expect(await readFile(join(data, 'calls.jsonl'), 'utf8')).not.toContain('link:')
    if (existing) {
      expect(installed.dependencies['@local/other']).toBe('1.0.0')
      expect(installed.dsh.profile.bundles).toContain('@local/other')
      expect(await readFile(join(directory, 'cordis.patch.yml'), 'utf8')).toContain('user-owned')
    }
  }
}, 30000)

it('copies prepared native resources as independent files rather than sharing executables with a live source profile', async () => {
  const { source, home } = await repository()
  await writeFile(join(source, '.gitignore'), 'packages/rea-resources/assets/\n')
  const native = join(source, 'packages/rea-resources/assets/fixture')
  await mkdir(native, { recursive: true })
  await writeFile(join(native, 'node'), 'owned binary fixture')
  const { context } = await createIsolatedWorkspace(source, home)
  await copyNativeResources(context, join(source, 'packages/rea-resources/assets'))
  const copied = join(context.workspace, 'packages/rea-resources/assets/fixture/node')
  expect(await readFile(copied, 'utf8')).toBe('owned binary fixture')
  expect((await stat(copied)).ino).not.toBe((await stat(join(native, 'node'))).ino)
})
