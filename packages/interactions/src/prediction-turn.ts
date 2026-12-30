/** Reconstruct the latest successful reply boundary entirely from the Session log. */
import type { SessionEvent } from '@deepseek-ai/dsh-session'
import type { ProjectionDefinition } from '@deepseek-ai/dsh-session-projection'
import type {} from './types.ts'
import { z } from 'zod'

/** @param state Previous successful boundary. @param event Committed Session event. @returns Boundary eligible for an empty-draft follow-up, or null while another turn is pending. */
export function predictionTurn(state: number | null, event: SessionEvent): number | null {
  if (event.type === 'turn/start' || (event.type === 'user/message' && event.surfaceOp === 'append' && event.data.source.kind === 'user'))
    return null
  if (event.type === 'turn/end') {
    return event.data.reason.kind === 'completed'
      ? event.seq
      : null
  }
  return state
}

/** Public client view ignores prediction audit records, so a suggestion never triggers another prediction. */
export const predictionTurnProjection = {
  key: 'extensionInputPredictionTurn',
  stateVersion: 1,
  stateSchema: z.number().int().nonnegative().nullable(),
  init: () => null,
  apply: predictionTurn,
  wire: {
    viewSchema: z.number().int().nonnegative().nullable(),
    view: state => state,
  },
} satisfies ProjectionDefinition<'extensionInputPredictionTurn', number | null>
