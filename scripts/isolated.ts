// @env node
/** Public build/test entry: execute only in an independent snapshot, including dirty authored changes. */
import type { IsolationContext } from './types.ts'
import { execFileSync } from 'node:child_process'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { dirname, join, resolve } from 'node:path'
import process from 'node:process'
import { sourceFingerprint } from './fingerprint.ts'
import { assertDependencyIsolation, copyNativeResources, createIsolatedWorkspace, isolatedEnvironment, isolationHome, recordIsolatedResult } from './isolated-workspace.ts'
import { assertIsolatedRepository } from './isolation-context.ts'
import { runPnpm } from './pnpm.ts'

const root = resolve(import.meta.dirname, '..')
const task = process.argv[2] ?? ''
const args = process.argv.slice(3).map(value => task === 'resources:prepare'
  ? resolve(root, value)
  : value)
const tests = [
  'test',
  'test:watch',
  'test:coverage',
  'test:host',
  'test:profile',
  'test:native',
  'test:artifacts',
  'test:e2e',
]
const commands: Record<string, string[]> = {
  'build': [
    '-r',
    '--workspace-concurrency=3',
    'run',
    'build',
  ],
  'typecheck': [
    'exec',
    'tsc',
    '--project',
    'tsconfig.host.json',
    '--noEmit',
  ],
  'lint': [
    'exec',
    'eslint',
    '.',
    '--cache',
    '--max-warnings',
    '0',
  ],
  'test': [
    'exec',
    'vitest',
    'run',
    '--project',
    'unit',
    '--project',
    'host',
    '--project',
    'client',
  ],
  'test:watch': ['exec', 'vitest', '--project', 'unit'],
  'test:coverage': [
    'exec',
    'vitest',
    'run',
    '--project',
    'unit',
    '--coverage',
  ],
  'test:host': [
    'exec',
    'vitest',
    'run',
    '--project',
    'host',
  ],
  'test:profile': [
    'exec',
    'vitest',
    'run',
    '--project',
    'profile',
  ],
  'test:artifacts': [
    'exec',
    'vitest',
    'run',
    '--project',
    'e2e',
  ],
  'test:e2e': [
    'exec',
    'vitest',
    'run',
    '--project',
    'e2e',
  ],
}
const scripts: Record<string, string[]> = {
  'check': ['scripts/quality-gate.ts'],
  'check:full': ['scripts/quality-gate.ts', '--integration'],
  'test:native': ['scripts/run-native-tests.ts'],
  'resources:prepare': ['scripts/prepare-rea-resources.ts'],
  'pack:release': ['scripts/pack-release.ts'],
  'pack:extensions': ['scripts/pack-extensions.ts'],
}
if (!(task in commands) && !(task in scripts) && task !== 'ci:release')
  throw new Error(`Unknown isolated task: ${task}`)

/** Build once per immutable snapshot, keeping package consumers independent from source lib directories. */
async function build(env: NodeJS.ProcessEnv, force = false): Promise<void> {
  const stamp = join(root, 'artifacts/build.json')
  const source = await sourceFingerprint(root)
  if (!force && await readFile(stamp, 'utf8').catch(() => '') === source)
    return
  runPnpm(commands.build!, { cwd: root, env, stdio: 'inherit' })
  await mkdir(dirname(stamp), { recursive: true })
  await writeFile(stamp, source)
}

async function execute(context: IsolationContext, marker: string): Promise<void> {
  assertIsolatedRepository(root, marker)
  const env = isolatedEnvironment(context, marker)
  if (task === 'build' || tests.includes(task) || task.startsWith('pack:') || task === 'ci:release')
    await build(env, task === 'build')
  if (task === 'build')
    return
  if (task === 'ci:release') {
    execFileSync(process.execPath, ['scripts/pack-release.ts', ...args], { cwd: root, env, stdio: 'inherit' })
  }
  else if (task in scripts) {
    execFileSync(process.execPath, [
      ...scripts[task]!,
      ...args,
    ], { cwd: root, env, stdio: 'inherit' })
    if (task === 'check' || task === 'check:full')
      execFileSync(process.execPath, ['scripts/pack-release.ts'], { cwd: root, env, stdio: 'inherit' })
  }
  else {
    runPnpm([
      ...commands[task]!,
      ...args,
    ], { cwd: root, env, stdio: 'inherit' })
    if (task === 'typecheck') {
      runPnpm([
        'exec',
        'tsc',
        '--project',
        'tsconfig.client.json',
        '--noEmit',
      ], { cwd: root, env, stdio: 'inherit' })
    }
  }
}

if (process.env.DSH_EXTENSION_ISOLATION !== undefined) {
  await execute(assertIsolatedRepository(root), process.env.DSH_EXTENSION_ISOLATION)
}
else {
  const home = isolationHome()
  const { context, marker } = await createIsolatedWorkspace(root, home)
  process.stdout.write(`Independent workspace: ${context.workspace}\nAll dependencies, build outputs, test data and reports stay in this run.\n`)
  try {
    const env = isolatedEnvironment(context, marker)
    // The store is shared only between isolated runs; dependency files are imported as independent copies.
    runPnpm([
      'install',
      '--frozen-lockfile',
      '--ignore-scripts',
      '--package-import-method=copy',
      '--virtual-store-dir=node_modules/.pnpm',
      '--config.enableGlobalVirtualStore=false',
      `--config.cacheDir=${join(home, 'registry-cache')}`,
      '--store-dir',
      join(home, 'store'),
    ], {
      cwd: context.workspace,
      env,
      stdio: 'inherit',
    })
    await assertDependencyIsolation(context.workspace)
    execFileSync(process.execPath, ['scripts/update-file-icons.ts'], { cwd: context.workspace, env, stdio: 'inherit' })
    if (task === 'test:native' || task === 'check:full')
      await copyNativeResources(context)
    const archive = process.env.DSH_EXTENSION_RELEASE_ARCHIVE
    if (archive !== undefined) {
      const { copyFile } = await import('node:fs/promises')
      env.DSH_EXTENSION_RELEASE_ARCHIVE = join(dirname(context.workspace), 'input-release.tgz')
      await copyFile(archive, env.DSH_EXTENSION_RELEASE_ARCHIVE)
    }
    execFileSync(process.execPath, ['scripts/isolated.ts', task, ...args], { cwd: context.workspace, env, stdio: 'inherit' })
    if (await sourceFingerprint(root) !== context.sourceSha256)
      throw new Error('Source changed during acceptance; outputs are retained but are not accepted for installation')
    await recordIsolatedResult(context, task === 'check:full'
      ? 'check'
      : task, 'success')
  }
  catch (error) {
    await recordIsolatedResult(context, task, 'failed')
    throw error
  }
  if (process.env.GITHUB_OUTPUT !== undefined)
    await writeFile(process.env.GITHUB_OUTPUT, `release_directory=${join(context.workspace, 'artifacts/release')}\n`, { flag: 'a' })
  process.stdout.write(`Isolated ${task} completed. Results: ${dirname(context.workspace)}\n`)
}
