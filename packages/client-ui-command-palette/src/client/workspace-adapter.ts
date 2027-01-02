import type { Context } from '@deepseek-ai/cordis'
import type { ShortcutCommand } from '@deepseek-ai/dsh-client-shortcuts/client'
import type {} from '@deepseek-ai/dsh-client-ui-renderer/client'
import type { WorkspaceBrowserInjected } from '@deepseek-ai/dsh-client-ui-workspace/client'
import type { PaletteKey, WorkspaceSlotRegister } from '../types.ts'

/** Adapt public registration faces only for the composed native workspace plugin. */
export function paletteWorkspaceContext(ctx: Context, open: () => void, t: (key: PaletteKey) => string): Context {
  const createShortcuts = (ctx: Context): Context['shortcuts'] => new Proxy(ctx.shortcuts, {
    get(target, key): unknown {
      if (key === 'register') {
        return (command: ShortcutCommand) => ctx.shortcuts.register(command.id === 'session.search'
          ? {
              ...command,
              label: () => t('title'),
              aliases: [...command.aliases, 'command palette'],
              modals: [...command.modals, 'command-palette'],
              resolve: () => ({ status: 'handled', run: open }),
            }
          : command)
      }
      return Reflect.get(target, key, target) as unknown
    },
  })
  const createSlots = (ctx: Context): Context['slots'] => new Proxy(ctx.slots, {
    get(target, key): unknown {
      if (key !== 'register')
        return Reflect.get(target, key, target) as unknown
      const register = ctx.slots.register.bind(ctx.slots) as unknown as WorkspaceSlotRegister
      const adapted: WorkspaceSlotRegister = (options, component) => {
        const inject = options.inject
        if (options.name !== 'sidebar.workspaces' || inject === undefined)
          return register(options, component)
        return register({
          ...options,
          inject: (...args: never[]) => {
            const face = Reflect.apply(inject, undefined, args) as WorkspaceBrowserInjected
            return { ...face, requestSearch: open }
          },
        }, component)
      }
      return adapted
    },
  })
  // Preserve the eventual consuming fiber: renderer registrations use the caller's Context for disposal.
  return ctx.extend(Object.defineProperties({}, {
    shortcuts: {
      get(this: Context) { return createShortcuts(ctx.extend({ fiber: this.fiber })) },
    },
    slots: {
      get(this: Context) { return createSlots(ctx.extend({ fiber: this.fiber })) },
    },
  }))
}
