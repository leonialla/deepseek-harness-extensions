// @env node
/** Install the accepted independent archive through the original dsh profile manager. */
import { execFileSync } from 'node:child_process'
import { constants } from 'node:fs'
import { copyFile, mkdir, readFile, realpath, writeFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { basename, dirname, join, resolve } from 'node:path'
import process from 'node:process'
import { sourceFingerprint } from './fingerprint.ts'
import { verifiedArchive } from './isolated-workspace.ts'
import { within } from './isolation-context.ts'
import { themePreferencePatch } from './theme-preferences.ts'

const root = resolve(import.meta.dirname, '..')
const profile = process.argv[2] ?? 'desktop'
if (!/^[a-z0-9][a-z0-9_-]*$/u.test(profile))
  throw new Error('Profile must be a simple profile name')
const archive = await verifiedArchive(root)
const verified = {
  sourceSha256: await sourceFingerprint(root),
  verifiedAt: new Date().toISOString(),
}
const dshHome = resolve(process.env.DSH_HOME ?? join(homedir(), '.dsh'))
const cli = process.env.DSH_EXTENSION_DSH_CLI ?? (process.platform === 'darwin'
  ? '/Applications/DeepSeek Harness.app/Contents/Resources/runtime/cli/bin/dsh'
  : 'dsh')
const directory = join(dshHome, 'profiles', profile)
const backup = join(dshHome, 'extension-backups', new Date().toISOString().replaceAll(':', '-'))
await mkdir(backup, { recursive: true, mode: 0o700 })
// Profiles must not depend on temporary acceptance directories surviving cache cleanup.
const installedArchive = join(backup, basename(archive))
await copyFile(archive, installedArchive, constants.COPYFILE_EXCL)
const present: string[] = []
for (const name of [
  'package.json',
  'pnpm-lock.yaml',
  'pnpm-workspace.yaml',
  'cordis.patch.yml',
]) {
  try {
    await copyFile(join(directory, name), join(backup, name))
    present.push(name)
  }
  catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT')
      throw error
  }
}
await writeFile(join(backup, 'installation.json'), `${JSON.stringify({
  profile,
  codebase: root,
  archive: installedArchive,
  sourceSha256: verified.sourceSha256,
  verifiedAt: verified.verifiedAt,
  present,
}, null, 2)}\n`, { mode: 0o600 })
const previousPatch = present.includes('cordis.patch.yml')
  ? await readFile(join(backup, 'cordis.patch.yml'), 'utf8')
  : ''
const updatedPatch = themePreferencePatch(previousPatch)
// Remove only the two development links created by the legacy installer. The archive has its own runtime closure.
const prior = JSON.parse(await readFile(join(directory, 'package.json'), 'utf8').catch((error: NodeJS.ErrnoException) => {
  if (error.code !== 'ENOENT')
    throw error
  return '{}'
})) as ProfileManifest
const linked = ['deepseek-harness-extensions', '@dsh-extensions/bundle-all'].filter(name => name === 'deepseek-harness-extensions'
  ? prior.dependencies?.[name] !== undefined
  : prior.dependencies?.[name]?.startsWith('link:') === true)
if (linked.length > 0) {
  execFileSync(cli, [
    'plugin',
    '--profile',
    profile,
    'remove',
    ...linked,
  ], {
    stdio: 'inherit',
    env: { ...process.env, DSH_HOME: dshHome },
  })
}
execFileSync(cli, [
  'plugin',
  '--profile',
  profile,
  'add',
  installedArchive,
  '--ignore-scripts',
], {
  stdio: 'inherit',
  env: { ...process.env, DSH_HOME: dshHome },
})
const installed = await realpath(join(directory, 'node_modules/@dsh-extensions/bundle-all'))
const installedManifest = JSON.parse(await readFile(join(installed, 'package.json'), 'utf8')) as { version: string }
const collection = JSON.parse(await readFile(join(root, 'package.json'), 'utf8')) as { version: string }
if (within(await realpath(root), installed) || within(dirname(dirname(dirname(archive))), installed) || installedManifest.version !== collection.version)
  throw new Error('The plugin manager did not install an independent copy of the accepted archive')
if (await readFile(join(directory, 'cordis.patch.yml'), 'utf8').catch(() => '') !== updatedPatch)
  await writeFile(join(directory, 'cordis.patch.yml'), updatedPatch, { mode: 0o600 })
const legacyBundles = ['@local/dsh-rtk-hooks', '@dsh-extensions/client-ui-terminal', '@dsh-extensions/client-ui-startup']
const beforeMigration = JSON.parse(await readFile(join(directory, 'package.json'), 'utf8')) as ProfileManifest
for (const name of legacyBundles) {
  if (beforeMigration.dependencies?.[name] === undefined)
    continue
  execFileSync(cli, [
    'plugin',
    '--profile',
    profile,
    'remove',
    name,
  ], {
    stdio: 'inherit',
    env: { ...process.env, DSH_HOME: dshHome },
  })
}
interface ProfileManifest {
  dependencies?: Record<string, string>
  dsh?: { profile?: { bundles?: string[] } }
}
const manifest = JSON.parse(await readFile(join(directory, 'package.json'), 'utf8')) as ProfileManifest
if (!manifest.dsh?.profile?.bundles?.includes('@dsh-extensions/bundle-all'))
  throw new Error('The original plugin manager did not activate the extension bundle')
if (present.includes('package.json')) {
  const original = JSON.parse(await readFile(join(backup, 'package.json'), 'utf8')) as ProfileManifest
  for (const [name, specifier] of Object.entries(original.dependencies ?? {})) {
    if (name !== 'deepseek-harness-extensions' && name !== '@dsh-extensions/bundle-all' && !legacyBundles.includes(name) && manifest.dependencies?.[name] !== specifier)
      throw new Error(`Existing dependency ${name} changed; inspect the profile backup before continuing`)
  }
  for (const bundle of original.dsh?.profile?.bundles ?? []) {
    if (!legacyBundles.includes(bundle) && !manifest.dsh.profile.bundles.includes(bundle))
      throw new Error(`Existing bundle ${bundle} disappeared; inspect the profile backup before continuing`)
  }
}
if (present.includes('cordis.patch.yml') && await readFile(join(directory, 'cordis.patch.yml'), 'utf8') !== updatedPatch)
  throw new Error('User profile patch differs from the preserved bytes and owned theme preferences; inspect the backup')
process.stdout.write(`Installed verified archive into ${directory}\nBackup: ${backup}\n`)
