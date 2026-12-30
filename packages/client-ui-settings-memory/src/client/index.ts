import type { Context as ClientContext } from '@deepseek-ai/cordis'
// Type-only: pulls the ctx.remote merge and the memory namespace face.
import type {} from '@deepseek-ai/dsh-api-remotes/client'
/**
 * Cross-conversation memory management, browser half: one General-settings
 * row that opens the manager for stored records. The row stays inside the
 * existing five settings sections; it never adds a sixth navigation group.
 */

// Type-only: pulls the locale plugin's Context merge (ctx.locale).
import type {} from '@deepseek-ai/dsh-client-locale/client'
import type {} from '@deepseek-ai/dsh-client-ui-layout/client'
import type {} from '@deepseek-ai/dsh-client-ui-renderer/client'
// Type-only: the settings slot types (this package registers a General row).
import type {} from '@deepseek-ai/dsh-client-ui-settings/client'
import type { MemorySettingsLocaleKey } from './locales.ts'
import type { MemoryDraftSeed } from './memory-controller.ts'
import remote from '@dsh-extensions/api-memory-controller/remote'
import { withRemoteNamespaces } from '@dsh-extensions/core'
import { de, en, es, fr, ja, pt, ru, zh } from './locales.ts'
import { createMemoryController } from './memory-controller.ts'
import { MemoryManager, MemoryRow, MemoryToast } from './MemoryRow.tsx'

export type { MemorySettingsLocaleKey } from './locales.ts'
export type { MemoryDraft, MemoryDraftSeed, MemoryErrorKey, MemoryRowFace, MemoryRowState } from './memory-controller.ts'
export type { MemoryRowProps } from './MemoryRow.tsx'

declare module '@deepseek-ai/dsh-client-ui-slots/client' {
  interface LocaleNamespaceMap {
    /** Memory management row copy. */
    'settings.memory': MemorySettingsLocaleKey
  }
}

declare module '@deepseek-ai/cordis' {
  interface Events {
    /**
     * Open the memory manager from a mode's settings.
     * @param mode - Mode to filter, or undefined for all records.
     * @param workspace - Preferred workspace key for new records.
     * @param seed - Optional draft text to review before saving.
     * @mode emit
     */
    'memory/open-manager': (mode?: string, workspace?: string, seed?: MemoryDraftSeed) => void
  }
}

/** Dictionary namespace owned by this plugin. */
export const NS = 'settings.memory'

/** Required services (cordis fiber inject). */
export const inject = ['slots', 'locale', 'remote']

/**
 * Register the memory row into the General settings section.
 * @param ctx - the browser plugin context.
 */
export async function apply(ctx: ClientContext): Promise<void> {
  const unmount = await ctx.remote.$mount(remote)
  ctx.effect(() => unmount)
  ctx.effect(() => ctx.locale.register(NS, { en, zh, ja, es, fr, de, ru, pt }), 'ui-settings-memory: dictionaries')
  withRemoteNamespaces(ctx, ['memory'], scope => registerUi(scope))
}

function registerUi(ctx: ClientContext): void {
  const controller = createMemoryController(ctx)
  ctx.on('memory/open-manager', (mode, workspace, seed) => {
    void controller.showManager(mode, workspace, seed)
  })
  ctx.slots.inject('shell.overlay', () => ctx.slots.register({
    name: 'shell.overlay',
    id: 'memory-manager',
    locale: NS,
    inject: () => controller,
  }, MemoryManager))
  ctx.slots.inject('shell.overlay', () => ctx.slots.register({
    name: 'shell.overlay',
    id: 'memory-toast',
    locale: NS,
    inject: () => controller,
  }, MemoryToast))
  ctx.effect(() => ctx.slots.inject('settings.general.item', () => ctx.slots.register({
    name: 'settings.general.item',
    id: 'memory',
    order: 8,
    locale: NS,
    inject: () => controller,
  }, MemoryRow)), 'ui-settings-memory: row')
}
