/** Catppuccin artwork for file navigation, tab titles and delivery cards. */
import type { Context } from '@deepseek-ai/cordis'
import type {} from '@deepseek-ai/dsh-api-gateway/client'
import type {} from '@deepseek-ai/dsh-api-workspace-files/remote'
import type { SyncedConfig } from '@deepseek-ai/dsh-client-config/types'
import type {} from '@deepseek-ai/dsh-client-locale/client'
import type {} from '@deepseek-ai/dsh-client-ui-slots/client'
import type { FileNavigationConfig, FullViewControls, FullViewOptions } from '../types.ts'
import type { NavigationActions } from './navigation-types.ts'
import { sessionFileAddress } from '@deepseek-ai/dsh-util-workspace-path'
import { FULL_VIEW_DEFAULTS } from '../types.ts'
import { FileBreadcrumbs } from './FileBreadcrumbs.tsx'
import { FilesTabTitle } from './FilesTabTitle.tsx'
import { FileTabTitle } from './FileTabTitle.tsx'
import fullView from './full-view.css?inline'
import { FullViewCoordinator } from './FullViewCoordinator.tsx'
import icons from './icons.generated.css?inline'
import layout from './layout.css?inline'
import { de, en, es, fr, ja, pt, ru, zh } from './navigation-locales.ts'

/** The original sidebar declares and renders the keyed title slot. */
export const inject = [
  'slots',
  'locale',
  'sidebarRight',
  'remote',
  'remote:workspaceFiles',
]

/** @param ctx - Owning plugin context. Registers removable, file-surface-scoped styles. */
export function apply(ctx: Context, config: SyncedConfig<FileNavigationConfig>): void {
  const options = (): FullViewOptions => ({
    autoFullViewWidth: config.autoFullViewWidth.get() ?? FULL_VIEW_DEFAULTS.autoFullViewWidth,
    autoFullViewRatio: config.autoFullViewRatio.get() ?? FULL_VIEW_DEFAULTS.autoFullViewRatio,
    autoFullViewDelayMs: config.autoFullViewDelayMs.get() ?? FULL_VIEW_DEFAULTS.autoFullViewDelayMs,
    autoFullViewHysteresis: config.autoFullViewHysteresis.get() ?? FULL_VIEW_DEFAULTS.autoFullViewHysteresis,
    fullViewTransitionMs: config.fullViewTransitionMs.get() ?? FULL_VIEW_DEFAULTS.fullViewTransitionMs,
  })
  const target = (): string | undefined => {
    const sessionId = ctx.sidebarRight.mounted.getSnapshot()
    const tab = ctx.sidebarRight.active()
    return sessionId !== undefined && tab?.kind === 'text'
      ? `${sessionId}:${tab.id}`
      : undefined
  }
  const controls: FullViewControls = {
    read: () => ({
      target: target(),
      options: options(),
    }),
    enter: (expected) => {
      if (target() === expected && !ctx.sidebarRight.isFullscreen())
        ctx.sidebarRight.enterFullscreen()
    },
    tabs: {
      read: () => ({
        sessionId: ctx.sidebarRight.mounted.getSnapshot(),
        hasWorkspace: ctx.sidebarRight.active() !== undefined,
        fullscreen: ctx.sidebarRight.isFullscreen(),
        expanded: ctx.sidebarRight.isExpanded(),
      }),
      conversation: () => {
        ctx.sidebarRight.exitFullscreen()
        if (ctx.sidebarRight.isExpanded())
          ctx.sidebarRight.toggleExpanded()
      },
      workspace: () => { ctx.sidebarRight.enterFullscreen() },
      exit: () => {
        if (!ctx.sidebarRight.isExpanded())
          ctx.sidebarRight.toggleExpanded()
        ctx.sidebarRight.exitFullscreen()
      },
    },
  }
  ctx.effect(() => ctx.slots.inject('shell.overlay', () => ctx.slots.register({
    name: 'shell.overlay',
    id: 'file-full-view',
    locale: 'extensions.fileNavigation',
    inject: () => ({ controls }),
  }, FullViewCoordinator)))
  ctx.effect(() => ctx.locale.register('extensions.fileNavigation', { en, zh, ja, es, fr, de, ru, pt }))
  ctx.effect(() => ctx.slots.inject('sidebar.right.tab.document.actions', () => ctx.slots.register({
    name: 'sidebar.right.tab.document.actions',
    id: 'file-breadcrumbs',
    order: -100,
    locale: 'extensions.fileNavigation',
    inject: (): NavigationActions => {
      return {
        list: async (sessionId, location, signal) => {
          const result = await ctx.remote.workspaceFiles.list(sessionId, location, signal)
          if (!result.ok)
            throw new Error(result.error.message)
          return result.value
        },
        open: (sessionId, path, sourcePath, hostId) => {
          const source = sessionFileAddress(sessionId, sourcePath, hostId)
          const target = ctx.sidebarRight.openTabs.getSnapshot().find(tab => tab.sessionId === sessionId && tab.contentId === source)
          ctx.sidebarRight.openResourceIn(sessionId, sessionFileAddress(sessionId, path, hostId), target === undefined
            ? {}
            : { replaceTab: target.tabId })
        },

      }
    },
  }, FileBreadcrumbs)))
  ctx.effect(() => ctx.slots.inject('sidebar.right.pane.tab.title', () => ctx.slots.register({
    name: 'sidebar.right.pane.tab.title',
    key: '@deepseek-ai/dsh-client-ui-sidebar-files',
    priority: -100,
  }, FilesTabTitle)), 'file-icons: files tab title')
  ctx.effect(() => ctx.slots.inject('sidebar.right.pane.tab.title', () => ctx.slots.register({
    name: 'sidebar.right.pane.tab.title',
    key: '@deepseek-ai/dsh-client-ui-sidebar-documentpreview',
    priority: -100,
  }, FileTabTitle)), 'file-icons: document tab title')
  for (const [name, css] of [
    ['icons', icons],
    ['layout', layout],
    ['full-view', fullView],
  ] as const) {
    ctx.effect(() => {
      const style = document.createElement('style')
      style.dataset.plugin = '@dsh-extensions/client-ui-file-icons'
      style.dataset.pluginCss = name
      style.textContent = css
      document.head.appendChild(style)
      return () => {
        style.remove()
      }
    })
  }
}
