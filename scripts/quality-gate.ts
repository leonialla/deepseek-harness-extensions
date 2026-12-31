// @env node
/** Run portable checks, optionally qualify installed runtimes, and record the accepted source. */
import { mkdir, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import process from 'node:process'
import { sourceFingerprint } from './fingerprint.ts'
import { assertIsolatedRepository } from './isolation-context.ts'
import { runPnpm } from './pnpm.ts'

assertIsolatedRepository(resolve(import.meta.dirname, '..'))

const commands = [
  'check:structure',
  'check:release',
  'typecheck',
  'lint',
  'build',
  'test',
  'test:artifacts',
  ...process.argv.includes('--integration')
    ? ['test:profile', 'test:native']
    : [],
  'typecheck',
  'lint',
]
for (const command of commands)
  runPnpm(['run', command], { stdio: 'inherit' })
await mkdir('artifacts', { recursive: true })
await writeFile('artifacts/verified.json', `${JSON.stringify({
  sourceSha256: await sourceFingerprint(process.cwd()),
  commands,
  verifiedAt: new Date().toISOString(),
}, null, 2)}\n`)
