import type { ShortcutCommand, ShortcutCommandId } from '@deepseek-ai/dsh-client-shortcuts/client'
import type { WorkspaceBrowserInjected } from '@deepseek-ai/dsh-client-ui-workspace/client'
import type { WorkspaceSlotRegister, WorkspaceSlotRegistration } from '../src/types.ts'
import { Context } from '@deepseek-ai/cordis'
import { expect, it, vi } from 'vitest'
import { en } from '../src/client/locales.ts'
import { paletteWorkspaceContext } from '../src/client/workspace-adapter.ts'

function command(id: string, nativeSearch: () => void): ShortcutCommand {
  return {
    id: id as ShortcutCommandId,
    label: () => 'Native search',
    aliases: ['search sessions'],
    defaults: {
      'desktop:macos': {
        code: 'KeyK',
        modifiers: ['primary'],
      },
    },
    regions: ['page', 'editable'],
    modals: ['sidebar'],
    resolve: () => ({ status: 'handled', run: nativeSearch }),
  }
}

it('uses one native command id and binding while bypassing the sidebar search handler', () => {
  const nativeSearch = vi.fn()
  const open = vi.fn()
  const commands: ShortcutCommand[] = []
  const shortcutDispose = vi.fn()
  const shortcuts = {
    register: (value: ShortcutCommand) => {
      commands.push(value)
      return shortcutDispose
    },
    catalog: {},
  }
  const slots = {
    register: vi.fn(),
  }
  const ctx = new Context().extend({ shortcuts, slots })
  const scope = paletteWorkspaceContext(ctx, open, key => en[key])
  const original = command('session.search', nativeSearch)
  expect(scope.shortcuts.register(original)).toBe(shortcutDispose)
  const adapted = commands[0]!
  expect(adapted.id).toBe(original.id)
  expect(adapted.defaults).toBe(original.defaults)
  expect(adapted.regions).toBe(original.regions)
  expect(adapted.label()).toBe(en.title)
  expect(adapted.modals).toContain('command-palette')
  const action = adapted.resolve({ region: 'editable', modal: null, target: null })
  expect(action.status).toBe('handled')
  if (action.status === 'handled')
    action.run()
  expect(open).toHaveBeenCalledOnce()
  expect(nativeSearch).not.toHaveBeenCalled()
  expect(ctx.shortcuts).toBe(shortcuts)
  expect(ctx.slots).toBe(slots)
  expect(original.modals).toEqual(['sidebar'])
  const other = command('session.new', nativeSearch)
  scope.shortcuts.register(other)
  expect(commands[1]).toBe(other)
  shortcutDispose()
  expect(shortcutDispose).toHaveBeenCalledOnce()
})

it('routes the rail search button to the palette and preserves native children, store and navigation', () => {
  const nativeSearch = vi.fn()
  const open = vi.fn()
  const nativeOpen = vi.fn()
  const source = { requestSearch: nativeSearch, open: nativeOpen, hooks: {} }
  const children = {
    'sidebar.workspaces.directoryFlow': { kind: 'single', scope: 'root' },
  }
  const store = { key: 'native-view-store' }
  const component = () => null
  const registrations: { options: WorkspaceSlotRegistration, component: unknown }[] = []
  const dispose = vi.fn()
  const register: WorkspaceSlotRegister = (options, component) => {
    registrations.push({ options, component })
    return dispose
  }
  const shortcuts = {
    register: vi.fn(),
  }
  const slots = {
    register,
    subscribe: vi.fn(),
  }
  const ctx = new Context().extend({ shortcuts, slots })
  const scope = paletteWorkspaceContext(ctx, open, key => en[key])
  const registerScoped = scope.slots.register as unknown as WorkspaceSlotRegister
  const options: WorkspaceSlotRegistration = {
    name: 'sidebar.workspaces',
    children,
    store,
    locale: 'workspace',
    inject: () => source,
  }
  expect(registerScoped(options, component)).toBe(dispose)
  const adapted = registrations[0]!
  expect(adapted.options.children).toBe(children)
  expect(adapted.options.store).toBe(store)
  expect(adapted.options.locale).toBe('workspace')
  expect(adapted.component).toBe(component)
  const face = adapted.options.inject!() as unknown as WorkspaceBrowserInjected
  face.requestSearch()
  expect(open).toHaveBeenCalledOnce()
  expect(nativeSearch).not.toHaveBeenCalled()
  expect(face.open).toBe(nativeOpen)
  expect(face.hooks).toBe(source.hooks)
  expect(options.inject!()).toBe(source)
  const listener = vi.fn()
  scope.slots.subscribe('sidebar.workspaces', listener)
  expect(slots.subscribe).toHaveBeenCalledWith('sidebar.workspaces', listener)
  const other = { name: 'shell.overlay' }
  registerScoped(other, component)
  expect(registrations[1]!.options).toBe(other)
})
