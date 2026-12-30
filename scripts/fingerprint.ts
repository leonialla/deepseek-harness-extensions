// @env node
/** Content identity of all authored inputs and delivered resource bytes. */
import { createHash } from 'node:crypto'
import { readdir, readFile } from 'node:fs/promises'
import { join } from 'node:path'
/** @param root - Workspace root. @returns Deterministic digest excluding generated outputs and dependency installations. */
export async function sourceFingerprint(root: string): Promise<string> {
  const hash = createHash('sha256')
  const ignored = new Set([
    'node_modules',
    'lib',
    'dist',
    'coverage',
    '.tmp',
    'artifacts',
    '.git',
    '.vitest',
    '.cache',
    '.idea',
    '.eslintcache',
  ])
  async function visit(relative: string): Promise<void> {
    const entries = await readdir(join(root, relative), { withFileTypes: true })
    for (const entry of entries.sort((a, b) => a.name.localeCompare(b.name))) {
      if (ignored.has(entry.name) || entry.name.endsWith('.log') || entry.name.startsWith('.env'))
        continue
      const path = join(relative, entry.name)
      if (entry.isDirectory()) {
        await visit(path)
      }
      else if (entry.isFile()) {
        hash.update(path)
        hash.update('\0')
        hash.update(await readFile(join(root, path)))
        hash.update('\0')
      }
    }
  }
  await visit('')
  return hash.digest('hex')
}
