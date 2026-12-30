import type { SlotSpec } from '@deepseek-ai/dsh-client-ui-slots/client'
import { Context } from '@deepseek-ai/cordis'
import { makeTranslate } from '@deepseek-ai/dsh-client-test-runtime'
import { SlotRegistry } from '@deepseek-ai/dsh-client-ui-renderer/client'
import { waitFor } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import * as Client from '../src/client/index.tsx'
import { en } from '../src/client/locales.ts'

declare module '@deepseek-ai/dsh-client-ui-slots/client' {
  interface SlotFactoryMap {
    'test.interaction-surface': {
      scope: 'root'
      children: {
        'sidebar.right.pane.tab': SlotSpec<import('@deepseek-ai/dsh-client-ui-slots/client').SlotMap['sidebar.right.pane.tab']>
        'conversation.input.dock': { kind: 'list', scope: 'session' }
        'conversation.input.overlay': { kind: 'list', scope: 'session' }
        'conversation.session.header.utilities': { kind: 'list', scope: 'session' }
        'shell.overlay': { kind: 'list', scope: 'root' }
      }
    }
  }
}

it('mounts sidebar, inline question and header contributions together and removes them on unload', async () => {
  const ctx = new Context()
  const registerSource = vi.fn(() => () => {})
  try {
    await ctx.plugin(SlotRegistry)
    ctx.provide('remote', {
      $mount: async () => ctx.reflect.provide('remote.interactions', {}),
    })
    ctx.provide('sessions', {})
    ctx.provide('locale', {
      register: () => () => {},
      bind: () => makeTranslate(en),
    })
    ctx.provide('inputTriggers', { registerSource })
    ctx.provide('sidebarRight', {
      registerCloseHandler: () => () => {},
    })
    ctx.provide('sidebarRightTabs', {
      register: () => () => {},
    })
    ctx.provide('resources', {
      register: () => () => {},
    })
    ctx.provide('uiConversation', {})
    ctx.slots.registerFactory({
      name: 'test.interaction-surface',
      scope: 'root',
      children: {
        'sidebar.right.pane.tab': {
          kind: 'keyed',
          scope: 'session',
          inject: {
            hooks: {
              tabInfo: () => {
                throw new Error('The lifecycle fixture does not render tabs')
              },
            },
          },
        },
        'conversation.input.dock': { kind: 'list', scope: 'session' },
        'conversation.input.overlay': { kind: 'list', scope: 'session' },
        'conversation.session.header.utilities': { kind: 'list', scope: 'session' },
        'shell.overlay': { kind: 'list', scope: 'root' },
      },
    }, () => null)
    const client = ctx.plugin(Client)
    await client
    await waitFor(() => {
      expect(ctx.slots.entries('conversation.session.header.utilities')).toHaveLength(1)
      expect(ctx.slots.entries('extensions.interaction.conversation')).toHaveLength(1)
      expect(ctx.slots.entries('extensions.interaction.quick-conversation')).toHaveLength(1)
      expect(ctx.slots.entries('conversation.input.dock')).toHaveLength(1)
      expect(ctx.slots.entries('conversation.input.overlay')).toHaveLength(1)
      expect(registerSource).toHaveBeenCalledOnce()
    })
    await client.dispose()
    expect(ctx.slots.entries('conversation.session.header.utilities')).toHaveLength(0)
    expect(ctx.slots.entries('conversation.input.dock')).toHaveLength(0)
    expect(ctx.slots.entries('conversation.input.overlay')).toHaveLength(0)
  }
  finally {
    await ctx.fiber.dispose()
  }
})
