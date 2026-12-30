/** File artwork and navigation are enhanced by the Client plugin. */
import z from '@deepseek-ai/schemastery'
import { FULL_VIEW_DEFAULTS } from './types.ts'

/** Automatic entry waits for a stable size after dragging and respects available content width. */
export const Config = z.object({
  autoFullViewWidth: z.number().min(0).default(FULL_VIEW_DEFAULTS.autoFullViewWidth).volatile(),
  autoFullViewRatio: z.number().min(0.5).max(1).default(FULL_VIEW_DEFAULTS.autoFullViewRatio).volatile(),
  autoFullViewDelayMs: z.number().min(0).default(FULL_VIEW_DEFAULTS.autoFullViewDelayMs).volatile(),
  autoFullViewHysteresis: z.number().min(0).default(FULL_VIEW_DEFAULTS.autoFullViewHysteresis).volatile(),
  fullViewTransitionMs: z.number().min(0).default(FULL_VIEW_DEFAULTS.fullViewTransitionMs).volatile(),
})

/** Client-only behavior uses the Host-validated preference. */
export function apply(): void {}
