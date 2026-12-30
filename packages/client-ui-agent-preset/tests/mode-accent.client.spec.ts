// @vitest-environment jsdom
/** Mode changes animate inherited colors without capturing or covering the conversation. */
import type { CurrentModeState } from '../src/client/AgentPresetSection.tsx'
import { createSnapshotStore } from '@deepseek-ai/dsh-client-store'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { accentMode, installModeAccent } from '../src/client/mode-accent.ts'
import { modeTone } from '../src/client/mode-tone.ts'

let reducedMotion = false
let displayed: string | undefined
const animations: { finished: ReturnType<typeof Promise.withResolvers<void>>, cancel: ReturnType<typeof vi.fn> }[] = []
const animate = vi.fn((_keyframes: Keyframe[] | PropertyIndexedKeyframes | null, _options?: number | KeyframeAnimationOptions) => {
  const finished = Promise.withResolvers<void>()
  const cancel = vi.fn(() => finished.reject(new DOMException('Cancelled', 'AbortError')))
  animations.push({ finished, cancel })
  return { finished: finished.promise, cancel }
})

beforeEach(() => {
  reducedMotion = false
  displayed = undefined
  animations.length = 0
  animate.mockClear()
  Object.defineProperty(document.body, 'animate', { configurable: true, value: animate })
  vi.stubGlobal('matchMedia', () => ({ matches: reducedMotion }))
  vi.spyOn(window, 'getComputedStyle').mockImplementation(() => Object.assign(document.createElement('div').style, {
    getPropertyValue: () => displayed ?? (document.body.dataset.dshMode === 'security'
      ? 'rgb(220, 38, 38)'
      : 'rgb(37, 99, 235)'),
  }))
})

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  Reflect.deleteProperty(document.body, 'animate')
  delete document.body.dataset.dshMode
  delete document.body.dataset.dshModeAnimating
})

function selection(sessionId = 'a') {
  return createSnapshotStore<CurrentModeState>({
    id: 'standard',
    sessionId,
    blank: false,
    busy: false,
  })
}

it('accents all built-in modes and leaves custom presets neutral', () => {
  for (const id of [
    'standard',
    'security',
    'reverse',
    'writing',
    'chat',
    'ptc',
    'minimal',
    'cordis',
  ]) {
    expect(accentMode(id)).toBe(id)
    expect(modeTone(id)).toBe(id)
  }
  expect(accentMode('custom')).toBeUndefined()
  expect(accentMode(undefined)).toBeUndefined()
  expect(modeTone('custom')).toBe('neutral')
})

it('tweens only inherited accent colors in the same conversation, without snapshots or layout changes', async () => {
  const mode = selection()
  const dispose = installModeAccent(mode)
  expect(animate).not.toHaveBeenCalled()
  mode.set({
    id: 'security',
    sessionId: 'a',
    blank: false,
    busy: false,
  })
  expect(document.body.dataset.dshMode).toBe('security')
  expect(animate).toHaveBeenCalledExactlyOnceWith([
    {
      '--dsh-mode-accent': 'rgb(37, 99, 235)',
      '--dsh-mode-fill': 'rgb(37, 99, 235)',
      '--dsh-mode-fill-hover': 'rgb(37, 99, 235)',
      '--dsh-mode-marker': 'rgb(37, 99, 235)',
      '--dsh-mode-marker-ink': 'rgb(37, 99, 235)',
    },
    {
      '--dsh-mode-accent': 'rgb(220, 38, 38)',
      '--dsh-mode-fill': 'rgb(220, 38, 38)',
      '--dsh-mode-fill-hover': 'rgb(220, 38, 38)',
      '--dsh-mode-marker': 'rgb(220, 38, 38)',
      '--dsh-mode-marker-ink': 'rgb(220, 38, 38)',
    },
  ], { duration: 240, easing: 'ease-out' })
  animations[0]!.finished.resolve()
  await vi.waitFor(() => expect(document.body.dataset.dshModeAnimating).toBeUndefined())
  expect(document.body.dataset.dshMode).toBe('security')
  dispose()
})

