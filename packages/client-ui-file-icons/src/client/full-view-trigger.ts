/** Settled-width detection with drag suppression and a manual-exit rearm distance. */
import type { FullViewActiveTab, FullViewSample } from '../types.ts'

/** Every dockable provider can fill the workspace, including an empty file tree. */
export function fullViewTarget(sessionId: string | undefined, tab: FullViewActiveTab | undefined): string | undefined {
  return sessionId === undefined || tab === undefined
    ? undefined
    : JSON.stringify([sessionId, tab.kind, tab.id])
}

/** Wait for an eligible geometry to settle; disposal cancels every pending entry. */
export class FullViewTrigger {
  private armed = true
  private wasFullscreen = false
  private pending: { readonly signature: string, readonly timer: ReturnType<typeof setTimeout> } | undefined

  /** @param read - Read current rendered geometry and active file. @param enter - Enter only the expected active target. */
  constructor(private readonly read: () => FullViewSample | undefined, private readonly enter: (target: string) => void) {}

  /** Reconcile a resize, drag phase, file change, or presentation change. */
  sample(): void {
    const value = this.read()
    if (value === undefined) {
      this.cancel()
      return
    }
    if (value.fullscreen) {
      this.wasFullscreen = true
      this.armed = false
      this.cancel()
      return
    }
    if (this.wasFullscreen) {
      this.wasFullscreen = false
      this.armed = false
    }
    const threshold = Math.min(value.options.autoFullViewWidth, value.availableWidth * value.options.autoFullViewRatio)
    const intendedWidth = Math.max(value.width, value.requestedWidth)
    if (intendedWidth < threshold - value.options.autoFullViewHysteresis)
      this.armed = true
    if (!value.open || value.target === undefined || value.options.autoFullViewWidth === 0
      || value.dragging || intendedWidth < threshold || !this.armed) {
      this.cancel()
      return
    }
    const target = value.target
    const signature = JSON.stringify([
      value.target,
      value.width,
      value.requestedWidth,
      value.availableWidth,
      value.options,
    ])
    if (this.pending?.signature === signature)
      return
    this.cancel()
    this.pending = {
      signature,
      timer: setTimeout(() => {
        this.pending = undefined
        const current = this.read()
        if (current !== undefined && current.open && !current.dragging && !current.fullscreen
          && JSON.stringify([
            current.target,
            current.width,
            current.requestedWidth,
            current.availableWidth,
            current.options,
          ]) === signature) {
          this.armed = false
          this.enter(target)
        }
        else {
          this.sample()
        }
      }, value.options.autoFullViewDelayMs),
    }
  }

  /** Cancel pending work before the owning surface disappears. */
  dispose(): void {
    this.cancel()
  }

  private cancel(): void {
    if (this.pending !== undefined)
      clearTimeout(this.pending.timer)
    this.pending = undefined
  }
}
