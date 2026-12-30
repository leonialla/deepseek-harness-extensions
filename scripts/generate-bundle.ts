// @env node
/** Copy the owned professional preset patches into the carrier artifact. */
import { copyFile, mkdir } from 'node:fs/promises'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../', import.meta.url))
const output = resolve(root, 'packages/bundle-all/lib/patches')
await mkdir(output, { recursive: true })
for (const mode of ['security', 'reverse', 'writing']) await copyFile(resolve(root, `packages/modes/presets/${mode}.patch.yml`), resolve(output, `${mode}.patch.yml`))
await copyFile(resolve(root, 'packages/rtk-hooks/cordis.patch.yml'), resolve(output, 'rtk.patch.yml'))
await copyFile(resolve(root, 'packages/client-ui-terminal/cordis.patch.yml'), resolve(output, 'terminal.patch.yml'))
