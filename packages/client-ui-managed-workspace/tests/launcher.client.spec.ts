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
    open: vi.fn(async () => {}),
  }
  const launcher = new ManagedSessionLauncher(actions)
  await Promise.all([
    launcher.start(),
    launcher.start(),
  ])
  expect(actions.ensure).toHaveBeenCalledTimes(1)
  expect(actions.open).toHaveBeenCalledExactlyOnceWith('managed')
})

it.each(['selection', 'project', 'unload'] as const)('does not overwrite newer navigation after %s', async (cause) => {
  const pending = Promise.withResolvers<{ workspaceId: ReturnType<typeof WorkspaceId>, path: string }>()
  let selection = 'old'
  const actions = {
    ensure: vi.fn(async () => pending.promise),
    selection: () => selection,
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
  expect(actions.open).not.toHaveBeenCalledWith('managed')
  if (cause === 'project')
    expect(actions.open).toHaveBeenCalledWith('project')
})
