import type { Plugin } from 'vite'
import { existsSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, resolve } from 'node:path'

/** Resolve the installed public Client declarations to their shipped source for jsdom tests. */
export function harnessClientSources(): Plugin {
  const require = createRequire(import.meta.url)
  return {
    name: 'harness-client-test-source',
    enforce: 'pre',
    resolveId(id) {
      const match = /^(@deepseek-ai\/dsh-[^/]+)\/(client(?:\/.*)?)$/.exec(id)
      if (!match)
        return null
      const name = match[1]!
      const subpath = match[2]!
      const manifestPath = require.resolve(`${name}/package.json`)
      const directory = dirname(manifestPath)
      const manifest = JSON.parse(readFileSync(manifestPath, 'utf8')) as {
        exports: Record<string, { types?: string }>
      }
      const declared = manifest.exports[`./${subpath}`]?.types
      if (declared === undefined)
        throw new Error(`No declared Client type entry: ${id}`)
      const candidate = resolve(directory, declared.replace('./lib/types/', './src/').replace(/\.d\.ts$/, '.ts'))
      if (existsSync(candidate))
        return candidate
      if (existsSync(`${candidate}x`))
        return `${candidate}x`
      throw new Error(`Installed Client source is missing: ${id}`)
    },
  }
}
