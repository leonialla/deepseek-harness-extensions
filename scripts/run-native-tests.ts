// @env node
/** Qualify prepared resources using an owned native sample and the real MCP consumer. */
import { execFileSync } from 'node:child_process'
import { mkdir } from 'node:fs/promises'
import { resolve } from 'node:path'
import process from 'node:process'
import { packagedResources } from '../packages/rea-resources/src/index.ts'
import { assertIsolatedRepository } from './isolation-context.ts'
import { runPnpm } from './pnpm.ts'

assertIsolatedRepository(resolve(import.meta.dirname, '..'))

const resources = packagedResources()
if (!resources)
  throw new Error('Prepare the current platform REA resources before running native acceptance')
// Ordinary checks skip dependency scripts; native acceptance prepares Frida only in its owned snapshot.
runPnpm(['rebuild', 'frida'], { stdio: 'inherit' })
const directory = resolve('.tmp/native-acceptance')
await mkdir(directory, { recursive: true })
const binary = resolve(directory, process.platform === 'win32'
  ? 'frida-target.exe'
  : 'frida-target')
execFileSync(process.env.CC ?? 'clang', [
  '-O0',
  '-g',
  '-o',
  binary,
  resolve('packages/rea/tests/fixtures/frida-target.c'),
], { stdio: 'inherit' })
runPnpm([
  'exec',
  'vitest',
  'run',
  '--project',
  'native',
], {
  stdio: 'inherit',
  env: {
    ...process.env,
    DSH_REA_TEST_NODE: resources.nodePath,
    DSH_REA_TEST_KUNA: resources.kunaPath,
    DSH_REA_TEST_FRIDA_TARGET: binary,
    DSH_REA_TEST_KUNA_TARGET: binary,
  },
})
