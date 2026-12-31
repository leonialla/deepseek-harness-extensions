/** Install the latest official Catppuccin artwork without executing extension code. */
import { createHash, randomUUID } from 'node:crypto'
import { mkdir, mkdtemp, readdir, readFile, rename, rm, writeFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import process from 'node:process'
import { setTimeout as delay } from 'node:timers/promises'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { unzipSync } from 'fflate'
import { z } from 'zod'
import { generateIconCss, parseIconManifest, resolveIconAssets } from './generate-file-icons.ts'
import { assertIsolatedRepository } from './isolation-context.ts'

const RELEASE = 'https://open-vsx.org/api/Catppuccin/catppuccin-vsc-icons/latest'
const MAX_ARCHIVE_BYTES = 32 * 1024 * 1024
const MAX_RESOURCE_BYTES = 32 * 1024 * 1024
const versionSchema = z.string().regex(/^\d+\.\d+\.\d+(?:-[\w.-]+)?$/u)
const releaseSchema = z.object({
  namespace: z.literal('Catppuccin'),
  name: z.literal('catppuccin-vsc-icons'),
  version: versionSchema,
  files: z.object({
    download: z.string().url(),
    sha256: z.string().url(),
  }),
})

/**
 * Restrict download metadata to the official publisher's immutable release paths.
 * @param value - Open VSX release metadata.
 * @returns The validated release and resource URLs.
 */
export function parseIconRelease(value: unknown): z.infer<typeof releaseSchema> {
  const release = releaseSchema.parse(value)
  for (const address of Object.values(release.files)) {
    const url = new URL(address)
    if (url.origin !== 'https://open-vsx.org' || !url.pathname.startsWith(`/api/Catppuccin/catppuccin-vsc-icons/${release.version}/file/`) || url.search !== '' || url.hash !== '' || url.username !== '' || url.password !== '')
      throw new Error('Catppuccin download URL is outside the official release')
  }
  return release
}

/**
 * Verify the archive and extract only SVGs, association manifests and licensing.
 * @param bytes - Official VSIX download.
 * @param checksum - Published SHA-256 text.
 * @param version - Expected release version.
 * @returns Resource files keyed by safe, package-relative paths.
 */
export function extractIconResources(bytes: Uint8Array, checksum: string, version: string): ReadonlyMap<string, Uint8Array> {
  if (bytes.byteLength > MAX_ARCHIVE_BYTES)
    throw new Error('Catppuccin archive exceeds the resource limit')
  const expected = /^[\da-f]{64}/iu.exec(checksum.trim())?.[0]?.toLowerCase()
  if (expected === undefined || createHash('sha256').update(bytes).digest('hex') !== expected)
    throw new Error('Catppuccin archive SHA-256 verification failed')
  let total = 0
  const files = unzipSync(bytes, {
    filter: (file) => {
      const accepted = /^extension\/dist\/(?:latte|mocha)\/(?:theme\.json|icons\/[\w+.-]+\.svg)$/u.test(file.name)
        || file.name === 'extension/LICENSE.txt' || file.name === 'extension/package.json'
      if (!accepted)
        return false
      total += file.originalSize
      if (file.originalSize > 4 * 1024 * 1024 || total > MAX_RESOURCE_BYTES)
        throw new Error('Catppuccin extracted resources exceed the resource limit')
      return true
    },
  })
  const text = (name: string): string => {
    const bytes = files[name]
    if (bytes === undefined)
      throw new Error(`Missing Catppuccin resource: ${name}`)
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes)
  }
  z.object({
    name: z.literal('catppuccin-vsc-icons'),
    publisher: z.literal('Catppuccin'),
    license: z.literal('MIT'),
    version: z.literal(version),
  }).parse(JSON.parse(text('extension/package.json')))
  const result = new Map<string, Uint8Array>([
    [
      'LICENSE.catppuccin.txt',
      new TextEncoder().encode(text('extension/LICENSE.txt')),
    ],
  ])
  for (const flavor of ['latte', 'mocha'] as const) {
    const prefix = `extension/dist/${flavor}/`
    const manifest = parseIconManifest(JSON.parse(text(`${prefix}theme.json`)))
    result.set(`${flavor}/theme.json`, files[`${prefix}theme.json`]!)
    for (const { iconPath } of Object.values(manifest.iconDefinitions)) {
      const path = iconPath.slice(2)
      const svg = text(`${prefix}${path}`)
      if (!/<svg\b/u.test(svg) || /<(?:script|foreignObject|!DOCTYPE)\b|(?:href\s*=\s*["']|url\(\s*)https?:/iu.test(svg))
        throw new Error(`Catppuccin artwork is not an offline SVG: ${path}`)
      result.set(`${flavor}/${path}`, files[`${prefix}${path}`]!)
    }
  }
  return result
}

class DownloadHttpError extends Error {
  readonly status: number

  constructor(status: number) {
    super(`Catppuccin download failed: HTTP ${status}`)
    this.status = status
  }
}

/**
 * Download bounded resources, retrying transient transport and server failures twice.
 * @param url - Validated resource URL or the fixed official metadata endpoint.
 * @returns The complete resource bytes.
 */
export async function fetchIconResource(url: string): Promise<Uint8Array> {
  for (let attempt = 0; ; attempt += 1) {
    try {
      const response = await fetch(url, {
        signal: AbortSignal.timeout(30_000),
      })
      if (!response.ok) {
        await response.body?.cancel()
        throw new DownloadHttpError(response.status)
      }
      const bytes = new Uint8Array(await response.arrayBuffer())
      if (bytes.byteLength > MAX_ARCHIVE_BYTES)
        throw new Error('Catppuccin download exceeds the resource limit')
      return bytes
    }
    catch (error) {
      const retryable = error instanceof TypeError
        || (error instanceof DownloadHttpError && (error.status === 429 || error.status >= 500))
        || (error instanceof DOMException && error.name === 'TimeoutError')
      if (!retryable || attempt >= 2)
        throw error
      process.stdout.write(`Catppuccin icons: retrying a failed download (${attempt + 2}/3)\n`)
      await delay(250 * (attempt + 1))
    }
  }
}

async function atomicText(path: string, text: string): Promise<void> {
  const temporary = `${path}.${randomUUID()}.tmp`
  await writeFile(temporary, text, { flag: 'wx' })
  await rename(temporary, path)
}

async function verifyCache(directory: string, version?: string, digest?: string): Promise<{ version: string, sha256: string }> {
  const source = z.object({
    version: versionSchema,
    sha256: z.string().regex(/^[\da-f]{64}$/u),
    files: z.record(z.string().regex(/^(?:LICENSE\.catppuccin\.txt|(?:latte|mocha)\/(?:theme\.json|icons\/[\w+.-]+\.svg))$/u), z.string().regex(/^[\da-f]{64}$/u)),
  }).parse(JSON.parse(await readFile(resolve(directory, 'source.json'), 'utf8')))
  if ((version !== undefined && source.version !== version) || (digest !== undefined && source.sha256 !== digest))
    throw new Error('Catppuccin cached release metadata does not match the selected version')
  for (const [path, hash] of Object.entries(source.files)) {
    if (createHash('sha256').update(await readFile(resolve(directory, path))).digest('hex') !== hash)
      throw new Error(`Catppuccin cached resource failed integrity verification: ${path}`)
  }
  for (const flavor of ['latte', 'mocha'] as const) {
    const theme = parseIconManifest(JSON.parse(await readFile(resolve(directory, flavor, 'theme.json'), 'utf8')))
    for (const path of [
      'LICENSE.catppuccin.txt',
      `${flavor}/theme.json`,
      ...Object.values(theme.iconDefinitions).map(icon => `${flavor}/${icon.iconPath.slice(2)}`),
    ]) {
      if (source.files[path] === undefined)
        throw new Error(`Catppuccin cached resource has no integrity record: ${path}`)
    }
  }
  return { version: source.version, sha256: source.sha256 }
}

async function update(): Promise<void> {
  const root = resolve(dirname(fileURLToPath(import.meta.url)), '../packages/client-ui-file-icons')
  const assets = resolve(root, 'assets')
  const offline = z.enum(['0', '1']).default('0').parse(process.env.DSH_ICONSET_OFFLINE) === '1'
  if (offline) {
    const selected = await resolveIconAssets(assets)
    if (selected !== assets)
      await verifyCache(selected)
    await atomicText(resolve(root, 'src/client/icons.generated.css'), await generateIconCss(assets))
    process.stdout.write('Catppuccin icons: validated cached resources (offline install)\n')
    return
  }
  const release = parseIconRelease(JSON.parse(new TextDecoder().decode(await fetchIconResource(RELEASE))))
  const current = await resolveIconAssets(assets)
  if (current !== assets) {
    const cached = await verifyCache(current)
    if (cached.version === release.version) {
      await atomicText(resolve(root, 'src/client/icons.generated.css'), await generateIconCss(assets))
      process.stdout.write(`Catppuccin icons: ${release.version} (latest version already cached), resource integrity verified\n`)
      return
    }
  }
  const checksum = new TextDecoder().decode(await fetchIconResource(release.files.sha256))
  const digest = z.string().regex(/^[\da-f]{64}$/iu).parse(checksum.trim().slice(0, 64)).toLowerCase()
  const directory = `versions/${release.version}-${digest.slice(0, 12)}`
  const target = resolve(assets, directory)
  let present = true
  try {
    await readFile(resolve(target, 'source.json'), 'utf8')
  }
  catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT')
      throw error
    present = false
  }
  if (present)
    await verifyCache(target, release.version, digest)
  if (!present) {
    const resources = extractIconResources(await fetchIconResource(release.files.download), checksum, release.version)
    const versions = resolve(assets, 'versions')
    await mkdir(versions, { recursive: true })
    const stage = await mkdtemp(resolve(versions, '.stage-'))
    try {
      for (const [path, bytes] of resources) {
        const destination = resolve(stage, path)
        await mkdir(dirname(destination), { recursive: true })
        await writeFile(destination, bytes)
      }
      const files = Object.fromEntries([...resources].map(([path, bytes]) => [
        path,
        createHash('sha256').update(bytes).digest('hex'),
      ]))
      await writeFile(resolve(stage, 'source.json'), `${JSON.stringify({
        version: release.version,
        sha256: digest,
        download: release.files.download,
        source: RELEASE,
        license: 'MIT',
        files,
      }, null, 2)}\n`)
      await generateIconCss(stage)
      await rename(stage, target)
    }
    catch (error) {
      const entries = await readdir(stage)
      process.stdout.write(`Removing owned Catppuccin staging directory ${stage} (${entries.length} top-level entries)\n`)
      await rm(stage, { recursive: true })
      throw error
    }
  }
  const selected = JSON.stringify({ directory, version: release.version, sha256: digest }, null, 2)
  await atomicText(resolve(assets, 'current.json'), `${selected}\n`)
  await atomicText(resolve(root, 'src/client/icons.generated.css'), await generateIconCss(assets))
  process.stdout.write(`Catppuccin icons: ${release.version} (${present ? 'cached' : 'downloaded'}), SHA-256 verified\n`)
}

if (process.argv[1] !== undefined && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  assertIsolatedRepository(resolve(import.meta.dirname, '..'))
  void update()
}
