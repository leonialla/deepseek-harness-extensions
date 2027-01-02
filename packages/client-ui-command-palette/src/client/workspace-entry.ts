import type { Entry } from '@deepseek-ai/cordis-plugin-loader'
import type { PaletteKey } from '../types.ts'
import { Context } from '@deepseek-ai/cordis'
import { tearDownEntryFiber } from '@deepseek-ai/dsh-client-modules/client'
import { paletteWorkspaceContext } from './workspace-adapter.ts'

const WORKSPACE = '@deepseek-ai/dsh-client-ui-workspace'

/** Adapt the original entry through Loader's public context lifecycle, including late activation and unload. */
export async function adaptWorkspaceEntry(ctx: Context, open: () => void, t: (key: PaletteKey) => string): Promise<void> {
  const pageSignal = ctx[Context.root].fiber.signal
  const originals = new Map<Entry, Context>()
  const off = ctx.on('loader/patch-context', async (entry, next) => {
    await next()
    if (entry.options.name !== WORKSPACE)
      return
    const original = originals.get(entry) ?? entry.ctx
    originals.set(entry, original)
    entry.ctx = paletteWorkspaceContext(original, open, t)
  })
  const entry = [
    ...ctx.loader.entries(),
  ].find(entry => entry.options.name === WORKSPACE && !entry.disabled)
  if (entry === undefined)
    throw new Error('Command palette requires an enabled original workspace UI entry')
  ctx.effect(() => async () => {
    off()
    const original = originals.get(entry)
    if (original === undefined)
      return
    await tearDownEntryFiber(entry)
    entry.ctx = original
    // Whole-page disposal owns all entries; only an individual extension unload restores the native entry.
    if (!pageSignal.aborted && !entry.disabled) {
      await entry.refresh()
      await entry.fiber?.await()
    }
  })
  await entry.refresh()
  await entry.fiber?.await()
  if (!originals.has(entry)) {
    // The native plugin may have activated before this extension's module arrived.
    await tearDownEntryFiber(entry)
    await entry.refresh()
    await entry.fiber?.await()
  }
}
