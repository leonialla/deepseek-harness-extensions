// @env node
/** Assemble one prebuilt DSH bundle with all private workspace plugins included. */
import type { ReleaseLock, ReleasePackageManifest } from './types.ts'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { cp, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import process from 'node:process'
import { parseAllDocuments } from 'yaml'
import { assertIsolatedRepository } from './isolation-context.ts'

assertIsolatedRepository(resolve(import.meta.dirname, '..'))

const root = resolve(import.meta.dirname, '..')
const collection = JSON.parse(await readFile(join(root, 'package.json'), 'utf8')) as ReleasePackageManifest
if (process.env.GITHUB_REF_TYPE === 'tag' && process.env.GITHUB_REF_NAME !== `v${collection.version}`)
  throw new Error('Release tag must match the collection version')
const documents = parseAllDocuments(await readFile(join(root, 'pnpm-lock.yaml'), 'utf8'))
for (const document of documents) {
  if (document.errors.length > 0)
    throw new AggregateError(document.errors, 'Invalid workspace lockfile')
}
const lock = documents.find(document => document.hasIn(['importers', 'packages/bundle-all']))?.toJSON() as ReleaseLock | undefined
if (lock === undefined)
  throw new Error('Workspace runtime dependencies are missing from the lockfile')
const tracked = execFileSync('git', ['ls-files', '-z', '--', 'packages'], { cwd: root, encoding: 'utf8' }).split('\0').filter(Boolean)
const packages = new Map<string, { directory: string, manifest: ReleasePackageManifest }>()
for (const file of tracked.filter(file => /^packages\/[^/]+\/package\.json$/u.test(file))) {
  const directory = file.slice(0, -'/package.json'.length)
  const manifest = JSON.parse(await readFile(join(root, file), 'utf8')) as ReleasePackageManifest
  packages.set(manifest.name, { directory, manifest })
}
const entry = packages.get('@dsh-extensions/bundle-all')!
const included = new Set<string>()
function include(name: string): void {
  if (included.has(name))
    return
  const pkg = packages.get(name)
  if (pkg === undefined)
    throw new Error(`Missing internal release dependency: ${name}`)
  included.add(name)
  for (const dependency of Object.keys(pkg.manifest.dependencies ?? {})) {
    if (packages.has(dependency))
      include(dependency)
  }
}
include(entry.manifest.name)
const output = resolve(root, 'artifacts/release')
await mkdir(output, { recursive: true })
const temporaryRoot = join(root, '.tmp')
await mkdir(temporaryRoot, { recursive: true })
const staging = await mkdtemp(join(temporaryRoot, 'release-package-'))
const packageRoot = join(staging, 'package')
const external: Record<string, string> = {}
const peers: Record<string, string> = {}
try {
  for (const name of included) {
    const pkg = packages.get(name)!
    const destination = name === entry.manifest.name
      ? packageRoot
      : join(packageRoot, 'node_modules', name)
    await mkdir(destination, { recursive: true })
    await cp(join(root, pkg.directory, 'lib'), join(destination, 'lib'), { recursive: true })
    const selected = new Set(pkg.manifest.files ?? [])
    for (const file of tracked) {
      if (!file.startsWith(`${pkg.directory}/`))
        continue
      const local = file.slice(pkg.directory.length + 1)
      if (!selected.has(local.split('/')[0]!))
        continue
      const target = join(destination, local)
      await mkdir(resolve(target, '..'), { recursive: true })
      await cp(join(root, file), target)
    }
    const dependencies: Record<string, string> = {}
    for (const [dependency, range] of Object.entries(pkg.manifest.dependencies ?? {})) {
      const internal = packages.get(dependency)
      if (internal !== undefined) {
        dependencies[dependency] = internal.manifest.version
        continue
      }
      if (dependency.startsWith('@deepseek-ai/'))
        throw new Error(`Harness runtime must remain a peer: ${dependency}`)
      const pinned = lock.importers[pkg.directory]?.dependencies?.[dependency]?.version.split('(')[0]
      if (pinned === undefined || /^(?:catalog|workspace|link|file):/u.test(pinned))
        throw new Error(`Missing locked runtime version for ${name}: ${dependency} (${range})`)
      if (external[dependency] !== undefined && external[dependency] !== pinned)
        throw new Error(`Conflicting external dependency: ${dependency}`)
      dependencies[dependency] = external[dependency] = pinned
    }
    Object.assign(peers, pkg.manifest.peerDependencies)
    const manifest = { ...pkg.manifest, dependencies }
    delete manifest.devDependencies
    delete manifest.scripts
    delete manifest.files
    await writeFile(join(destination, 'package.json'), `${JSON.stringify(manifest, null, 2)}\n`)
  }
  const bundled = [...included].filter(name => name !== entry.manifest.name).sort()
  const manifest = JSON.parse(await readFile(join(packageRoot, 'package.json'), 'utf8')) as ReleasePackageManifest
  manifest.version = collection.version
  manifest.private = true
  manifest.engines = { node: collection.engines!.node!, dsh: '0.4.0-rc.2' }
  manifest.repository = { type: 'git', url: 'https://github.com/leonialla/deepseek-harness-extensions.git' }
  manifest.dependencies = {
    ...Object.fromEntries(bundled.map(name => [name, packages.get(name)!.manifest.version])),
    ...external,
  }
  manifest.peerDependencies = peers
  manifest.bundleDependencies = bundled
  await writeFile(join(packageRoot, 'package.json'), `${JSON.stringify(manifest, null, 2)}\n`)
  const filename = `dsh-extensions-${collection.version}.tgz`
  const archive = join(output, filename)
  execFileSync('tar', [
    '-czf',
    archive,
    '-C',
    staging,
    'package',
  ], { stdio: 'pipe' })
  const sha256 = createHash('sha256').update(await readFile(archive)).digest('hex')
  await writeFile(join(output, 'SHA256SUMS'), `${sha256}  ${filename}\n`)
  await writeFile(join(output, 'manifest.json'), `${JSON.stringify({
    version: collection.version,
    commit: execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim(),
    archive: filename,
    sha256,
    plugins: [...included].sort(),
    externalDependencies: external,
  }, null, 2)}\n`)
  process.stdout.write(`Prebuilt DSH bundle: ${archive} (${included.size} plugins; Harness runtime excluded)\n`)
}
finally {
  await rm(staging, { recursive: true, force: true })
}