it('does not restart color interpolation when only activity changes', () => {
  const mode = selection()
  const dispose = installModeAccent(mode)
  mode.set({
    id: 'security',
    sessionId: 'a',
    blank: false,
    busy: false,
  })
  mode.set({
    id: 'security',
    sessionId: 'a',
    blank: false,
    busy: true,
  })
  expect(animate).toHaveBeenCalledOnce()
  expect(animations[0]!.cancel).not.toHaveBeenCalled()
  dispose()
})

it('continues rapid changes from the displayed color and keeps the replacement animation alive', async () => {
  const mode = selection()
  const dispose = installModeAccent(mode)
  mode.set({
    id: 'security',
    sessionId: 'a',
    blank: false,
    busy: false,
  })
  displayed = 'rgb(100, 80, 150)'
  mode.set({
    id: 'writing',
    sessionId: 'a',
    blank: false,
    busy: false,
  })
  expect(animations[0]!.cancel).toHaveBeenCalledOnce()
  expect(animate.mock.calls[1]?.[0]).toEqual([
    expect.objectContaining({ '--dsh-mode-accent': displayed }),
    expect.any(Object),
  ])
  await Promise.resolve()
  await Promise.resolve()
  expect(document.body.dataset.dshModeAnimating).toBe('')
  expect(document.body.dataset.dshMode).toBe('writing')
  dispose()
  expect(animations[1]!.cancel).toHaveBeenCalledOnce()
  expect(document.body.dataset.dshMode).toBeUndefined()
  expect(document.body.dataset.dshModeAnimating).toBeUndefined()
})

it('cancels interpolation when navigating to another conversation even if its mode is the same', () => {
  const mode = selection()
  const dispose = installModeAccent(mode)
  mode.set({
    id: 'security',
    sessionId: 'a',
    blank: false,
    busy: false,
  })
  mode.set({
    id: 'security',
    sessionId: 'b',
    blank: false,
    busy: false,
  })
  expect(animate).toHaveBeenCalledOnce()
  expect(animations[0]!.cancel).toHaveBeenCalledOnce()
  expect(document.body.dataset.dshModeAnimating).toBeUndefined()
  dispose()
})

it('updates directly for reduced motion and when Web Animations is unavailable', () => {
  const mode = selection()
  const dispose = installModeAccent(mode)
  reducedMotion = true
  mode.set({
    id: 'security',
    sessionId: 'a',
    blank: false,
    busy: false,
  })
  reducedMotion = false
  Reflect.deleteProperty(document.body, 'animate')
  mode.set({
    id: 'writing',
    sessionId: 'a',
    blank: false,
    busy: false,
  })
  expect(document.body.dataset.dshMode).toBe('writing')
  expect(document.body.dataset.dshModeAnimating).toBeUndefined()
  expect(animate).not.toHaveBeenCalled()
  dispose()
})

it('retains the selected mode if the animation engine fails', () => {
  const warning = vi.spyOn(console, 'warn').mockImplementation(() => {})
  const error = new Error('Animation unavailable')
  animate.mockImplementationOnce(() => {
    throw error
  })
  const mode = selection()
  const dispose = installModeAccent(mode)
  mode.set({
    id: 'security',
    sessionId: 'a',
    blank: false,
    busy: false,
  })
  expect(document.body.dataset.dshMode).toBe('security')
  expect(document.body.dataset.dshModeAnimating).toBeUndefined()
  expect(warning).toHaveBeenCalledExactlyOnceWith('Could not animate the conversation mode accent:', error)
  dispose()
})

it('clears custom presets and ignores updates after disposal', () => {
  const mode = createSnapshotStore<CurrentModeState>({ blank: true, busy: false })
  const dispose = installModeAccent(mode)
  mode.set({
    id: 'security',
    sessionId: 'a',
    blank: false,
    busy: false,
  })
  expect(document.body.dataset.dshMode).toBe('security')
  mode.set({
    id: 'custom',
    sessionId: 'a',
    blank: false,
    busy: false,
  })
  expect(document.body.dataset.dshMode).toBeUndefined()
  dispose()
  mode.set({
    id: 'security',
    sessionId: 'a',
    blank: false,
    busy: false,
  })
  expect(document.body.dataset.dshMode).toBeUndefined()
})
