import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, it } from 'vitest'
import { checkProjects, typecheckProjects } from './typecheck.ts'

it('checks package faces and standalone projects without checking empty reference containers', async () => {
  const root = await mkdtemp(join(tmpdir(), 'dsh-typecheck-projects-'))
  try {
    for (const area of ['packages/plugin', 'packages/core', 'tooling/build-config'])
      await mkdir(join(root, area), { recursive: true })
    for (const config of [
      'packages/plugin/tsconfig.json',
      'packages/plugin/tsconfig.host.json',
      'packages/plugin/tsconfig.client.json',
      'packages/core/tsconfig.json',
      'tooling/build-config/tsconfig.json',
    ])
      await writeFile(join(root, config), '{}')
    expect(typecheckProjects(root).map(project => project.slice(root.length + 1))).toEqual([
      'tsconfig.host.json',
      'tsconfig.client.json',
      'packages/core/tsconfig.json',
      'packages/plugin/tsconfig.host.json',
      'packages/plugin/tsconfig.client.json',
      'tooling/build-config/tsconfig.json',
    ])
  }
  finally {
    await rm(root, { recursive: true })
  }
})

it('detects a missing Context augmentation hidden by the root program and accepts an explicit type import', async () => {
  const root = await mkdtemp(join(tmpdir(), 'dsh-typecheck-context-'))
  try {
    await writeFile(join(root, 'context.ts'), 'export interface Context {}\n')
    await writeFile(join(root, 'renderer.ts'), `import type {} from './context.ts'
declare module './context.ts' { interface Context { slots: { entries(): string[] } } }
`)
    const consumer = `import type { Context } from './context.ts'
export const entries = (ctx: Context): string[] => ctx.slots.entries()
`
    await writeFile(join(root, 'consumer.ts'), consumer)
    await writeFile(join(root, 'fixed.ts'), `import type {} from './renderer.ts'\n${consumer}`)
    for (const [name, files] of [
      [
        'root',
        ['consumer.ts', 'renderer.ts'],
      ],
      [
        'leaf',
        ['consumer.ts'],
      ],
      [
        'fixed',
        ['fixed.ts'],
      ],
    ] as const) {
      await writeFile(join(root, `${name}.json`), JSON.stringify({
        compilerOptions: {
          target: 'ES2024',
          module: 'ESNext',
          moduleResolution: 'Bundler',
          strict: true,
          types: [],
          allowImportingTsExtensions: true,
          skipLibCheck: true,
        },
        files,
      }))
    }
    const codes = new Map<string, number[]>()
    expect(checkProjects(['root', 'leaf', 'fixed'].map(name => join(root, `${name}.json`)), (project, diagnostics) => {
      codes.set(project, diagnostics.map(diagnostic => diagnostic.code))
    })).toBe(false)
    expect(codes.get(join(root, 'root.json'))).toEqual([])
    expect(codes.get(join(root, 'leaf.json'))).toEqual([2339])
    expect(codes.get(join(root, 'fixed.json'))).toEqual([])
    expect(checkProjects([
      join(root, 'fixed.json'),
    ], () => {})).toBe(true)
  }
  finally {
    await rm(root, { recursive: true })
  }
}, 15_000)

it('fails and reports unreadable and invalid project configurations', async () => {
  const root = await mkdtemp(join(tmpdir(), 'dsh-typecheck-config-'))
  try {
    const missing = join(root, 'missing.json')
    const invalid = join(root, 'invalid.json')
    await writeFile(invalid, '{ "compilerOptions": { "unknownOption": true }, "files": [] }')
    const reported: number[] = []
    expect(checkProjects([missing, invalid], (_project, diagnostics) => reported.push(...diagnostics.map(diagnostic => diagnostic.code)))).toBe(false)
    expect(reported).toContain(5083)
    expect(reported).toContain(5023)
  }
  finally {
    await rm(root, { recursive: true })
  }
})
