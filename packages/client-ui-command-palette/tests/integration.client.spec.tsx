import type { Context } from '@deepseek-ai/cordis'
import type { ComponentType } from 'react'
import type { PaletteProps } from '../src/types.ts'
import { createSnapshotStore } from '@deepseek-ai/dsh-client-store'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { dictionaries, en } from '../src/client/locales.ts'
import { registerPalette } from '../src/client/registration.tsx'

function source<T>(initial: T) {
  let value = initial
  const listeners = new Set<() => void>()
  return {
    getSnapshot: () => value,
    subscribe: (listener: () => void) => {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
    set: (next: T) => {
      value = next
      for (const listener of listeners) listener()
    },
    listeners,
  }
}

afterEach(cleanup)

it('registers native locales, opens through shared palette requests and releases data subscriptions on close', async () => {
  const sessions = source({
    ids: ['main', 'child', 'archived', 'blank'],
    byId: {
      main: {
        id: 'main',
        title: 'Visible main chat',
        blank: false,
        updatedAt: 4,
      },
      child: {
        id: 'child',
        title: 'Child chat',
        blank: false,
        parentId: 'main',
        updatedAt: 3,
      },
      archived: {
        id: 'archived',
        title: 'Archived chat',
        blank: false,
        updatedAt: 2,
      },
      blank: {
        id: 'blank',
        title: 'Blank chat',
        blank: true,
        updatedAt: 1,
      },
    },
  })
  const workspaces = source({
    items: [
      {
        workspaceId: 'project',
        title: 'Project',
        path: '/project',
        sessionIds: ['main'],
      },
    ],
    archivedSessionIds: ['archived'],
  })
  const requests = createSnapshotStore(0)
  const components = new Map<string, ComponentType<{ t: PaletteProps['t'] }>>()
  const stops: (() => void)[] = []
  const navigation = {
    openSession: vi.fn(),
    openWorkspace: vi.fn(async () => {}),
    startSession: vi.fn(),
  }
  const registerLocales = vi.fn(() => () => {})
  const ctx = {
    locale: { register: registerLocales },
    sessions: {
      list: sessions,
      async* searchStream() {
        yield {
          type: 'done',
          available: true,
          complete: true,
          hasMore: false,
        }
      },
    },
    workspaces: { list: workspaces },
    uiWorkspace: navigation,
    effect: (factory: () => () => void) => {
      stops.push(factory())
    },
    slots: {
      inject: (_name: string, factory: () => () => void) => {
        stops.push(factory())
      },
      register: (options: { name: string, locale: string }, component: ComponentType<{ t: PaletteProps['t'] }>) => {
        expect(options.locale).toBe('extensions.commandPalette')
        components.set(options.name, component)
        return () => {}
      },
    },
  } as unknown as Context
  registerPalette(ctx, requests)
  expect(registerLocales).toHaveBeenCalledWith('extensions.commandPalette', dictionaries)
  expect(components.has('sidebar.footer.action')).toBe(false)
  const Overlay = components.get('shell.overlay')!
  const view = render(
    <>
      <Overlay t={key => en[key]} />
    </>,
  )
  expect(sessions.listeners.size).toBe(0)
  expect(workspaces.listeners.size).toBe(0)
  act(() => {
    requests.set(1)
  })
  expect(screen.getByRole('dialog')).toBeTruthy()
  expect(screen.getByText('Visible main chat')).toBeTruthy()
  expect(screen.queryByText('Child chat')).toBeNull()
  expect(screen.queryByText('Archived chat')).toBeNull()
  expect(screen.queryByText('Blank chat')).toBeNull()
  expect(sessions.listeners.size).toBe(1)
  expect(workspaces.listeners.size).toBe(1)
  fireEvent.click(screen.getByText('Visible main chat'))
  expect(navigation.openSession).toHaveBeenCalledWith('main')
  expect(sessions.listeners.size).toBe(0)
  expect(workspaces.listeners.size).toBe(0)
  act(() => {
    requests.set(2)
  })
  fireEvent.click(screen.getByText(en.newChat))
  expect(navigation.startSession).toHaveBeenCalledOnce()
  act(() => {
    requests.set(3)
  })
  fireEvent.click(screen.getByRole('button', { name: en.projects }))
  await act(async () => {
    fireEvent.click(screen.getByRole('option'))
  })
  expect(navigation.openWorkspace).toHaveBeenCalledWith('project')
  view.unmount()
  for (const stop of stops) stop()
})
