import { execFile } from 'node:child_process'
import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import process from 'node:process'
import { promisify } from 'node:util'
import { runInNewContext } from 'node:vm'
import { expect, it } from 'vitest'
import { parse } from 'yaml'

const execute = promisify(execFile)
const repository = resolve(import.meta.dirname, '../..')
const pnpmCli = process.env.npm_execpath

async function pnpm(args: string[], cwd: string): Promise<void> {
  if (pnpmCli === undefined)
    throw new Error('Run artifact tests through pnpm.')
  const script = /\.[cm]?js$/u.test(pnpmCli)
  await execute(script ? process.execPath : pnpmCli, script
    ? [pnpmCli, ...args]
    : args, { cwd, timeout: 90_000, maxBuffer: 2 * 1024 * 1024 })
}

it('delivers real core, shared model UI and startup packages to an isolated ESM and TypeScript consumer', async () => {
  const temporaryRoot = join(repository, '.tmp')
  await mkdir(temporaryRoot, { recursive: true })
  const directory = await mkdtemp(join(temporaryRoot, 'product-delivery-'))
  if (!directory.startsWith(`${temporaryRoot}/`) && !directory.startsWith(`${temporaryRoot}\\`))
    throw new Error('Artifact consumer was not created under the owned temporary root')
  const consumer = await mkdtemp(join(tmpdir(), 'dsh-product-consumer-'))
  try {
    const peers = new Set(['@types/node', '@types/react', '@types/react-dom'])
    const dependencies: Record<string, string> = {}
    for (const name of ['core', 'client-ui-model-source', 'client-ui-startup']) {
      const packageDirectory = join(repository, 'packages', name)
      const manifest = JSON.parse(await readFile(join(packageDirectory, 'package.json'), 'utf8')) as { name: string, peerDependencies?: Record<string, string> }
      for (const peer of Object.keys(manifest.peerDependencies ?? {})) peers.add(peer)
      const archive = join(directory, `${name}.tgz`)
      await pnpm([
        '--config.ignore-scripts=true',
        'pack',
        '--out',
        archive,
      ], packageDirectory)
      dependencies[manifest.name] = `file:${archive}`
    }
    const require = createRequire(import.meta.url)
    const workspace = parse(await readFile(join(repository, 'pnpm-workspace.yaml'), 'utf8')) as { catalog: Record<string, string> }
    for (const peer of peers) {
      const manifestPath = require.resolve(`${peer}/package.json`)
      const installed = JSON.parse(await readFile(manifestPath, 'utf8')) as { version: string }
      if (peer.startsWith('@deepseek-ai/'))
        expect(installed.version, `${peer} must be the qualified SDK`).toBe(workspace.catalog[peer])
      dependencies[peer] = `link:${dirname(manifestPath)}`
    }
    await writeFile(join(consumer, 'pnpm-workspace.yaml'), 'packages: [.]\nautoInstallPeers: false\n')
    await writeFile(join(consumer, 'package.json'), JSON.stringify({ private: true, type: 'module', dependencies }))
    await pnpm([
      'install',
      '--prefer-offline',
      '--ignore-scripts',
      '--ignore-workspace',
    ], consumer)
    const result = await execute(process.execPath, ['--input-type=module', '--eval', 'import { atIndex, rankByName } from "@dsh-extensions/core"; import { apply } from "@dsh-extensions/client-ui-startup"; apply(); console.log(JSON.stringify({value:atIndex([42],0),names:rankByName([{name:"reverse"},{name:"writing"}],"rev").map(x=>x.name)}))'], { cwd: consumer })
    expect(JSON.parse(result.stdout) as { value: number, names: string[] }).toEqual({
      value: 42,
      names: ['reverse'],
    })

    for (const name of ['core', 'client-ui-model-source', 'client-ui-startup']) {
      const installed = join(consumer, 'node_modules/@dsh-extensions', name)
      expect((await readFile(join(installed, 'LICENSE'), 'utf8')).length).toBeGreaterThan(100)
      expect((await readFile(join(installed, 'NOTICE'), 'utf8')).trim()).not.toBe('')
      expect((await readFile(join(installed, 'lib/index.d.ts'), 'utf8')).trim()).not.toBe('')
      const manifest = JSON.parse(await readFile(join(installed, 'package.json'), 'utf8')) as { devDependencies: Record<string, string> }
      expect(Object.values(manifest.devDependencies).some(value => /^(?:workspace|catalog):/u.test(value))).toBe(false)
    }
    for (const name of ['client-ui-model-source', 'client-ui-startup']) {
      const installed = join(consumer, 'node_modules/@dsh-extensions', name)
      const registrations: { id: string, meta: () => { stylesheets: Record<string, { text: () => string }> } }[] = []
      runInNewContext(await readFile(join(installed, 'lib/client.js'), 'utf8'), {
        window: {
          __ModuleLoader__: {
            load: (entry: typeof registrations[number]): void => { registrations.push(entry) },
          },
        },
      })
      expect(registrations).toHaveLength(1)
      expect(registrations[0]!.id).toBe(`@dsh-extensions/${name}`)
      expect(Object.values(registrations[0]!.meta().stylesheets).every(sheet => sheet.text().length > 0)).toBe(true)
      expect(Object.keys(registrations[0]!.meta().stylesheets).length).toBeGreaterThan(0)
    }
    const startup = join(consumer, 'node_modules/@dsh-extensions/client-ui-startup')
    const manifest = JSON.parse(await readFile(join(startup, 'package.json'), 'utf8')) as { dsh: { bundle: { patch: string } } }
    expect(await readFile(join(startup, manifest.dsh.bundle.patch), 'utf8')).toContain('@dsh-extensions/client-ui-startup')
    await writeFile(join(consumer, 'index.ts'), 'import { atIndex } from "@dsh-extensions/core"; import type { ModelSourceKind } from "@dsh-extensions/client-ui-model-source/client"; const value: number = atIndex([42],0); const kind: ModelSourceKind = "deepseek"; void [value,kind];\n')
    const tsc = [
      join(repository, 'node_modules/typescript/bin/tsc'),
      '--noEmit',
      '--strict',
      '--skipLibCheck',
      '--module',
      'NodeNext',
      '--moduleResolution',
      'NodeNext',
      '--target',
      'ES2023',
      'index.ts',
    ]
    await execute(process.execPath, tsc, { cwd: consumer })
    await writeFile(join(consumer, 'index.ts'), 'import type { ModelSourceKind } from "@dsh-extensions/client-ui-model-source/client"; const invalid: ModelSourceKind = "not-a-model-family"; void invalid;\n')
    await expect(execute(process.execPath, tsc, { cwd: consumer })).rejects.toHaveProperty('stdout', expect.stringContaining('not-a-model-family'))
  }
  finally {
    process.stdout.write(`Removing owned artifact consumer ${directory} (${(await readdir(directory)).length} entries)\n`)
    await rm(directory, { recursive: true })
    process.stdout.write(`Removing owned SDK consumer ${consumer} (${(await readdir(consumer)).length} entries)\n`)
    await rm(consumer, { recursive: true })
  }
})
