/** Shipped client factories deliver inline global CSS separately from module class exports. */
import { execFile } from 'node:child_process'
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { join, resolve } from 'node:path'
import process from 'node:process'
import { pathToFileURL } from 'node:url'
import { promisify } from 'node:util'
import { runInNewContext } from 'node:vm'
import { expect, it } from 'vitest'

interface ClientFixture {
  id: string
  factory: () => { inlineCSS: string, className: string }
  meta: () => { stylesheets: Record<string, { text: () => string }> }
}
it('delivers global inline CSS as text and module CSS as scoped classes', async () => {
  const root = resolve(import.meta.dirname, '../../..')
  const temporary = join(root, '.tmp')
  await mkdir(temporary, { recursive: true })
  const directory = await mkdtemp(join(temporary, 'client-css-'))
  try {
    await mkdir(join(directory, 'src/client'), { recursive: true })
    await writeFile(join(directory, 'package.json'), JSON.stringify({ name: '@dsh-extensions/css-fixture', type: 'module' }))
    await writeFile(join(directory, 'src/index.ts'), 'export function apply(): void {}\n')
    await writeFile(join(directory, 'src/client/index.ts'), 'import globalCSS from "./global.css?inline"; import classes from "./component.module.css"; export const inlineCSS = globalCSS; export const className = classes.card\n')
    await writeFile(join(directory, 'src/client/global.css'), 'body[data-test-mode] { color: rgb(1, 2, 3); }\n')
    await writeFile(join(directory, 'src/client/component.module.css'), '.card { display: grid; }\n')
    await writeFile(join(directory, 'src/css.d.ts'), 'declare module "*.css?inline" {const css: string;export default css} declare module "*.module.css" {const classes: Record<string,string>;export default classes}\n')
    for (const face of ['host', 'client']) {
      await writeFile(join(directory, `tsconfig.${face}.json`), JSON.stringify({
        extends: join(root, 'tsconfig.base.json'),
        include: face === 'host'
          ? ['src/index.ts']
          : ['src/client/**/*.ts', 'src/css.d.ts'],
      }))
    }
    const require = createRequire(import.meta.url)
    const script = `import {build} from ${JSON.stringify(pathToFileURL(require.resolve('tsdown')).href)};import {pluginConfig} from ${JSON.stringify(pathToFileURL(join(root, 'tooling/build-config/src/plugins.ts')).href)};for (const config of pluginConfig({index:'src/index.ts'},true)) await build({...config,config:false})`
    await promisify(execFile)(process.execPath, ['--input-type=module', '--eval', script], { cwd: directory, timeout: 30000, maxBuffer: 1024 * 1024 })
    const registrations: ClientFixture[] = []
    runInNewContext(await readFile(join(directory, 'lib/client.js'), 'utf8'), {
      window: {
        __ModuleLoader__: {
          load: (fixture: ClientFixture): void => {
            registrations.push(fixture)
          },
        },
      },
    })
    expect(registrations).toHaveLength(1)
    const fixture = registrations[0]!
    const exports = fixture.factory()
    expect(exports.inlineCSS).toContain('body[data-test-mode]')
    expect(exports.inlineCSS).toContain('#010203')
    expect(exports.className).toMatch(/card/u)
    const sheets = Object.entries(fixture.meta().stylesheets)
    expect(sheets).toHaveLength(1)
    expect(sheets[0]![0]).toBe('src/client/component.module.css')
    expect(sheets[0]![1].text()).toContain(`.${exports.className}`)
  }
  finally {
    await rm(directory, { recursive: true })
  }
}, 30000)
