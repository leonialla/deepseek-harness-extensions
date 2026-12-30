import type { FullViewTabControls, FullViewTabState } from '../types.ts'

/** Presentation-only tabs; native services keep both content trees and all navigation state. */
export class FullViewTabs {
  private state: FullViewTabState | null = null
  constructor(private readonly controls: FullViewTabControls, private readonly publish: (state: FullViewTabState | null) => void) {}

  /** Follow native fullscreen entry, exits, Session changes and externally opened resources. */
  sync(): void {
    const view = this.controls.read()
    if (view.sessionId === undefined || !view.hasWorkspace) {
      this.update(null)
      return
    }
    if (this.state?.sessionId !== view.sessionId) {
      this.update(view.fullscreen
        ? { sessionId: view.sessionId, active: 'workspace' }
        : null)
    }
    else if (this.state.active === 'workspace' && !view.fullscreen) {
      this.update(null)
    }
    else if (this.state.active === 'conversation' && view.expanded) {
      this.update({ sessionId: view.sessionId, active: 'workspace' })
      this.controls.workspace()
    }
  }

  /** @param active - The full-width surface to reveal. */
  select(active: FullViewTabState['active']): void {
    const view = this.controls.read()
    if (this.state === null || view.sessionId !== this.state.sessionId || !view.hasWorkspace) {
      this.sync()
      return
    }
    if (active === this.state.active)
      return
    this.update({ ...this.state, active })
    this.controls[active]()
  }

  /** Restore the ordinary split view through native layout commands. */
  exit(): void {
    const expected = this.state?.sessionId
    this.update(null)
    if (expected !== undefined && this.controls.read().sessionId === expected)
      this.controls.exit()
  }

  private update(next: FullViewTabState | null): void {
    if (this.state?.sessionId === next?.sessionId && this.state?.active === next?.active)
      return
    this.state = next
    this.publish(next)
  }
}
