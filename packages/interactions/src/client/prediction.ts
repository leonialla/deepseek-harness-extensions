/** Accept a complete next message only into the unchanged empty composer. */
import type { InputActions, InputState } from '@deepseek-ai/dsh-client-ui-conversation/client'
import type { InteractionResult } from '../types.ts'
/** @param input - Exact draft and revision the request used. @param result - Host response. @param read - Current draft reader. @param actions - Revision-guarded input actions. @returns Whether the suffix entered the editor. */
export function acceptPrediction(input: Pick<InputState, 'draft' | 'draftRev' | 'phase'>, result: InteractionResult, read: () => Pick<InputState, 'draft' | 'draftRev' | 'phase'>, actions: Pick<InputActions, 'captureInsertion' | 'insertText'>): boolean {
  const current = read()
  if (input.draft !== '' || current.phase !== 'plain' || current.draft !== input.draft || current.draftRev !== input.draftRev || result.revision !== input.draftRev || (result.suggestion === undefined || result.suggestion === ''))
    return false
  const span = actions.captureInsertion()
  if (span.draftRev !== input.draftRev || span.start !== input.draft.length || span.end !== input.draft.length)
    return false
  return actions.insertText(result.suggestion, span)
}
