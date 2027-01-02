import type { UserConfig } from 'tsdown'
// @env node
import { existsSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, relative, resolve } from 'node:path'
import process from 'node:process'
import { decoratorPlugin } from '@deepseek-ai/dsh-typert-generator/tsdown'
import { transform } from 'lightningcss'
import { extensionConfig } from './index.ts'

/** Build a plugin Host package and, when present, its browser loader factory. */
export function pluginConfig(entry: Record<string, string>, client: boolean): UserConfig[] {
  const host = extensionConfig({
    entry,
  })
  host.outDir = 'lib'
  host.tsconfig = 'tsconfig.host.json'
  const packageDirectory = process.cwd()
  host.plugins = [
    decoratorPlugin(),
  ]
  host.clean = false
  if (!client)
    return [host]
  const manifest = JSON.parse(readFileSync('package.json', 'utf8')) as { name: string, dependencies?: Record<string, string> }
  const styles: Record<string, { text: () => string }> = {}
  const shared = (id: string): boolean => id === '@deepseek-ai/cordis'
    || id === 'react' || id.startsWith('react/') || id === 'react-dom' || id.startsWith('react-dom/')
    || /\/client$/.test(id) || id === '@deepseek-ai/dsh-client-store'
  const browser: UserConfig = {
    entry: {
      client: existsSync('src/client/index.ts')
        ? 'src/client/index.ts'
        : 'src/client/index.tsx',
    },
    outDir: 'lib',
    platform: 'browser',
    target: 'es2022',
    format: ['cjs'],
    dts: false,
    clean: false,
    sourcemap: true,
    minify: true,
    outExtensions: () => ({ js: '.js' }),
    define: {
      'process.env.NODE_ENV': JSON.stringify('production'),
    },
    deps: {
      neverBundle: shared,
      alwaysBundle: id => !shared(id),
    },
    outputOptions: {
      codeSplitting: false,
      banner: `window.__ModuleLoader__.load({id:${JSON.stringify(manifest.name)},factory:(require)=>{var module={exports:{}};var exports=module.exports;`,
      footer: () => `return module.exports;},meta:()=>({stylesheets:{${Object.entries(styles).map(([path, value]) => `${JSON.stringify(path)}:{text:()=>${JSON.stringify(value.text())}}`).join(',')}}})});`,
    },
    plugins: [
      {
        name: 'extension-css',
        resolveId(id, importer) {
          return /\.css(?:\?inline)?$/.test(id)
            ? `\0extension-style:${id.startsWith('.')
              ? resolve(dirname(importer ?? resolve('src/client/index.ts')), id)
              : createRequire(importer ?? resolve('src/client/index.ts')).resolve(id.replace(/\?inline$/, '')) + (id.endsWith('?inline')
                ? '?inline'
                : '')}.js`
            : null
        },
        load(id) {
          if (!id.startsWith('\0extension-style:'))
            return null
          const reference = id.slice('\0extension-style:'.length, -3)
          const inline = reference.endsWith('?inline')
          const path = inline
            ? reference.slice(0, -7)
            : reference
          const output = transform({
            filename: relative(packageDirectory, path),
            code: readFileSync(path),
            cssModules: path.endsWith('.module.css'),
            minify: true,
          })
          const css = output.code.toString()
          if (inline)
            return `export default ${JSON.stringify(css)};`
          styles[relative(packageDirectory, path).replaceAll('\\', '/')] = {
            text: () => css,
          }
          const classes = Object.fromEntries(Object.entries(output.exports ?? {}).map(([key, value]) => [key, value.name]))
          return `export default ${JSON.stringify(classes)};`
        },
      },
    ],
  }
  // Host/client declaration builds need CSS handling, but must preserve their original SDK imports.
  host.plugins = [
    decoratorPlugin(),
    browser.plugins,
  ]
  if (manifest.dependencies?.['@dsh-extensions/client-rpc'] !== undefined) {
    browser.plugins = [
      {
        name: 'shared-client-rpc-codecs',
        resolveId(id) {
          return id === 'zod' || id === '@deepseek-ai/dsh-typert-protocol/remote-info'
            ? { id: '@dsh-extensions/client-rpc/client', external: true }
            : null
        },
      },
      browser.plugins,
    ]
  }
  const clientTypes = {
    ...host,
    tsconfig: 'tsconfig.client.json',
    entry: {
      'client/index': existsSync('src/client/index.ts')
        ? 'src/client/index.ts'
        : 'src/client/index.tsx',
    },
  }
  return [host, clientTypes, browser]
}
