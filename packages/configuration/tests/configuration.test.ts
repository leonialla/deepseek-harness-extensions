import type { EntryChange, EntryOptions } from '@deepseek-ai/cordis-plugin-loader'
import { Context } from '@deepseek-ai/cordis'
import Loader from '@deepseek-ai/cordis-plugin-loader'
import z from '@deepseek-ai/schemastery'
import { expect, it } from 'vitest'
import * as Configuration from '../src/index.ts'

class MemoryLoader extends Loader {
  override commit(_change: EntryChange): void {
    this.ctx.emit('loader/config-update')
  }
}

it('retains original configuration, activates a default-export provider and reloads it after an edit', async () => {
  const ctx = new Context()
  const active: number[] = []
  const stopped: number[] = []
  const edited = Promise.withResolvers<void>()
  class Target {
    static Config = z.object({
      value: z.number().required(),
    })

    constructor(scope: Context, config: { value: number }) {
      scope.effect(() => {
        active.push(config.value)
        if (config.value === 73)
          edited.resolve()
        return () => {
          stopped.push(config.value)
        }
      })
    }
  }
  try {
    await ctx.plugin(MemoryLoader)
    ctx.loader.builtins.original = {
      apply: () => {
        throw new Error('Disabled original must not activate')
      },
    }
    ctx.loader.builtins.replacement = { default: Target }
    const original: EntryOptions = {
      id: 'source',
      name: 'cordis:original',
      config: { value: 42 },
      disabled: true,
    }
    await ctx.loader.create(original)
    const extension = ctx.plugin(Configuration, {
      sourceId: 'source',
      sourceName: 'cordis:original',
      provider: 'cordis:replacement',
    })
    await extension
    expect(active).toEqual([42])
    expect(ctx.loader.resolve('source').options).toMatchObject({
      name: 'cordis:original',
      config: { value: 42 },
      disabled: true,
    })
    await ctx.loader.update('source', {
      config: { value: 73 },
    })
    await edited.promise
    expect(active).toEqual([42, 73])
    expect(stopped).toEqual([42])
    await extension.dispose()
    expect(stopped).toEqual([42, 73])
    expect(ctx.loader.resolve('source').options.name).toBe('cordis:original')
  }
  finally {
    await ctx.fiber.dispose()
  }
})

it('rejects a source whose plugin identity changed before activating the replacement', async () => {
  const ctx = new Context()
  try {
    await ctx.plugin(MemoryLoader)
    ctx.loader.builtins.replacement = {
      apply: () => {
        throw new Error('Replacement must not activate for a mismatched source')
      },
    }
    const original: EntryOptions = {
      id: 'source',
      name: 'cordis:changed',
      config: {},
      disabled: true,
    }
    await ctx.loader.create(original)
    await expect(ctx.plugin(Configuration, {
      sourceId: 'source',
      sourceName: 'cordis:original',
      provider: 'cordis:replacement',
    })).rejects.toThrow('Configuration source source no longer names cordis:original')
  }
  finally {
    await ctx.fiber.dispose()
  }
})
