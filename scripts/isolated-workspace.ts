/** Copy authored inputs into a private checkout; dependencies and outputs never link back to the source. */
import type { IsolationContext, IsolationResult } from './types.ts'
import { execFileSync } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { constants } from 'node:fs'
import { copyFile, cp, lstat, mkdir, mkdtemp, readdir, readFile, realpath, rename, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { delimiter, dirname, join, resolve } from 'node:path'
import process from 'node:process'
import { sourceFingerprint, sourceInputs } from './fingerprint.ts'
import { assertIsolatedRepository, within } from './isolation-context.ts'

/** Resolve missing directories through their nearest existing ancestor, including symlinks. */
export async function physicalPath(path: string): Promise<string> {
  try {
    return await realpath(path)
  }
  catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT')
      throw error
    return join(await physicalPath(dirname(path)), path.slice(dirname(path).length + 1))
  }
}

/** Private run storage can be selected explicitly but must remain outside the source tree. */
export function isolationHome(): string {
  return resolve(process.env.DSH_EXTENSION_BUILD_HOME ?? join(tmpdir(), 'dsh-extension-builds'))
}

/** Remove source-resolution and personal DSH state from child commands. */
export function isolatedEnvironment(context: IsolationContext, marker: string): NodeJS.ProcessEnv {
  const env = { ...process.env }
  for (const name of [
    'NODE_PATH',
    'NODE_OPTIONS',
    'GIT_DIR',
    'GIT_WORK_TREE',
    'GIT_INDEX_FILE',
    'DEEPSEEK_API_KEY',
    'OPENAI_API_KEY',
    'ANTHROPIC_API_KEY',
  ])
    delete env[name]
  const run = dirname(context.workspace)
  return {
    ...env,
    PATH: (env.PATH ?? '').split(delimiter).filter(path => !within(context.source, resolve(path))).join(delimiter),
    DSH_EXTENSION_ISOLATION: marker,
    DSH_HOME: join(run, 'dsh-home'),
    DSH_ICONSET_OFFLINE: '1',
    INIT_CWD: context.workspace,
    TMPDIR: join(run, 'tmp'),
    TMP: join(run, 'tmp'),
    TEMP: join(run, 'tmp'),
    XDG_CACHE_HOME: join(run, 'cache'),
    npm_config_cache: join(run, 'cache/npm'),
  }
}

/** Snapshot current tracked and untracked authored files, including unstaged changes and deletions. */
export async function createIsolatedWorkspace(source: string, home = isolationHome()): Promise<{ context: IsolationContext, marker: string }> {
  source = await realpath(source)
  home = await physicalPath(home)
  if (within(source, home) || within(home, source))
    throw new Error('Isolation storage must be outside the source checkout and its ancestors')
  const inputs = await sourceInputs(source)
  const before = await sourceFingerprint(source)
  await mkdir(home, { recursive: true })
  const run = await mkdtemp(join(home, 'run-'))
  const workspace = join(run, 'workspace')
  const marker = join(run, 'context.json')
  const context: IsolationContext = {
    version: 1,
    source,
    workspace,
    sourceSha256: before,
  }
  try {
    const env = isolatedEnvironment(context, marker)
    for (const path of ['tmp', 'cache', 'dsh-home'])
      await mkdir(join(run, path))
    execFileSync('git', [
      'clone',
      '--quiet',
      '--no-hardlinks',
      source,
      workspace,
    ], { env, stdio: 'pipe' })
    const original = execFileSync('git', ['ls-files', '-z'], { cwd: workspace, encoding: 'utf8', env }).split('\0').filter(Boolean)
    for (const file of new Set([
      ...original,
      ...inputs,
    ])) {
      const from = join(source, file)
      const to = join(workspace, file)
      const info = await lstat(from).catch((error: NodeJS.ErrnoException) => {
        if (error.code !== 'ENOENT')
          throw error
        return undefined
      })
      if (!info) {
        await rm(to, { force: true })
        continue
      }
      if (!info.isFile())
        throw new Error(`Authored inputs must be regular files: ${file}`)
      await mkdir(dirname(to), { recursive: true })
      await copyFile(from, to, constants.COPYFILE_FICLONE)
    }
    execFileSync('git', ['add', '-A'], { cwd: workspace, encoding: 'utf8', env })
    if (await sourceFingerprint(source) !== before || await sourceFingerprint(workspace) !== before)
      throw new Error('Source changed while creating the snapshot; retry with stable inputs')
    await writeFile(marker, `${JSON.stringify(context, null, 2)}\n`, { mode: 0o600 })
    assertIsolatedRepository(workspace, marker)
    return { context, marker }
  }
  catch (error) {
    await writeFile(join(run, 'failure.txt'), `${String(error)}\n`)
    throw error
  }
}

