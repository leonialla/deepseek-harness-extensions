import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, it } from 'vitest'
import { renderPluginCatalog } from './package-catalog.ts'
import { dependencyIssues, repositoryIssues } from './repository-structure.ts'

it('rejects a dependency cycle between independently loaded packages', () => {
  expect(dependencyIssues([
    {
      name: '@dsh-extensions/a',
      dependencies: { '@dsh-extensions/b': 'workspace:*' },
    },
    {
      name: '@dsh-extensions/b',
      dependencies: { '@dsh-extensions/a': 'workspace:*' },
    },
  ])).toEqual([
    expect.stringContaining('Runtime dependency cycle:'),
  ])
})

it('rejects business code flowing into core and leaf code depending on the composer', () => {
  expect(dependencyIssues([
    {
      name: '@dsh-extensions/core',
      dependencies: { '@dsh-extensions/client-ui-finance': 'workspace:*' },
    },
    { name: '@dsh-extensions/client-ui-finance' },
    {
      name: '@dsh-extensions/client-ui-costs',
      dependencies: { '@dsh-extensions/client-ui-finance': 'workspace:*' },
    },
  ])).toEqual([
    'core must not depend on a business package',
    '@dsh-extensions/client-ui-costs must not depend on the finance composition plugin',
  ])
})

it('rejects domain consumers flowing back into shared UI libraries', () => {
  expect(dependencyIssues([
    {
      name: '@dsh-extensions/client-ui-model-source',
      dependencies: { '@dsh-extensions/client-ui-model-selection': 'workspace:*' },
    },
    { name: '@dsh-extensions/client-ui-model-selection' },
  ])).toContain('@dsh-extensions/client-ui-model-source must not depend on a domain consumer')
})

it('rejects an outdated capability index and undeclared source imports in the executed repository check', async () => {
  const root = await mkdtemp(join(tmpdir(), 'dsh-repository-check-'))
  try {
    const directory = join(root, 'packages/example')
    await mkdir(join(directory, 'src'), { recursive: true })
    await mkdir(join(root, 'docs'))
    const manifest = { name: '@dsh-extensions/example', description: 'An example library' }
    await writeFile(join(directory, 'package.json'), JSON.stringify(manifest))
    await writeFile(join(directory, 'README.md'), '# Example\n')
    for (const path of ['README.md', 'AGENTS.md', 'packages/README.md'])
      await writeFile(join(root, path), '# Repository\n')
    await writeFile(join(root, 'docs/plugins.md'), '# Obsolete index\n')
    await writeFile(join(directory, 'src/index.ts'), 'import \'undeclared-package\'\n')
    const errors = await repositoryIssues(root)
    expect(errors).toContain('docs/plugins.md is stale; run pnpm docs:generate')
    expect(errors).toContainEqual(expect.stringContaining('undeclared runtime dependency undeclared-package'))
    await writeFile(join(root, 'docs/plugins.md'), renderPluginCatalog([
      { directory, manifest },
    ]))
    await writeFile(join(directory, 'src/index.ts'), 'export {}\n')
    expect(await repositoryIssues(root)).toEqual([])
  }
  finally {
    await rm(root, { recursive: true })
  }
})
