import { execFileSync } from 'node:child_process'
// @env node
/** Content identity of all authored inputs and delivered resource bytes. */
import { createHash } from 'node:crypto'
import { lstat, readFile } from 'node:fs/promises'
import { join } from 'node:path'
/** Authored working-tree inputs; ignored outputs, personal files and deleted paths are not snapshot inputs. */
export async function sourceInputs(root: string): Promise<string[]> {
  const files = execFileSync('git', [
    'ls-files',
    '--cached',
    '--others',
    '--exclude-standard',
    '-z',
  ], { cwd: root, encoding: 'utf8' }).split('\0').filter(Boolean)
  const inputs: string[] = []
  for (const file of [
    ...new Set(files),
  ].sort()) {
    if (/(?:^|\/)(?:node_modules|lib|dist|artifacts|coverage|\.tmp|\.cache|\.vitest|\.git)(?:\/|$)/u.test(file)
      && !file.includes('/assets/')) {
      throw new Error(`Generated output must not be an authored input: ${file}`)
    }
    if (/(?:^|\/)\.npmrc$/u.test(file) || (/(?:^|\/)\.env(?:\..+)?$/u.test(file) && !file.endsWith('.env.example')))
      throw new Error(`Personal configuration must not enter the snapshot: ${file}`)
    const info = await lstat(join(root, file)).catch((error: NodeJS.ErrnoException) => {
      if (error.code !== 'ENOENT')
        throw error
      return undefined
    })
    if (info)
      inputs.push(file)
  }
  return inputs
}
/** @param root - Workspace root. @returns Deterministic digest excluding generated outputs and dependency installations. */
export async function sourceFingerprint(root: string): Promise<string> {
  const hash = createHash('sha256')
  for (const file of await sourceInputs(root)) {
    if (!(await lstat(join(root, file))).isFile())
      throw new Error(`Authored inputs must be regular files: ${file}`)
    hash.update(file)
    hash.update('\0')
    hash.update(await readFile(join(root, file)))
    hash.update('\0')
  }
  return hash.digest('hex')
}
