/** Maintained Markdown and fenced examples use the repository's built-in Antfu rules. */
import { resolve } from 'node:path'
import { ESLint } from 'eslint'
import { expect, it } from 'vitest'

it('checks Markdown table structure and fixes fenced JavaScript with the built-in rules', async () => {
  const cwd = resolve(import.meta.dirname, '../..')
  const filePath = 'docs/lint-probe.md'
  const eslint = new ESLint({ cwd })
  const [invalid] = await eslint.lintText('# Example\n\n| A | B |\n| --- | --- |\n| one | two | three |\n', { filePath })
  expect(invalid!.messages.some(message => message.ruleId === 'markdown/table-column-count')).toBe(true)
  const code = '# Example\n\n```js\nconst value = "example";\nconsole.log(value);\n```\n'
  const [result] = await eslint.lintText(code, { filePath })
  expect(result!.messages.some(message => message.ruleId === 'style/quotes' || message.ruleId === 'style/semi')).toBe(true)
  const [fixed] = await new ESLint({ cwd, fix: true }).lintText(code, { filePath })
  expect(fixed!.output).toContain('const value = \'example\'\n')
  expect(fixed!.errorCount).toBe(0)
  for (const path of [
    'README.md',
    'AGENTS.md',
    'docs/plugins.md',
    'packages/core/README.md',
  ])
    expect(await eslint.isPathIgnored(path), path).toBe(false)
  expect(await eslint.isPathIgnored('packages/skill-playbooks/assets/example.md')).toBe(true)
}, 30000)
