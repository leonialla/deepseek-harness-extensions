import type { Mock } from 'vitest'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { playInk } from '../src/client/ink-flow.ts'

let frames: Map<number, FrameRequestCallback>
let sequence: number
let media: EventTarget & { matches: boolean }
let context: CanvasRenderingContext2D
let getContext: Mock<() => CanvasRenderingContext2D | null>
let fill: Mock<() => void>
let disconnect: Mock
let stage: HTMLDivElement
let canvas: HTMLCanvasElement
let tile: HTMLDivElement

function frame(time: number): void {
  const batch = [
    ...frames.values(),
  ]
  frames.clear()
  for (const callback of batch)
    callback(time)
}

beforeEach(() => {
  frames = new Map()
  sequence = 0
  media = Object.assign(new EventTarget(), { matches: true })
  disconnect = vi.fn()
  vi.stubGlobal('matchMedia', () => media)
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
    frames.set(++sequence, callback)
    return sequence
  })
  vi.stubGlobal('cancelAnimationFrame', (id: number) => frames.delete(id))
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect = disconnect })
  vi.stubGlobal('Path2D', class { roundRect() {} })
  const gradient = {
    addColorStop: vi.fn(),
  }
  fill = vi.fn()
  context = {
    save: vi.fn(),
    restore: vi.fn(),
    translate: vi.fn(),
    scale: vi.fn(),
    setTransform: vi.fn(),
    clearRect: vi.fn(),
    fill,
    stroke: vi.fn(),
    clip: vi.fn(),
    beginPath: vi.fn(),
    arc: vi.fn(),
    createLinearGradient: () => gradient,
  } as Partial<CanvasRenderingContext2D> as CanvasRenderingContext2D
  getContext = vi.fn(() => context)
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(getContext)
  stage = document.createElement('div')
  canvas = document.createElement('canvas')
  tile = document.createElement('div')
  stage.append(canvas, tile)
  document.body.append(stage)
})

afterEach(() => {
  document.body.replaceChildren()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe('ink film lifecycle', () => {
  it('plays beyond the loading phase and lands at the original 9.04-second impact', () => {
    const ready = vi.fn()
    const dispose = playInk(canvas, tile, ready)
    frame(100)
    frame(8100)
    expect(stage.hasAttribute('data-filling')).toBe(true)
    expect(ready).not.toHaveBeenCalled()
    frame(9140)
    expect(stage.hasAttribute('data-filling')).toBe(false)
    expect(stage.hasAttribute('data-landed')).toBe(true)
    expect(ready).toHaveBeenCalledOnce()
    expect(frames.size).toBe(0)
    expect(disconnect).toHaveBeenCalledOnce()
    dispose()
    expect(disconnect).toHaveBeenCalledOnce()
  })

  it('releases pending frames and ignores a callback already queued when unloaded', () => {
    const ready = vi.fn()
    const dispose = playInk(canvas, tile, ready)
    const stale = [
      ...frames.values(),
    ][0]!
    dispose()
    stale(1000)
    media.dispatchEvent(new Event('change'))
    expect(ready).not.toHaveBeenCalled()
    expect(fill).not.toHaveBeenCalled()
    expect(stage.hasAttribute('data-filling')).toBe(false)
    expect(stage.style.length).toBe(0)
    expect(frames.size).toBe(0)
  })

  it('lands immediately when a suspended page resumes beyond the timeline', () => {
    const ready = vi.fn()
    playInk(canvas, tile, ready)
    frame(100)
    frame(60000)
    expect(ready).toHaveBeenCalledOnce()
    expect(frames.size).toBe(0)
  })

  it('switches to the static scene when the motion preference changes', () => {
    const ready = vi.fn()
    playInk(canvas, tile, ready)
    frame(0)
    media.matches = false
    media.dispatchEvent(new Event('change'))
    expect(ready).toHaveBeenCalledOnce()
    expect(stage.hasAttribute('data-filling')).toBe(false)
    expect(frames.size).toBe(0)
  })

  it('does not allocate animation frames for reduced motion or forced colors', () => {
    media.matches = false
    const ready = vi.fn()
    playInk(canvas, tile, ready)()
    expect(ready).toHaveBeenCalledOnce()
    expect(frames.size).toBe(0)
    expect(getContext).not.toHaveBeenCalled()
  })

  it('makes entry available without a Canvas context', () => {
    getContext.mockReturnValue(null)
    const ready = vi.fn()
    playInk(canvas, tile, ready)()
    expect(ready).toHaveBeenCalledOnce()
    expect(frames.size).toBe(0)
  })

  it.each(['initialize', 'draw'])('contains a Canvas %s failure and leaves the static scene usable', (phase) => {
    const error = new Error('Canvas unavailable')
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    if (phase === 'initialize') {
      getContext.mockImplementation(() => {
        throw error
      })
    }
    else {
      fill.mockImplementation(() => {
        throw error
      })
    }
    const ready = vi.fn()
    playInk(canvas, tile, ready)
    frame(0)
    expect(warn).toHaveBeenCalledWith(expect.any(String), error)
    expect(ready).toHaveBeenCalledOnce()
    expect(stage.hasAttribute('data-filling')).toBe(false)
    expect(frames.size).toBe(0)
  })
})
