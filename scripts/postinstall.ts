// @env node
/** Installing development dependencies must not rewrite assets used by a running linked client. */
import { execFileSync } from 'node:child_process'
import { resolve } from 'node:path'
import process from 'node:process'
import { assertIsolatedRepository } from './isolation-context.ts'

if (process.env.DSH_EXTENSION_ISOLATION !== undefined) {
  assertIsolatedRepository(resolve(import.meta.dirname, '..'))
  execFileSync(process.execPath, ['scripts/update-file-icons.ts'], { stdio: 'inherit' })
}
else {
  process.stdout.write('Generated assets are prepared only by isolated build/test commands.\n')
}
