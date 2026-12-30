/** First-run motion. Static markup remains available on devices without an animated canvas. */
import { FISH_LOGO_PATH } from '@deepseek-ai/dsh-client-ui-primitives/client'
import { inkGeometry, inkState, whalePath } from './ink-motion.ts'

/**
 * The final mark and motto settle before the reserved Start button becomes visible.
 * @param canvas - Transparent layer inside the scrollable introduction.
 * @param tile - Responsive logo used for size and motion-free presentation.
 * @param onReady - Enables entry after the film lands or falls back to the static scene.
 * @returns Cleanup for animation, observers and user motion preferences.
 */
export function playInk(canvas: HTMLCanvasElement, tile: HTMLElement, onReady: () => void): () => void {
  try {
    return startInk(canvas, tile, onReady)
  }
  catch (error) {
    console.warn('Ink introduction could not be initialized; showing the static scene.', error)
    onReady()
    return () => {}
  }
}

function startInk(canvas: HTMLCanvasElement, tile: HTMLElement, onReady: () => void): () => void {
  const motion = window.matchMedia('(prefers-reduced-motion: no-preference) and (forced-colors: none)')
  if (!motion.matches) {
    onReady()
    return () => {}
  }
  const context = canvas.getContext('2d')
  const parent = canvas.parentElement
  if (!context || !parent) {
    onReady()
    return () => {}
  }
  const g = context
  const stage = parent
  const box = new Path2D()
  box.roundRect(-0.5, -0.5, 1, 1, 0.233)
  let left = 0
  let edge = 0
  let x = 0
  let y = 0
  let id = 0
  let start: number | undefined
  let measure = true
  let disposed = false
  function resize(): void {
    const scene = canvas.getBoundingClientRect()
    const icon = tile.getBoundingClientRect()
    const scale = Math.min(devicePixelRatio, 2)
    const width = Math.max(1, Math.round(scene.width * scale))
    const height = Math.max(1, Math.round(scene.height * scale))
    if (canvas.width !== width)
      canvas.width = width
    if (canvas.height !== height)
      canvas.height = height
    measure = false
    edge = Math.max(1, icon.width * scale)
    x = (icon.left - scene.left) * scale + edge / 2
    y = (icon.top - scene.top) * scale + edge / 2
    left = -x / edge - 0.15
    stage.style.setProperty('--axis', `${y / scale}px`)
  }
  // Changing canvas dimensions clears it. Measure and paint in the same frame.
  const observer = new ResizeObserver(() => {
    measure = true
  })
  function stop(): void {
    if (disposed)
      return
    disposed = true
    cancelAnimationFrame(id)
    observer.disconnect()
    motion.removeEventListener('change', settle)
    stage.removeAttribute('data-filling')
    for (const key of [
      '--shade',
      '--letter',
      '--offset',
      '--cover',
      '--polarity',
      '--axis',
      '--front',
      '--load',
    ]) stage.style.removeProperty(key)
  }
  function settle(): void {
    stop()
    onReady()
  }
  function fish(glyph: Path2D, color: string): void {
    const size = 32.5 / 960
    g.save()
    g.translate(-355 / 960, -251 / 960)
    g.scale(size, size)
    g.fillStyle = color
    g.fill(glyph)
    g.restore()
  }
  function paint(now: number): void {
    start ??= now
    const t = Math.max(0, (now - start) / 1000)
    const s = inkState(t)
    if (s.impact) {
      stop()
      stage.setAttribute('data-landed', '')
      onReady()
      return
    }
    if (measure)
      resize()
    stage.style.setProperty('--shade', s.shade.toFixed(4))
    // Switch the wordmark polarity without a low-contrast midpoint.
    stage.style.setProperty('--polarity', s.takeover < 0.19
      ? '0'
      : '1')
    stage.style.setProperty('--front', `${(116 * s.takeover - 15).toFixed(2)}%`)
    stage.style.setProperty('--load', (1 - 0.11 * s.anticipation + 0.235 * s.takeover).toFixed(4))
    g.setTransform(1, 0, 0, 1, 0, 0)
    g.clearRect(0, 0, canvas.width, canvas.height)
    g.setTransform(edge, 0, 0, edge, x, y)
    g.fillStyle = '#090909'
    const geometry = inkGeometry(t, left)
    if (geometry.stream) {
      const current = new Path2D(geometry.stream)
      g.fill(current)
      g.save()
      g.clip(current)
      g.strokeStyle = 'rgba(255,255,255,.34)'
      g.lineWidth = 0.0036
      for (const thread of geometry.threads) g.stroke(new Path2D(thread))
      g.restore()
    }
    for (const drop of geometry.spray) {
      g.beginPath()
      g.arc(drop.x, drop.y, drop.radius, 0, Math.PI * 2)
      g.fill()
    }
    g.save()
    const glyph = new Path2D(whalePath(FISH_LOGO_PATH, t))
    const enamel = g.createLinearGradient(-0.28, -0.51, 0.25, 0.54)
    enamel.addColorStop(0, '#ffffff')
    enamel.addColorStop(0.56, '#fbfbfb')
    enamel.addColorStop(1, '#e6e8ea')
    g.fillStyle = enamel
    g.fill(box)
    g.lineWidth = 0.006
    g.strokeStyle = s.fill > 0.98
      ? '#303644'
      : 'rgba(80,86,94,.24)'
    g.stroke(box)
    g.clip(box)
    fish(glyph, '#090909')
    const water = new Path2D(geometry.pool)
    const black = g.createLinearGradient(-0.5, -0.5, 0.5, 0.5)
    black.addColorStop(0, '#1c202b')
    black.addColorStop(1, '#080a0f')
    g.fillStyle = black
    g.fill(water)
    g.clip(water)
    fish(glyph, '#fff')
    g.restore()
    id = requestAnimationFrame(draw)
  }
  function draw(now: number): void {
    if (disposed)
      return
    try {
      paint(now)
    }
    catch (error) {
      console.warn('Ink introduction could not be drawn; showing the static scene.', error)
      settle()
    }
  }
  stage.setAttribute('data-filling', '')
  observer.observe(canvas)
  observer.observe(tile)
  motion.addEventListener('change', settle)
  id = requestAnimationFrame(draw)
  return stop
}
