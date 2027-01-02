import type { TypertRemoteInfo } from '@deepseek-ai/dsh-typert-protocol'
import { execFile } from 'node:child_process'
import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import process from 'node:process'
import { pathToFileURL } from 'node:url'
import { promisify } from 'node:util'
import { runInNewContext } from 'node:vm'
import { expect, it } from 'vitest'
import { parse } from 'yaml'

const execute = promisify(execFile)
const repository = resolve(import.meta.dirname, '../..')
const pnpmCli = process.env.npm_execpath

it('ships current strict RPC fields and one shared client codec runtime', async () => {
  const spending = await import(pathToFileURL(join(repository, 'packages/spend-limit/lib/metadata/remote-client.js')).href) as { default: TypertRemoteInfo }
  const balance = await import(pathToFileURL(join(repository, 'packages/balance/lib/metadata/remote-client.js')).href) as { default: TypertRemoteInfo }
  const page = spending.default.descriptors.find(entry => entry.method === 'costPage')!
  const cursor = page.parameters[0]!.codec
  if (cursor.mode !== 'strict' || page.result.mode !== 'strict')
    throw new Error('Owned report codecs must stay strict')
  const requested = {
    sessionId: 'session',
    offset: 0,
    billingId: 'main',
    from: 10,
    to: 20,
    afterTime: 11,
    afterSeq: 2,
    aggregateOnly: true,
  }
  expect(cursor.create().parse(requested)).toEqual(requested)
  expect(page.result.create().parse({
    series: [],
    next: requested,
    unavailable: [],
    accountTotal: 7,
  })).toMatchObject({ accountTotal: 7, next: requested })
  const snapshot = {
    preferences: {
      enabledPeriods: [],
      autoResume: false,
      limits: {
        '15m': 5,
        '1h': 15,
        '5h': 50,
        '1d': 100,
        '7d': 500,
        '30d': 2000,
      },
    },
    windows: [],
    pending: 0,
    waiting: 0,
    pausedSessions: [],
    paused: false,
    nextExpiry: null,
    updatedAt: 1,
    historyRevision: 2,
    ledgerRevision: 3,
  }
  const watch = spending.default.descriptors.find(entry => entry.method === 'watch')!
  if (watch.result.mode !== 'strict')
    throw new Error('Stream codec must stay strict')
  expect(watch.result.create().parse({
    revision: 1,
    sessions: [],
    snapshot,
    historyChanged: false,
  })).toMatchObject({
    snapshot: { ledgerRevision: 3 },
    historyChanged: false,
  })
  const get = balance.default.descriptors.find(entry => entry.namespace === 'balance' && entry.method === 'get')!
  if (get.result.mode !== 'strict')
    throw new Error('Balance codec must stay strict')
  expect(get.result.create().parse({
    status: 'signed-out',
    source: 'local',
    account: null,
    samples: [],
    sampleCount: 0,
    historyRevision: 3,
  })).toMatchObject({ historyRevision: 3 })
  expect(balance.default.descriptors.some(entry => entry.namespace === 'balanceHistory' && entry.method === 'query')).toBe(true)
  for (const [name, remote] of [
    ['balance', balance.default],
    ['spend-limit', spending.default],
  ] as const) {
    const host = await import(pathToFileURL(join(repository, 'packages', name, 'lib/metadata/host.js')).href) as { TYPERT: { invocations: TypertRemoteInfo['descriptors'] } }
    expect(host.TYPERT.invocations.map(entry => `${entry.namespace}/${entry.method}`)).toEqual(remote.descriptors.map(entry => `${entry.namespace}/${entry.method}`))
  }
  const range = balance.default.methods['balanceHistory/query']!
  expect(range.input({ strict: true }).create().parse({
    client: { version: '1', locale: 'zh', timezoneOffsetSeconds: 0 },
    from: 1,
    to: 2,
  })).toMatchObject({ from: 1, to: 2 })
  expect(range.result.create().parse({
    samples: [],
    sampleCount: 0,
    historyRevision: 3,
    audit: {
      start: 1,
      end: 2,
      debits: 0,
      unit: 10000,
    },
  })).toMatchObject({
    audit: { debits: 0 },
  })
  const factories: { factory: () => { z: { object: (shape: object) => { strict: () => { parse: (value: unknown) => unknown } } }, createTypertRemoteInfo: unknown } }[] = []
  runInNewContext(await readFile(join(repository, 'packages/client-rpc/lib/client.js'), 'utf8'), {
    window: {
      __ModuleLoader__: {
        load: (entry: typeof factories[number]): void => { factories.push(entry) },
      },
    },
  })
  const shared = factories[0]!.factory()
  expect(typeof shared.createTypertRemoteInfo).toBe('function')
  expect(() => shared.z.object({}).strict().parse({ unexpected: true })).toThrow()
  for (const name of ['client-ui-finance', 'client-ui-model-selection', 'interactions']) {
    const map = JSON.parse(await readFile(join(repository, 'packages', name, 'lib/client.js.map'), 'utf8')) as { sources: string[] }
    expect(map.sources.some(source => /(?:^|\/)zod\//u.test(source))).toBe(false)
    expect(await readFile(join(repository, 'packages', name, 'lib/client.js'), 'utf8')).toContain('@dsh-extensions/client-rpc/client')
  }
})

async function pnpm(args: string[], cwd: string): Promise<void> {
  if (pnpmCli === undefined)
    throw new Error('Run artifact tests through pnpm.')
  const script = /\.[cm]?js$/u.test(pnpmCli)
  await execute(script ? process.execPath : pnpmCli, script
    ? [pnpmCli, ...args]
    : args, { cwd, timeout: 90_000, maxBuffer: 2 * 1024 * 1024 })
}

it('delivers real core and shared model UI packages to an isolated ESM and TypeScript consumer', async () => {
  const temporaryRoot = join(repository, '.tmp')
  await mkdir(temporaryRoot, { recursive: true })
  const directory = await mkdtemp(join(temporaryRoot, 'product-delivery-'))
  if (!directory.startsWith(`${temporaryRoot}/`) && !directory.startsWith(`${temporaryRoot}\\`))
    throw new Error('Artifact consumer was not created under the owned temporary root')
  const consumer = await mkdtemp(join(tmpdir(), 'dsh-product-consumer-'))
  try {
    const peers = new Set(['@types/node', '@types/react', '@types/react-dom'])
    const dependencies: Record<string, string> = {}
    for (const name of ['core', 'client-ui-model-source']) {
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
    const result = await execute(process.execPath, ['--input-type=module', '--eval', 'import { atIndex, rankByName } from "@dsh-extensions/core"; console.log(JSON.stringify({value:atIndex([42],0),names:rankByName([{name:"reverse"},{name:"writing"}],"rev").map(x=>x.name)}))'], { cwd: consumer })
    expect(JSON.parse(result.stdout) as { value: number, names: string[] }).toEqual({
      value: 42,
      names: ['reverse'],
    })

    for (const name of ['core', 'client-ui-model-source']) {
      const installed = join(consumer, 'node_modules/@dsh-extensions', name)
      expect((await readFile(join(installed, 'LICENSE'), 'utf8')).length).toBeGreaterThan(100)
      expect((await readFile(join(installed, 'NOTICE'), 'utf8')).trim()).not.toBe('')
      expect((await readFile(join(installed, 'lib/index.d.ts'), 'utf8')).trim()).not.toBe('')
      const manifest = JSON.parse(await readFile(join(installed, 'package.json'), 'utf8')) as { devDependencies: Record<string, string> }
      expect(Object.values(manifest.devDependencies).some(value => /^(?:workspace|catalog):/u.test(value))).toBe(false)
    }
    for (const name of ['client-ui-model-source']) {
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
