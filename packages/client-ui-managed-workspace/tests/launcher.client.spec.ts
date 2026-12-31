import { SessionId } from '@deepseek-ai/dsh-session'
import { WorkspaceId } from '@deepseek-ai/dsh-workspace'
import { expect, it, vi } from 'vitest'
import { ManagedSessionLauncher } from '../src/client/launcher.ts'

it('shares concurrent preparation and opens exactly one managed session', async () => {
  const actions = {
    ensure: vi.fn(async () => ({
      workspaceId: WorkspaceId('managed'),
      path: '/data/ungrouped',
    })),
    selection: () => 'current',
    create: vi.fn(async () => SessionId('fresh-session')),
    open: vi.fn(async () => {}),
  }
  const launcher = new ManagedSessionLauncher(actions)
  await Promise.all([
    launcher.start(),
    launcher.start(),
  ])
  expect(actions.ensure).toHaveBeenCalledTimes(1)
  expect(actions.create).toHaveBeenCalledExactlyOnceWith('managed')
  expect(actions.open).toHaveBeenCalledExactlyOnceWith('fresh-session')
})

it.each(['selection', 'project', 'unload'] as const)('does not overwrite newer navigation after %s', async (cause) => {
  const pending = Promise.withResolvers<{ workspaceId: ReturnType<typeof WorkspaceId>, path: string }>()
  let selection = 'old'
  const actions = {
    ensure: vi.fn(async () => pending.promise),
    selection: () => selection,
    create: vi.fn(async (id: ReturnType<typeof WorkspaceId>) => SessionId(`new-${id}`)),
    open: vi.fn(async () => {}),
  }
  const launcher = new ManagedSessionLauncher(actions)
  const started = launcher.start()
  if (cause === 'selection')
    selection = 'new'
  if (cause === 'project')
    await launcher.project(WorkspaceId('project'))
  if (cause === 'unload')
    launcher.close()
  pending.resolve({
    workspaceId: WorkspaceId('managed'),
    path: '/data/ungrouped',
  })
  await started
  expect(actions.open).not.toHaveBeenCalledWith('new-managed')
  if (cause === 'project')
    expect(actions.open).toHaveBeenCalledWith('new-project')
})

it('creates a fresh session for each completed request instead of reusing an old shared blank', async () => {
  let number = 0
  const actions = {
    ensure: async () => ({
      workspaceId: WorkspaceId('managed'),
      path: '/data/ungrouped',
    }),
    selection: () => 'current',
    create: vi.fn(async () => SessionId(`session-${++number}`)),
    open: vi.fn(),
  }
  const launcher = new ManagedSessionLauncher(actions)
  await launcher.start()
  await launcher.start()
  expect(actions.open.mock.calls).toEqual([
    ['session-1'],
    ['session-2'],
  ])
})

it('preserves later navigation while the native session creation is pending', async () => {
  const pending = Promise.withResolvers<ReturnType<typeof SessionId>>()
  const entered = Promise.withResolvers<void>()
  let selected = 'old'
  const actions = {
    ensure: async () => ({
      workspaceId: WorkspaceId('managed'),
      path: '/data/ungrouped',
    }),
    selection: () => selected,
    create: async () => {
      entered.resolve()
      return pending.promise
    },
    open: vi.fn(),
  }
  const started = new ManagedSessionLauncher(actions).start()
  await entered.promise
  selected = 'new'
  pending.resolve(SessionId('created'))
  await started
  expect(actions.open).not.toHaveBeenCalled()
})
