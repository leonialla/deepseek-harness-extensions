import { Context } from '@deepseek-ai/cordis'
import { createLaunchEnvironmentSnapshot } from '@deepseek-ai/dsh-launch-environment'
import { expect, it } from 'vitest'
import ModelRouteFacts, { officialEndpoint } from '../src/index.ts'

it('marks configured and environment endpoints without publishing endpoints or credential fields', async () => {
  const ctx = new Context()
  try {
    ctx.provide('typert', {
      register: () => () => {},
    })
    ctx.provide('llm', {
      listProviders: () => [
        { id: 'deepseek-official', name: 'API' },
        { id: 'deepseek-account', name: 'Account' },
        { id: 'custom-gateway', name: 'Gateway' },
      ],
    })
    let baseURL: string | undefined
    ctx.provide('settings', {
      describe: () => [
        {
          ns: 'llm-deepseek',
          value: { baseURL, apiKey: 'fixture-private-key' },
        },
      ],
    })
    ctx.provide('launchEnvironment', createLaunchEnvironmentSnapshot([
      {
        source: 'process',
        values: { DEEPSEEK_BASE_URL: 'https://gateway.example.invalid/anthropic' },
      },
    ]))
    const fiber = ctx.plugin(ModelRouteFacts, {})
    await fiber
    const owner = ctx.extensionModelRoutes
    expect(owner.facts()).toEqual({ 'deepseek-official': true, 'deepseek-account': false, 'custom-gateway': true })
    baseURL = 'https://api.deepseek.com/anthropic'
    expect(owner.facts()['deepseek-official']).toBe(false)
    expect(JSON.stringify(owner.facts())).not.toContain('fixture-private-key')
    expect(officialEndpoint('https://api.deepseek.com.evil.invalid/anthropic')).toBe(false)
  }
  finally {
    await ctx.fiber.dispose()
  }
})
