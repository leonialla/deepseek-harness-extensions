import { glob, readFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { dirname, join, relative, resolve } from 'node:path'
import { expect, it } from 'vitest'

it('uses defined theme variables across every extension stylesheet', async () => {
  const root = resolve(import.meta.dirname, '../../..')
  const files: string[] = []
  for await (const file of glob('packages/*/src/**/*.css', { cwd: root }))
    files.push(file)
  const sources = await Promise.all(files.map(async file => ({ file, css: await readFile(join(root, file), 'utf8') })))
  const require = createRequire(import.meta.url)
  for (const name of ['@deepseek-ai/dsh-client-ui-primitives', '@deepseek-ai/dsh-client-ui-theme']) {
    const source = join(dirname(require.resolve(`${name}/package.json`)), 'src')
    for await (const file of glob('**/*.css', { cwd: source })) {
      sources.push({
        file: relative(root, join(source, file)),
        css: await readFile(join(source, file), 'utf8'),
      })
    }
  }
  const defined = new Set(sources.flatMap(({ css }) => Array.from(css.matchAll(/(--[\w-]+)\s*:/gu), match => match[1]!)))
  const missing = sources.filter(({ file }) => file.startsWith('packages/')).flatMap(({ file, css }) =>
    Array.from(css.matchAll(/var\((--dsw-[\w-]+)\s*\)/gu), match => ({ file, token: match[1]! }))
      .filter(({ token }) => !defined.has(token)))
  expect(missing).toEqual([])
})
