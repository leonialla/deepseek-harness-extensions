import type { Buffer } from 'node:buffer'
import type { ChildProcess } from 'node:child_process'
import { execFile, spawn } from 'node:child_process'
import { existsSync } from 'node:fs'
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'
import { build } from 'tsdown'
import { expect, it } from 'vitest'
import { z } from 'zod'
import { en as managedWorkspaceEnglish } from '../../packages/client-ui-managed-workspace/src/locales.ts'

function installedCli(): string {
  const executable = process.env.DSH_EXTENSION_DSH_CLI
  if (executable === undefined || !existsSync(executable))
    throw new Error('Set DSH_EXTENSION_DSH_CLI to the installed original DSH executable before running test:profile')
  return executable
}
const cli = installedCli()
const releaseArchive = process.env.DSH_EXTENSION_RELEASE_ARCHIVE
const repository = fileURLToPath(new URL('../../', import.meta.url))
const execute = promisify(execFile)
// pnpm's test launcher exposes workspace aliases through NODE_PATH; a release must resolve from its own profile.
const isolatedEnvironment = { ...process.env }
delete isolatedEnvironment.NODE_PATH
/** @param url - One-time local launch URL. @returns Authenticated HTML after the original server's cookie redirect. */
async function page(url: string): Promise<string> {
  const login = await fetch(url, { redirect: 'manual' })
  const location = login.headers.get('location')
  const response = location === null
    ? login
    : await fetch(new URL(location, url), {
        headers: {
          cookie: login.headers.getSetCookie().map(value => value.split(';')[0]).join('; '),
        },
      })
  expect(response.status).toBe(200)
  return response.text()
}
/** Start the installed original application with an isolated profile and retain its process until cleanup. */
async function server(dshHome: string, acceptance?: string): Promise<{ url: string, close: () => Promise<void> }> {
  const child: ChildProcess = spawn(cli, [
    '--profile',
    'web',
    '--no-open',
    '--port',
    '0',
  ], {
    cwd: dshHome,
    env: {
      ...isolatedEnvironment,
      DSH_HOME: dshHome,
      DEEPSEEK_API_KEY: '',
      ...acceptance === undefined
        ? {}
        : { DSH_EXTENSION_ACCEPTANCE_INFO: acceptance },
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  })
  const ended = new Promise<void>((resolve, reject) => {
    child.once('error', reject)
    child.once('exit', () => {
      resolve()
    })
  })
  let diagnostic = ''
  const ready = new Promise<string>((resolve, reject) => {
    const collect = (chunk: Buffer): void => {
      diagnostic += chunk.toString()
      if (diagnostic.length > 1024 * 1024) {
        reject(new Error('Original dsh produced excessive startup diagnostics'))
        return
      }
      const url = /dsh web: (http:\/\/127\.0\.0\.1:\d+\/\?token=\S+)/u.exec(diagnostic)?.[1]
      if (url !== undefined)
        resolve(url)
    }
    child.stdout?.on('data', collect)
    child.stderr?.on('data', collect)
    child.once('error', reject)
    child.once('exit', () => {
      reject(new Error(diagnostic.replace(/token=\S+/gu, 'token=<redacted>')))
    })
  })
  let timer: ReturnType<typeof setTimeout> | undefined
  try {
    const url = await Promise.race([
      ready,
      new Promise<never>((_resolve, reject) => {
        timer = setTimeout(() => {
          reject(new Error('Original dsh did not start within 30 seconds'))
        }, 30000)
      }),
    ])
    expect(diagnostic.replace(/token=\S+/gu, 'token=<redacted>')).not.toMatch(/skipping profile bundle|entry did not activate|failed:|name mismatch|patch.*not found/u)
    return {
      url,
      close: async () => {
        child.kill('SIGTERM')
        await ended
      },
    }
  }
  catch (error) {
    child.kill('SIGTERM')
    await ended
    throw error
  }
  finally {
    clearTimeout(timer)
  }
}
it('loads the full extension bundle in original dsh and restores the profile after uninstall', async () => {
  const dshHome = await mkdtemp(join(tmpdir(), 'dsh-original-extension-'))
  const directory = join(dshHome, 'profiles/web')
  let active: Awaited<ReturnType<typeof server>> | undefined
  const plugin = async (args: string[]): Promise<void> => {
    const result = await execute(cli, [
      'plugin',
      '--profile',
      'web',
      ...args,
      ...(releaseArchive !== undefined && args[0] === 'add'
        ? ['--ignore-scripts']
        : []),
    ], {
      cwd: dshHome,
      env: { ...isolatedEnvironment, DSH_HOME: dshHome },
      timeout: releaseArchive === undefined
        ? 45000
        : 120000,
      maxBuffer: 2 * 1024 * 1024,
    })
    expect(result.stderr).not.toContain('compatibility rejected')
  }
  try {
    if (releaseArchive === undefined)
      await plugin(['add', `link:${repository}`])
    await plugin(['add', releaseArchive ?? `link:${resolve(repository, 'packages/bundle-all')}`])
    const fixture = join(dshHome, 'acceptance-plugin')
    await mkdir(fixture)
    await build({
      config: false,
      entry: [
        join(repository, 'tests/fixtures/original-runtime.ts'),
      ],
      outDir: fixture,
      format: 'esm',
      platform: 'node',
      dts: false,
      deps: {
        neverBundle: [/^@deepseek-ai\//u, /^@dsh-extensions\//u],
      },
    })
    await writeFile(join(fixture, 'package.json'), JSON.stringify({
      name: '@dsh-extensions/acceptance-fixture',
      version: '0.1.0',
      type: 'module',
      exports: './original-runtime.mjs',
      peerDependencies: {
        '@deepseek-ai/dsh-agent': '0.3.0-rc.4 || 0.4.0-rc.1 || 0.4.0-rc.2',
        '@deepseek-ai/dsh-subagent': '0.4.0-rc.2',
        '@deepseek-ai/dsh-agent-team': '0.4.0-rc.2',
        '@deepseek-ai/dsh-system-prompt': '0.4.0-rc.2',
        '@deepseek-ai/dsh-session': '0.3.0-rc.4 || 0.4.0-rc.1 || 0.4.0-rc.2',
        '@deepseek-ai/dsh-llm': '0.3.0-rc.4 || 0.4.0-rc.1 || 0.4.0-rc.2',
        '@deepseek-ai/dsh-sandbox-policy': '0.4.0-rc.2',
        '@deepseek-ai/dsh-user-approval': '0.4.0-rc.2',
        '@deepseek-ai/dsh-typert-protocol': '0.4.0-rc.2',
      },
      dsh: {
        bundle: { patch: './fixture.patch.yml' },
      },
    }))
    await writeFile(join(fixture, 'fixture.patch.yml'), '- id: session-title-llm\n  disabled: true\n- insert:\n    - id: acceptance-fixture\n      name: "@dsh-extensions/acceptance-fixture"\n')
    await plugin(['add', `link:${fixture}`])
    const installed = JSON.parse(await readFile(join(directory, 'package.json'), 'utf8')) as { dsh: { profile: { bundles: string[] } } }
    expect(installed.dsh.profile.bundles).toContain('@dsh-extensions/bundle-all')
    const info = join(dshHome, 'acceptance-endpoint.txt')
    active = await server(dshHome, info)
    const acceptance = await fetch(await readFile(info, 'utf8'))
    expect(acceptance.status, await acceptance.clone().text()).toBe(200)
    const report: unknown = await acceptance.json()
    expect(report).toMatchObject({
      modes: [
        'standard',
        'security',
        'reverse',
        'writing',
        'ptc',
        'cordis',
        'chat',
        'minimal',
      ],
      promptConditions: Object.fromEntries([
        'standard',
        'security',
        'reverse',
        'writing',
        'ptc',
        'cordis',
        'chat',
        'minimal',
      ].map(mode => [
        mode,
        {
          off: true,
          on: true,
          plan: true,
          toolsScoped: true,
          knowledgeScoped: true,
          offAgain: true,
        },
      ])),
      collaborationRestore: { enabledIdentity: true, disabledAfterRestore: true },
      collaborationTools: { discovery: true, tasks: true },
      sideReset: true,
      oldSidePreserved: true,
      quickPermission: 'read-only',
      quickClosed: true,
      restored: true,
      durableReadback: true,
      rtk: {
        originalRecovered: true,
        bypassed: true,
        failurePreserved: true,
        nativeSearch: true,
      },
      changedMode: 'reverse',
      prediction: '',
      followup: 'Please continue.',
      predictionRecords: 2,
      managedWorkspace: {
        reused: true,
        preserved: true,
        title: managedWorkspaceEnglish.defaultWorkspace,
        member: true,
        preset: 'standard',
        directory: true,
        isolated: true,
        sameAccount: true,
        terminalDirectories: true,
        nativeRoots: true,
        durableDirectory: true,
        restoredDirectory: true,
        legacyDirectoryPreserved: true,
        sideDirectoryInherited: true,
        forkIsolated: true,
      },
    })
    expect(report).toHaveProperty('standardModules', expect.arrayContaining(['@dsh-extensions/tool-bash', '@dsh-extensions/tool-web', '@dsh-extensions/memory/agent']))
    const html = await page(active.url)
    expect(html).toContain('@dsh-extensions/client-ui-agent-preset')
    expect(html).toContain('@dsh-extensions/client-ui-settings-memory')
    expect(html).toContain('@dsh-extensions/client-ui-finance')
    expect(html).toContain('@dsh-extensions/client-rpc')
    expect(html).toContain('@dsh-extensions/client-ui-terminal')
    expect(html).not.toContain('id: \"@deepseek-ai/dsh-client-ui-sidebar-terminal\"')
    const graphJson = /globalThis\["__DSH_BOOT__"\]\s*=\s*(\{[^<]*\})<\/script>/u.exec(html)?.[1]
    expect(graphJson).toBeDefined()
    const graph = z.object({
      entries: z.array(z.object({
        id: z.string(),
        external: z.array(z.string()).optional(),
      })),
    }).parse(JSON.parse(graphJson!))
    const order = graph.entries.map(entry => entry.id)
    for (const name of [
      'client-ui-model-source',
      'client-ui-finance-core',
      'client-ui-balance',
      'client-ui-spend-limit',
      'client-ui-costs',
    ])
      expect(order).toContain(`@dsh-extensions/${name}`)
    for (const [position, entry] of graph.entries.entries()) {
      for (const specifier of entry.external ?? []) {
        if (!specifier.startsWith('@dsh-extensions/'))
          continue
        const dependency = specifier.replace(/\/client$/u, '')
        expect(order.indexOf(dependency), `${entry.id} requires ${specifier}`).toBeGreaterThanOrEqual(0)
        expect(order.indexOf(dependency), `${specifier} must arrive before ${entry.id}`).toBeLessThan(position)
      }
    }

    await active.close()
    active = undefined
    await plugin(['remove', '@dsh-extensions/acceptance-fixture'])
    await plugin(['remove', '@dsh-extensions/bundle-all'])
    if (releaseArchive === undefined)
      await plugin(['remove', 'deepseek-harness-extensions'])
    const removed = JSON.parse(await readFile(join(directory, 'package.json'), 'utf8')) as { dsh: { profile: { bundles: string[] } } }
    expect(removed.dsh.profile.bundles).toEqual(['@deepseek-ai/dsh-base', '@deepseek-ai/dsh-web-app'])
    active = await server(dshHome)
    expect(await page(active.url)).not.toContain('@dsh-extensions/client-ui-agent-preset')
    await active.close()
    active = undefined
    await plugin(['add', releaseArchive ?? `link:${resolve(repository, 'packages/bundle-all')}`])
    if (releaseArchive === undefined)
      await plugin(['add', `link:${repository}`])
    const reinstalled = JSON.parse(await readFile(join(directory, 'package.json'), 'utf8')) as { dsh: { profile: { bundles: string[] } } }
    expect(reinstalled.dsh.profile.bundles.filter(name => name === '@dsh-extensions/bundle-all')).toHaveLength(1)
  }
  finally {
    await active?.close()
    await rm(dshHome, { recursive: true, force: true })
  }
})
