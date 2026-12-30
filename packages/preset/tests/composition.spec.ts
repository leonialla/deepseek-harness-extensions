import { expect, it } from 'vitest'
import { extendPreset } from '../src/index.ts'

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
