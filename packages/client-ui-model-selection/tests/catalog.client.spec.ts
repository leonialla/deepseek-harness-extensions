import type { ModelCatalog } from '../src/types.ts'
/** Catalog startup failures settle visibly and can be retried after scoped RPC access is restored. */
import { Context } from '@deepseek-ai/cordis'
import { expect, it } from 'vitest'
import { ModelCatalogDirectory } from '../src/client/catalog.ts'

it('settles a synchronous namespace failure and retries route facts without losing the native catalog', async () => {
  const ctx = new Context()
  const native: ModelCatalog = {
    default: { provider: 'deepseek-official', model: 'm' },
    routableProviders: ['deepseek-official'],
    groups: [
      {
        id: 'deepseek-official',
        name: 'API',
        models: [
          { id: 'm', name: 'Model' },
        ],
      },
    ],
    failures: [],
  }
  let unavailable = true
  ctx.provide('remote', {
    models: {
      catalog: async () => ({ ok: true, value: native }),
    },
    get extensionModelRoutes(): { facts: () => Promise<{ ok: true, value: Record<string, boolean> }> } {
      if (unavailable)
        throw new Error('Namespace unavailable during startup')
      return {
        facts: async () => ({
          ok: true,
          value: { 'deepseek-official': true },
        }),
      }
    },
  })
  const directory = new ModelCatalogDirectory(ctx)
  try {
    const failed = await directory.read()
    expect(failed.status).toBe('error')
    expect(failed.error).toContain('Namespace unavailable')
    unavailable = false
    const loaded = await directory.load()
    expect(loaded.groups[0]?.customEndpoint).toBe(true)
    expect(loaded.groups[0]?.models).toEqual(native.groups[0]?.models)
    expect((await directory.read()).status).toBe('ready')
  }
  finally {
    await ctx.fiber.dispose()
  }
})
