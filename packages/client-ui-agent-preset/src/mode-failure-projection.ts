/** Latest turn outcome used by the Session mode stripe, including cold history. */
import type { ProjectionDefinition } from '@deepseek-ai/dsh-session-projection'
import type {} from './types.ts'
import { z } from 'zod'

/** Replay existing outcome events into a bounded, list-visible value. */
export const modeFailureProjection = {
  key: 'extensionModeFailure',
  stateVersion: 1,
  stateSchema: z.boolean(),
  init: () => false,
  apply: (state, event) => event.type === 'turn/end'
    ? event.data.reason.kind === 'error'
    : state,
  wire: {
    viewSchema: z.boolean(),
    view: state => state,
  },
} satisfies ProjectionDefinition<'extensionModeFailure', boolean>
