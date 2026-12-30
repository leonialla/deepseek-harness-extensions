import type { ReaResourcePaths } from './types.ts'
/** Locate and verify the independent REA executable resources. @module */
import { createHash } from 'node:crypto'
import { existsSync, readFileSync, statSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, isAbsolute, relative, resolve } from 'node:path'
import process from 'node:process'
import { z } from 'zod'

const manifestSchema = z.strictObject({
  platform: z.string(),
  arch: z.string(),
  node: z.strictObject({
    path: z.string(),
    sha256: z.string().regex(/^[a-f0-9]{64}$/u),
    version: z.string(),
  }),
  kuna: z.strictObject({
    path: z.string(),
    sha256: z.string().regex(/^[a-f0-9]{64}$/u),
    version: z.string(),
  }),
})
let cached: ReaResourcePaths | undefined
/**
 * Validate a supplied resource manifest before starting either executable.
 * @param manifestPath - Absolute manifest path in an installed resource package.
 * @returns Physical paths whose content and platform match the manifest.
 */
export function verifyResources(manifestPath: string): ReaResourcePaths {
  if (!isAbsolute(manifestPath))
    throw new Error('REA resource manifest must be absolute')
  const manifest = manifestSchema.parse(JSON.parse(readFileSync(manifestPath, 'utf8')))
  if (manifest.platform !== process.platform || manifest.arch !== process.arch)
    throw new Error('REA resources do not match this platform')
  const root = dirname(manifestPath)
  function executable(entry: typeof manifest.node): string {
    const path = resolve(root, entry.path)
    const segment = relative(root, path)
    if (segment === '' || segment.startsWith('..') || isAbsolute(segment))
      throw new Error('REA resource path escapes its package')
    if (!statSync(path).isFile())
      throw new Error('REA resource is not a regular file')
    const hash = createHash('sha256').update(readFileSync(path)).digest('hex')
    if (hash !== entry.sha256)
      throw new Error('REA resource checksum mismatch')
    return path
  }
  return {
    nodePath: executable(manifest.node),
    kunaPath: executable(manifest.kuna),
  }
}
/**
 * Resolve the current platform, retaining checksum verification for this package lifetime.
 * @returns Verified resource paths, or undefined in a source workspace before resources are prepared.
 */
export function packagedResources(): ReaResourcePaths | undefined {
  if (cached !== undefined)
    return cached
  const root = resolve(dirname(createRequire(import.meta.url).resolve('@dsh-extensions/rea-resources/package.json')), 'assets')
  const manifestPath = resolve(root, `${process.platform}-${process.arch}`, 'manifest.json')
  if (!existsSync(manifestPath))
    return undefined
  cached = verifyResources(manifestPath)
  return cached
}
