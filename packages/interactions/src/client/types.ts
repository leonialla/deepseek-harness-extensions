/** State retained while the composer waits for a revision-bound suggestion. */
import type { InputState } from '@deepseek-ai/dsh-client-ui-conversation/client'
import type { SessionId } from '@deepseek-ai/dsh-session/types'
import type { InteractionResult } from '../types.ts'

/** A completed request may retain its dock while only matching revisions show its content. */
export type PredictionFeedback = {
  readonly sessionId: SessionId
  readonly input: Pick<InputState, 'draft' | 'draftRev' | 'phase'>
} & (
  | { readonly kind: 'result', readonly result: InteractionResult }
  | { readonly kind: 'error', readonly error: unknown }
)
