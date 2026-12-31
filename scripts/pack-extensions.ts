// @env node
/** Produce independent package tarballs after a successful production build. */
import { createHash } from 'node:crypto'
import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises'
import { join, relative, resolve } from 'node:path'
import process from 'node:process'
import { assertIsolatedRepository } from './isolation-context.ts'
import { runPnpm } from './pnpm.ts'

assertIsolatedRepository(resolve(import.meta.dirname, '..'))

const root = resolve(import.meta.dirname, '..')
const directory = resolve(root, 'artifacts', new Date().toISOString().replaceAll(':', '-'))
await mkdir(directory, { recursive: true })
const artifacts: { name: string, path: string, sha256: string }[] = []
for (const entry of await readdir(join(root, 'packages'), { withFileTypes: true })) {
  if (!entry.isDirectory())
    continue
  const packageDirectory = join(root, 'packages', entry.name)
  const manifest = JSON.parse(await readFile(join(packageDirectory, 'package.json'), 'utf8')) as { name: string, version: string }
  const path = join(directory, `${manifest.name.replaceAll('@', '').replaceAll('/', '-')}-${manifest.version}.tgz`)
  runPnpm([
    '--dir',
    packageDirectory,
    '--config.ignore-scripts=true',
    'pack',
    '--out',
    path,
  ], { stdio: 'pipe' })
  artifacts.push({
    name: manifest.name,
    path: relative(directory, path),
    sha256: createHash('sha256').update(await readFile(path)).digest('hex'),
  })
}
await writeFile(join(directory, 'manifest.json'), `${JSON.stringify(artifacts, null, 2)}\n`)
process.stdout.write(`${artifacts.length} packages: ${directory}\n`)
