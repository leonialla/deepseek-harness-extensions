/** Load an independent provider from the retained configuration of a disabled original entry. */
import type { Context, Plugin } from '@deepseek-ai/cordis'
import { interpolate } from '@deepseek-ai/cordis-plugin-loader'
import z from '@deepseek-ai/schemastery'

export const inject = ['loader']
export const Config = z.object({
  sourceId: z.string().required(),
  sourceName: z.string().required(),
  provider: z.string().required(),
  preserveExpressions: z.boolean().default(false),
})

/** Retained source entry and the independently owned replacement. */
interface Configuration {
  sourceId: string
  sourceName: string
  provider: string
  preserveExpressions: boolean
}

/** @param ctx - Loader scope owning the independent provider. @param config - Source and replacement references. @returns Initial provider activation. */
export async function apply(ctx: Context, config: Configuration): Promise<void> {
  const tree = ctx.fiber.entry?.parent.tree ?? ctx.loader
  const moduleNamespace: unknown = await tree.import(config.provider)
  // Loader normalizes default exports; the registry validates the dynamically imported plugin before activation.
  const provider = ctx.loader.unwrapExports(moduleNamespace) as Plugin<unknown>
  let active: ReturnType<Context['plugin']> | undefined
  let signature: string | undefined
  let closing = false
  async function refresh(): Promise<void> {
    if (closing)
      return
    const source = tree.resolve(config.sourceId)
    if (source.options.name !== config.sourceName)
      throw new Error(`Configuration source ${config.sourceId} no longer names ${config.sourceName}`)
    const value: unknown = config.preserveExpressions
      ? source.options.config
      : interpolate(ctx, source.options.config)
    const next = JSON.stringify(value)
    if (signature === next && active !== undefined)
      return
    await active?.dispose()
    active = ctx.plugin(provider, value)
    await active
    signature = next
  }
  await refresh()
  let pending = Promise.resolve()
  ctx.on('loader/config-update', () => {
    pending = pending.then(refresh, refresh)
    void pending.catch((error: unknown) => {
      ctx.logger.error(`Independent provider ${config.provider} could not apply its source configuration`, error)
    })
  })
  ctx.effect(() => async () => {
    closing = true
    await pending
    await active?.dispose()
  })
}
