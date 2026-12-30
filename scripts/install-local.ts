// @env node
/** Install the accepted extension bundle through the original dsh profile manager. */
import { execFileSync } from 'node:child_process'
import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { join, resolve } from 'node:path'
import process from 'node:process'
import { sourceFingerprint } from './fingerprint.ts'
import { themePreferencePatch } from './theme-preferences.ts'

const root = resolve(import.meta.dirname, '..')
const profile = process.argv[2] ?? 'desktop'
if (!/^[a-z0-9][a-z0-9_-]*$/u.test(profile))
  throw new Error('Profile must be a simple profile name')
const verified = JSON.parse(await readFile(join(root, 'artifacts/verified.json'), 'utf8')) as { sourceSha256: string, verifiedAt: string }
if (verified.sourceSha256 !== await sourceFingerprint(root))
  throw new Error('Source changed after acceptance; run pnpm check before installing')
const dshHome = resolve(process.env.DSH_HOME ?? join(homedir(), '.dsh'))
const cli = process.env.DSH_EXTENSION_DSH_CLI ?? (process.platform === 'darwin'
  ? '/Applications/DeepSeek Harness.app/Contents/Resources/runtime/cli/bin/dsh'
  : 'dsh')
const directory = join(dshHome, 'profiles', profile)
const backup = join(dshHome, 'extension-backups', new Date().toISOString().replaceAll(':', '-'))
await mkdir(backup, { recursive: true, mode: 0o700 })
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
  sourceSha256: verified.sourceSha256,
  verifiedAt: verified.verifiedAt,
  present,
}, null, 2)}\n`, { mode: 0o600 })
const previousPatch = present.includes('cordis.patch.yml')
  ? await readFile(join(backup, 'cordis.patch.yml'), 'utf8')
  : ''
const updatedPatch = themePreferencePatch(previousPatch)
// Register the monorepo root so sibling package peers share the installed runtime.
for (const target of [
  root,
  join(root, 'packages/rtk-hooks'),
  join(root, 'packages/bundle-all'),
  join(root, 'packages/client-ui-terminal'),
]) {
  execFileSync(cli, [
    'plugin',
    '--profile',
    profile,
    'add',
    `link:${target}`,
  ], {
    stdio: 'inherit',
    env: { ...process.env, DSH_HOME: dshHome },
  })
}
if (updatedPatch !== previousPatch)
  await writeFile(join(directory, 'cordis.patch.yml'), updatedPatch, { mode: 0o600 })
interface ProfileManifest {
  dependencies?: Record<string, string>
  dsh?: { profile?: { bundles?: string[] } }
}
const manifest = JSON.parse(await readFile(join(directory, 'package.json'), 'utf8')) as ProfileManifest
if (!manifest.dsh?.profile?.bundles?.includes('@local/dsh-rtk-hooks') || manifest.dependencies?.['@local/dsh-rtk-hooks'] !== `link:${join(root, 'packages/rtk-hooks')}`)
  throw new Error('RTK upgrade did not select the verified extension provider')
if (!manifest.dsh?.profile?.bundles?.includes('@dsh-extensions/client-ui-terminal'))
  throw new Error('The original plugin manager did not activate the terminal typography provider')
if (!manifest.dsh?.profile?.bundles?.includes('@dsh-extensions/bundle-all'))
  throw new Error('The original plugin manager did not activate the extension bundle')
if (present.includes('package.json')) {
  const original = JSON.parse(await readFile(join(backup, 'package.json'), 'utf8')) as ProfileManifest
  for (const [name, specifier] of Object.entries(original.dependencies ?? {})) {
    if (name !== '@dsh-extensions/bundle-all' && name !== '@local/dsh-rtk-hooks' && name !== '@dsh-extensions/client-ui-startup' && name !== '@dsh-extensions/client-ui-terminal' && manifest.dependencies?.[name] !== specifier)
      throw new Error(`Existing dependency ${name} changed; inspect the profile backup before continuing`)
  }
  for (const bundle of original.dsh?.profile?.bundles ?? []) {
    if (!manifest.dsh.profile.bundles.includes(bundle))
      throw new Error(`Existing bundle ${bundle} disappeared; inspect the profile backup before continuing`)
  }
}
if (present.includes('cordis.patch.yml') && await readFile(join(directory, 'cordis.patch.yml'), 'utf8') !== updatedPatch)
  throw new Error('User profile patch differs from the preserved bytes and owned theme preferences; inspect the backup')
process.stdout.write(`Installed into ${directory}\nBackup: ${backup}\n`)
