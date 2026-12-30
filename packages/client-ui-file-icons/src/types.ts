/** File navigation preferences shared by Host and Client. */
import type { Volatile } from '@deepseek-ai/cordis'

/** Full-view trigger and animation preferences in CSS pixels and milliseconds. */
export interface FullViewOptions {
  readonly autoFullViewWidth: number
  readonly autoFullViewRatio: number
  readonly autoFullViewDelayMs: number
  readonly autoFullViewHysteresis: number
  readonly fullViewTransitionMs: number
}

/** Host-validated preferences projected to the browser. */
export type FileNavigationConfig = { readonly [K in keyof FullViewOptions]: Volatile<FullViewOptions[K]> }

/** Defaults can be overridden by the file-icons profile entry. A zero width disables automatic entry. */
export const FULL_VIEW_DEFAULTS: FullViewOptions = {
  autoFullViewWidth: 900,
  autoFullViewRatio: 0.72,
  autoFullViewDelayMs: 180,
  autoFullViewHysteresis: 48,
  fullViewTransitionMs: 220,
}

/** Read-only sidebar facts and validated settings used by the visual coordinator. */
export interface FullViewControls {
  readonly read: () => { readonly target: string | undefined, readonly options: FullViewOptions }
  readonly enter: (expectedTarget: string) => void
}

/** Current rendered dimensions, independent of stored preferred widths. */
export interface FullViewSample {
  readonly target: string | undefined
  readonly width: number
  /** Requested track before the conversation minimum clamps its rendered width. */
  readonly requestedWidth: number
  readonly availableWidth: number
  readonly open: boolean
  readonly fullscreen: boolean
  readonly dragging: boolean
  readonly options: FullViewOptions
}
