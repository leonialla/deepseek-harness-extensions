import type { PresetDefinition } from '@deepseek-ai/dsh-agent-preset-registry'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import { expect, it } from 'vitest'
import { parse } from 'yaml'
import { extendPreset } from '../src/index.ts'

it.each([
  'standard',
  'ptc',
  'cordis',
  'chat',
  'minimal',
  'security',
  'reverse',
  'writing',
])('composes %s without an unconditional original subagent identity provider', (mode) => {
  const require = createRequire(import.meta.url)
  const host = createRequire(require.resolve('@deepseek-ai/dsh/package.json'))
  const file = ['security', 'reverse', 'writing'].includes(mode)
    ? new URL(`../../modes/presets/${mode}.patch.yml`, import.meta.url)
    : join(dirname(host.resolve('@deepseek-ai/dsh-web-app/package.json')), `presets/${mode}.patch.yml`)
  const patch = parse(readFileSync(file, 'utf8'), {
    customTags: [
      {
        tag: 'tag:yaml.org,2002:js',
        resolve: (value: string) => value,
      },
    ],
  }) as { insert: { config: PresetDefinition }[] }[]
  const original = patch[0]!.insert[0]!.config
  const result = extendPreset(original)
  const names = result.plugins.map(row => row.name)
  expect(names).not.toContain('@deepseek-ai/dsh-tool-subagent-control')
  expect(names.filter(name => name === '@dsh-extensions/tool-subagent/control')).toHaveLength(['writing', 'chat', 'minimal'].includes(mode)
    ? 0
    : 1)
  expect(result.plugins.find(row => row.id === 'persona')).toEqual(original.plugins.find(row => row.id === 'persona'))
})

it.each([false, true])('preserves a nested memory consumer and its disabled=%s choice without adding another', (disabled) => {
  const original: PresetDefinition = {
    id: 'standard',
    plugins: [
      {
        id: 'outer',
        name: 'cordis:group',
        group: true,
        config: [
          {
            id: 'inner',
            name: 'cordis:group',
            group: true,
            config: [
              {
                id: 'memory',
                name: '@dsh-extensions/memory/agent',
                disabled,
                config: { tools: false },
              },
            ],
          },
        ],
      },
    ],
  }
  expect(extendPreset(original)).toEqual(original)
})

it('preserves the installed original Standard persona and all original plugin configuration', () => {
  const require = createRequire(import.meta.url)
  const hostRequire = createRequire(require.resolve('@deepseek-ai/dsh/package.json'))
  const path = join(dirname(hostRequire.resolve('@deepseek-ai/dsh-web-app/package.json')), 'presets/standard.patch.yml')
  const patch: unknown = parse(readFileSync(path, 'utf8'), {
    customTags: [
      {
        tag: 'tag:yaml.org,2002:js',
        resolve: (value: string) => value,
      },
    ],
  })
  const original = (patch as { insert: { config: PresetDefinition }[] }[])[0]!.insert[0]!.config
  const result = extendPreset(original)
  expect(result.plugins.find(row => row.id === 'persona')).toEqual(original.plugins.find(row => row.id === 'persona'))
  expect(result.plugins.filter(row => row.name === '@deepseek-ai/dsh-persona')).toHaveLength(1)
  expect(result.plugins.slice(0, original.plugins.length).map(row => ({ ...row, name: undefined })))
    .toEqual(original.plugins.map(row => ({ ...row, name: undefined })))
  expect(result.plugins.slice(original.plugins.length).map(row => row.name)).toEqual([
    '@dsh-extensions/memory/agent',
  ])
})

it('preserves configuration and expressions while substituting scoped network tools', () => {
  const config = {
    id: 'standard',
    plugins: [
      {
        id: 'bash',
        name: '@deepseek-ai/dsh-tool-bash',
        config: { background: false },
        disabled: false,
      },
      {
        id: 'group',
        name: 'cordis:group',
        group: true,
        config: [
          { id: 'pty', name: '@deepseek-ai/dsh-terminal-bash' },
        ],
      },
    ],
  }
  const result = extendPreset(config)
  expect(result.plugins[0]).toMatchObject({
    id: 'bash',
    name: '@dsh-extensions/tool-bash',
    config: { background: false },
    disabled: false,
  })
  expect(result.plugins[1]?.config).toEqual([
    { id: 'pty', name: '@dsh-extensions/terminal-bash' },
  ])
  expect(result.plugins[2]).toMatchObject({
    name: '@dsh-extensions/memory/agent',
    config: { mode: 'standard' },
  })
  expect(extendPreset(result).plugins).toHaveLength(3)
  expect(config.plugins[0]?.name).toBe('@deepseek-ai/dsh-tool-bash')
})
