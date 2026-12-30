import { expect, it } from 'vitest'
import { parse } from 'yaml'
import { themePreferencePatch } from './theme-preferences.ts'

it('preserves user YAML bytes and carries explicit original theme and font choices', () => {
  const original = '# user comment\n- id: ui-theme\n  config:\n    preference: system\n    codeFontSize: 12\n- id: other\n  config:\n    value: !!js ownerExpression()\n'
  const updated = themePreferencePatch(original)
  expect(updated.startsWith(original)).toBe(true)
  const rows: unknown = parse(updated, {
    customTags: [
      {
        tag: 'tag:yaml.org,2002:js',
        resolve: (value: string) => value,
      },
    ],
  })
  expect(rows).toContainEqual({
    id: 'extension-ui-theme',
    name: '@dsh-extensions/client-ui-theme',
    config: { preference: 'system', codeFontSize: 12 },
  })
  expect(themePreferencePatch(updated)).toBe(updated)
})
it('keeps explicit extension preferences and empty patches unchanged', () => {
  const original = '- id: ui-theme\n  config: {preference: dark}\n- id: extension-ui-theme\n  config: {preference: light}\n'
  expect(themePreferencePatch(original)).toBe(original)
  expect(themePreferencePatch('')).toBe('')
})
it('rejects invalid original values before a profile write', () => {
  expect(() => themePreferencePatch('- id: ui-theme\n  config: {codeFontSize: broken}\n')).toThrow()
})