/** Native resources are copied as bytes only for explicit native/integration checks. */
export async function copyNativeResources(context: IsolationContext, from = process.env.DSH_EXTENSION_NATIVE_RESOURCES ?? join(context.source, 'packages/rea-resources/assets')): Promise<void> {
  if (await lstat(from).catch(() => undefined)) {
    await cp(from, join(context.workspace, 'packages/rea-resources/assets'), {
      recursive: true,
      dereference: true,
      mode: constants.COPYFILE_FICLONE,
    })
  }
}

/** Detect dependency links that would accidentally reuse mutable files outside this run. */
export async function assertDependencyIsolation(workspace: string): Promise<void> {
  workspace = await realpath(workspace)
  async function visit(directory: string): Promise<void> {
    if (!within(workspace, await realpath(directory)))
      throw new Error(`Dependency directory escapes the independent workspace: ${directory}`)
    for (const entry of await readdir(directory, { withFileTypes: true })) {
      const path = join(directory, entry.name)
      if (entry.isSymbolicLink()) {
        if (!within(workspace, await realpath(path)))
          throw new Error(`Dependency link escapes the independent workspace: ${path}`)
      }
      else if (entry.isDirectory()) {
        await visit(path)
      }
    }
  }
  await visit(join(workspace, 'node_modules'))
  for (const area of ['packages', 'tooling']) {
    for (const entry of await readdir(join(workspace, area))) {
      const modules = join(workspace, area, entry, 'node_modules')
      if (await lstat(modules).catch(() => undefined))
        await visit(modules)
    }
  }
}

/** Successful/failed runs remain inspectable outside the checkout; no generated files are copied back. */
export async function recordIsolatedResult(context: IsolationContext, task: string, status: IsolationResult['status']): Promise<void> {
  const result: IsolationResult = {
    ...context,
    task,
    status,
    finishedAt: new Date().toISOString(),
  }
  await writeFile(join(dirname(context.workspace), 'result.json'), `${JSON.stringify(result, null, 2)}\n`)
  if (status === 'success' && task === 'check') {
    const { createHash } = await import('node:crypto')
    const records = join(dirname(dirname(context.workspace)), 'records')
    await mkdir(records, { recursive: true })
    const key = createHash('sha256').update(context.source).digest('hex')
    const pending = join(records, `${key}-${randomUUID()}.tmp`)
    await writeFile(pending, `${JSON.stringify(result, null, 2)}\n`)
    await rename(pending, join(records, `${key}.json`))
  }
}

/** Read an accepted package for explicit installation, never a source-link target. */
export async function verifiedArchive(source: string, home = isolationHome()): Promise<string> {
  const { createHash } = await import('node:crypto')
  source = await realpath(source)
  const key = createHash('sha256').update(source).digest('hex')
  const result = JSON.parse(await readFile(join(home, 'records', `${key}.json`), 'utf8')) as IsolationResult
  const context = assertIsolatedRepository(result.workspace, join(dirname(result.workspace), 'context.json'))
  if (context.source !== source || context.sourceSha256 !== result.sourceSha256 || result.source !== source || result.status !== 'success' || result.task !== 'check' || result.sourceSha256 !== await sourceFingerprint(source))
    throw new Error('Source changed after isolated acceptance; run pnpm check before installing')
  const manifest = JSON.parse(await readFile(join(result.workspace, 'artifacts/release/manifest.json'), 'utf8')) as { archive: string, sha256: string }
  if (manifest.archive !== `dsh-extensions-${(JSON.parse(await readFile(join(source, 'package.json'), 'utf8')) as { version: string }).version}.tgz`)
    throw new Error('Accepted archive version does not match the source')
  const archive = join(result.workspace, 'artifacts/release', manifest.archive)
  if (createHash('sha256').update(await readFile(archive)).digest('hex') !== manifest.sha256)
    throw new Error('Accepted archive checksum changed')
  return archive
}
