import type { FullViewSample } from '../src/types.ts'
import { afterEach, expect, it, vi } from 'vitest'
import { fullViewTarget, FullViewTrigger } from '../src/client/full-view-trigger.ts'
import { FULL_VIEW_DEFAULTS } from '../src/types.ts'

afterEach(() => {
  vi.useRealTimers()
})

it.each([
  'files',
  'text',
  'terminal',
  'browser',
  'guide',
  'third-party-resource',
])('automatically expands the %s provider after a settled drag', (kind) => {
  const target = fullViewTarget('session', { id: 'tab', kind })
  const s = scenario({
    target,
    dragging: true,
    width: 832,
    requestedWidth: 1117,
    availableWidth: 1299,
  })
  s.trigger.sample()
  vi.advanceTimersByTime(500)
  expect(s.enter).not.toHaveBeenCalled()
  s.update({ dragging: false })
  vi.advanceTimersByTime(180)
  expect(s.enter).toHaveBeenCalledExactlyOnceWith(target)
  expect(fullViewTarget(undefined, { id: 'tab', kind })).toBeUndefined()
  expect(fullViewTarget('session', undefined)).toBeUndefined()
})

function scenario(overrides: Partial<FullViewSample> = {}) {
  vi.useFakeTimers()
  let current: FullViewSample | undefined = {
    target: 'session:file',
    width: 860,
    requestedWidth: 860,
    availableWidth: 1160,
    open: true,
    fullscreen: false,
    dragging: false,
    options: FULL_VIEW_DEFAULTS,
    ...overrides,
  }
  const enter = vi.fn()
  const trigger = new FullViewTrigger(() => current, enter)
  return {
    enter,
    trigger,
    update: (next: Partial<FullViewSample>) => {
      if (current === undefined)
        throw new Error('no current sample')
      current = {
        ...current,
        ...next,
        requestedWidth: next.requestedWidth ?? next.width ?? current.requestedWidth,
      }
      trigger.sample()
    },
    remove: () => {
      current = undefined
      trigger.sample()
    },
  }
}

it('uses available content width and waits until dragging ends and geometry settles', () => {
  const s = scenario({ dragging: true })
  s.trigger.sample()
  vi.advanceTimersByTime(500)
  expect(s.enter).not.toHaveBeenCalled()
  s.update({ dragging: false })
  vi.advanceTimersByTime(100)
  s.update({ width: 870 })
  vi.advanceTimersByTime(100)
  expect(s.enter).not.toHaveBeenCalled()
  vi.advanceTimersByTime(80)
  expect(s.enter).toHaveBeenCalledExactlyOnceWith('session:file')
})

it('cancels a brief threshold crossing and pending work when the panel disappears', () => {
  const s = scenario()
  s.trigger.sample()
  vi.advanceTimersByTime(100)
  s.update({ width: 700 })
  vi.advanceTimersByTime(500)
  expect(s.enter).not.toHaveBeenCalled()
  s.update({ width: 860 })
  s.remove()
  vi.advanceTimersByTime(500)
  expect(s.enter).not.toHaveBeenCalled()
})

it('keeps a manual exit until the pane is narrowed beyond the rearm distance', () => {
  const s = scenario({ fullscreen: true, width: 1160 })
  s.trigger.sample()
  s.update({ fullscreen: false, width: 860 })
  vi.advanceTimersByTime(500)
  expect(s.enter).not.toHaveBeenCalled()
  s.update({ width: 820 })
  s.update({ width: 860 })
  vi.advanceTimersByTime(500)
  expect(s.enter).not.toHaveBeenCalled()
  s.update({ width: 740 })
  s.update({ width: 860 })
  vi.advanceTimersByTime(180)
  expect(s.enter).toHaveBeenCalledOnce()
})

it('rechecks the active target and stops timers on disposal', () => {
  const s = scenario()
  s.trigger.sample()
  s.update({ target: 'other:file' })
  vi.advanceTimersByTime(180)
  expect(s.enter).toHaveBeenCalledExactlyOnceWith('other:file')
  const unmounted = scenario()
  unmounted.trigger.sample()
  unmounted.trigger.dispose()
  vi.advanceTimersByTime(500)
  expect(unmounted.enter).not.toHaveBeenCalled()
})

it('does not enter for disabled automation, no active docked file, or a hidden panel', () => {
  for (const change of [
    {
      options: { ...FULL_VIEW_DEFAULTS, autoFullViewWidth: 0 },
    },
    { target: undefined },
    { open: false },
  ]) {
    const s = scenario(change)
    s.trigger.sample()
    vi.advanceTimersByTime(500)
    expect(s.enter).not.toHaveBeenCalled()
    s.trigger.dispose()
  }
})

it('accepts a requested width clamped by the protected conversation width', () => {
  const s = scenario({ width: 832, requestedWidth: 892, availableWidth: 1232 })
  s.trigger.sample()
  vi.advanceTimersByTime(180)
  expect(s.enter).toHaveBeenCalledOnce()
})
