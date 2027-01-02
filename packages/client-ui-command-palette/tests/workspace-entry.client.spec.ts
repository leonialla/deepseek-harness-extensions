import type { EntryChange, EntryOptions } from '@deepseek-ai/cordis-plugin-loader'
import type { ShortcutCommand } from '@deepseek-ai/dsh-client-shortcuts/client'
import { Context } from '@deepseek-ai/cordis'
import Loader from '@deepseek-ai/cordis-plugin-loader'
import { expect, it, vi } from 'vitest'
import { en } from '../src/client/locales.ts'
import { adaptWorkspaceEntry } from '../src/client/workspace-entry.ts'

class MemoryLoader extends Loader {
  override commit(_change: EntryChange): void {}
}

it.each(['early', 'late'])('adapts an %s native Loader entry and restores it when the extension unloads', async (timing) => {
  const ctx = new Context()
  const nativeSearch = vi.fn()
  const open = vi.fn()
  const commands: ShortcutCommand[] = []
  const stops = vi.fn()
  ctx.reflect.provide('shortcuts', {
    register: (command: ShortcutCommand) => {
      commands.push(command)
      return () => {
        commands.splice(commands.indexOf(command), 1)
      }
    },
  })
  ctx.reflect.provide('slots', {
    register: vi.fn(),
  })
  try {
    await ctx.plugin(MemoryLoader)
    const workspace = {
      inject: ['shortcuts', 'slots'],
      apply: (scope: Context) => {
        scope.effect(() => stops)
        scope.effect(() => scope.shortcuts.register({
          id: 'session.search' as ShortcutCommand['id'],
          label: () => 'Original',
          aliases: [],
          defaults: {},
          regions: ['editable'],
          modals: [],
          resolve: () => ({ status: 'handled', run: nativeSearch }),
        }))
      },
    }
    vi.spyOn(ctx.loader, 'import').mockResolvedValue(workspace)
    const options: EntryOptions = {
      id: 'workspace',
      name: '@deepseek-ai/dsh-client-ui-workspace',
      config: { retained: 42 },
    }
    const pending = ctx.loader.create(options)
    if (timing === 'late') {
      await pending
      await ctx.loader.await()
    }
    const extension = ctx.plugin({
      inject: ['loader'],
      apply: async (scope: Context) => adaptWorkspaceEntry(scope, open, key => en[key]),
    })
    await extension
    await pending
    await ctx.loader.await()
    expect(commands).toHaveLength(1)
    expect(commands[0]!.label()).toBe(en.title)
    const action = commands[0]!.resolve({ region: 'editable', modal: null, target: null })
    if (action.status === 'handled')
      action.run()
    expect(open).toHaveBeenCalledOnce()
    expect(nativeSearch).not.toHaveBeenCalled()
    const entry = ctx.loader.resolve('workspace')
    expect(entry.options.config).toEqual({ retained: 42 })
    await extension.dispose()
    await ctx.loader.await()
    expect(commands).toHaveLength(1)
    expect(commands[0]!.label()).toBe('Original')
    const restored = commands[0]!.resolve({ region: 'editable', modal: null, target: null })
    if (restored.status === 'handled')
      restored.run()
    expect(nativeSearch).toHaveBeenCalledOnce()
    expect(entry.options.disabled).toBeUndefined()
    expect(stops).toHaveBeenCalled()
  }
  finally {
    await ctx.fiber.dispose()
  }
})
