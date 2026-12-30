import type { FullViewTabSnapshot, FullViewTabState } from '../src/types.ts'
import { expect, it, vi } from 'vitest'
import { FullViewTabs } from '../src/client/full-view-tabs.ts'

function fixture() {
  let native: FullViewTabSnapshot = {
    sessionId: 'one',
    hasWorkspace: true,
    expanded: true,
    fullscreen: true,
  }
  let shown: FullViewTabState | null = null
  const controls = {
    read: () => native,
    conversation: vi.fn(() => { native = { ...native, expanded: false, fullscreen: false } }),
    workspace: vi.fn(() => { native = { ...native, expanded: true, fullscreen: true } }),
    exit: vi.fn(() => { native = { ...native, expanded: true, fullscreen: false } }),
  }
  const tabs = new FullViewTabs(controls, (state) => {
    shown = state
  })
  return {
    controls,
    tabs,
    shown: () => shown,
    change: (value: Partial<FullViewTabSnapshot>) => {
      native = {
        ...native,
        ...value,
      }
    },
  }
}

it('keeps full view active across conversation and workspace selection, then restores the split view', () => {
  const f = fixture()
  f.tabs.sync()
  expect(f.shown()).toEqual({ sessionId: 'one', active: 'workspace' })
  f.tabs.select('conversation')
  f.tabs.sync()
  expect(f.shown()?.active).toBe('conversation')
  expect(f.controls.conversation).toHaveBeenCalledOnce()
  f.tabs.select('workspace')
  f.tabs.sync()
  expect(f.shown()?.active).toBe('workspace')
  f.tabs.select('conversation')
  f.tabs.exit()
  f.tabs.sync()
  expect(f.shown()).toBeNull()
  expect(f.controls.read()).toMatchObject({ expanded: true, fullscreen: false })
})

it('exits on native exit and follows a resource opened while the conversation tab is active', () => {
  const f = fixture()
  f.tabs.sync()
  f.tabs.select('conversation')
  f.change({ expanded: true })
  f.tabs.sync()
  expect(f.shown()?.active).toBe('workspace')
  expect(f.controls.workspace).toHaveBeenCalledOnce()
  f.change({ fullscreen: false })
  f.tabs.sync()
  expect(f.shown()).toBeNull()
})

it.each([
  { sessionId: 'two', fullscreen: false },
  { sessionId: undefined },
  { hasWorkspace: false },
])('drops stale controls after a context change %j', (change) => {
  const f = fixture()
  f.tabs.sync()
  f.change(change)
  f.tabs.select('conversation')
  expect(f.controls.conversation).not.toHaveBeenCalled()
  expect(f.shown()).toBeNull()
})
