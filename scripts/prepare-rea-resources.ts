// @env node
/** Copy caller-owned executables and their licenses into a new platform resource directory. */
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { chmod, copyFile, mkdir, readFile, writeFile } from 'node:fs/promises'
import { dirname, join, resolve } from 'node:path'
import process from 'node:process'
import { assertIsolatedRepository } from './isolation-context.ts'

assertIsolatedRepository(resolve(import.meta.dirname, '..'))

const [nodePath, nodeLicense, kunaPath, kunaLicense, kunaNotice] = process.argv.slice(2)
if (nodePath === undefined || nodePath === '' || nodeLicense === undefined || nodeLicense === '' || kunaPath === undefined || kunaPath === '' || kunaLicense === undefined || kunaLicense === '' || kunaNotice === undefined || kunaNotice === '')
  throw new Error('Usage: resources:prepare <node> <node-license> <kuna> <kuna-license> <kuna-notice>')
const nodeVersion = execFileSync(nodePath, ['--version'], { encoding: 'utf8', timeout: 10000 }).trim()
const kunaVersion = execFileSync(kunaPath, ['--version'], { encoding: 'utf8', timeout: 10000 }).trim()
if (!/^v(?:24|26)\./u.test(nodeVersion) || !/^kuna 1\.1000\b/u.test(kunaVersion))
  throw new Error('Resource versions are not the qualified Node/Kuna versions')
const destination = resolve('packages/rea-resources/assets', `${process.platform}-${process.arch}`)
await mkdir(dirname(destination), { recursive: true })
await mkdir(destination, { recursive: false })
const suffix = process.platform === 'win32'
  ? '.exe'
  : ''
const entries = {
  node: { path: `node${suffix}`, sha256: '', version: nodeVersion },
  kuna: { path: `kuna${suffix}`, sha256: '', version: kunaVersion },
}
for (const [key, source] of [
  ['node', nodePath],
  ['kuna', kunaPath],
] as const) {
  const target = join(destination, entries[key].path)
  await copyFile(source, target)
  await chmod(target, 0o755)
  if (key === 'node' && process.platform === 'darwin') {
    // This independent copy must load its bundled Frida addon outside the application Team ID.
    execFileSync('codesign', ['--force', '--sign', '-', target], { timeout: 30000 })
  }
  entries[key].sha256 = createHash('sha256').update(await readFile(target)).digest('hex')
}
for (const [source, name] of [
  [nodeLicense, 'NODE-LICENSE'],
  [kunaLicense, 'KUNA-LICENSE'],
  [kunaNotice, 'KUNA-NOTICE'],
] as const) await copyFile(source, join(destination, name))
await writeFile(join(destination, 'manifest.json'), `${JSON.stringify({ platform: process.platform, arch: process.arch, ...entries }, null, 2)}\n`)
process.stdout.write(`${destination}\n${nodeVersion}\n${kunaVersion}\n`)
