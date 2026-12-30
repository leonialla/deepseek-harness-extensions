import { expect, it } from 'vitest'
import { renderPluginCatalog } from './package-catalog.ts'

it('lists actual package identities, descriptions and internal dependencies in directory order', () => {
  const document = renderPluginCatalog([
    {
      directory: '/workspace/packages/z',
      manifest: {
        name: '@local/z',
        description: 'Shares A | B',
        dependencies: { '@dsh-extensions/a': 'workspace:*', 'react': '^19' },
      },
    },
    {
      directory: '/workspace/packages/a',
      manifest: { name: '@dsh-extensions/a', description: 'A shared library' },
    },
  ])
  expect(document).toContain('共 2 个私有包')
  expect(document).toMatch(/\| \[z\]\(\.\.\/packages\/z\/README\.md\)\s+\| Shares A \\\| B\s+\| a\s+\|/u)
  expect(document.indexOf('| [a]')).toBeLessThan(document.indexOf('| [z]'))
  expect(document).not.toContain('react')
})

it('rejects a package without a maintained capability description', () => {
  expect(() => renderPluginCatalog([
    {
      directory: '/workspace/packages/a',
      manifest: { name: 'a' },
    },
  ])).toThrow('must describe')
})
