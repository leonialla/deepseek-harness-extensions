import { SessionId } from '@deepseek-ai/dsh-session'
import { expect, it, vi } from 'vitest'
import { acceptPrediction } from '../src/client/prediction.ts'

it('accepts a suffix only at the unchanged trailing selection', () => {
  const input = { draft: 'Please', draftRev: 3, phase: 'plain' as const }
  const result = {
    sessionId: SessionId('main'),
    suggestion: ' continue',
    revision: 3,
  }
  const actions = {
    captureInsertion: () => ({ start: 6, end: 6, draftRev: 3 }),
    insertText: vi.fn(() => true),
  }
  expect(acceptPrediction(input, result, () => input, actions)).toBe(true)
  expect(actions.insertText).toHaveBeenCalledWith(' continue', { start: 6, end: 6, draftRev: 3 })
  for (const current of [
    { ...input, draft: 'New' },
    { ...input, draftRev: 4 },
    { ...input, phase: 'sending' as const },
  ]) expect(acceptPrediction(input, result, () => current, actions)).toBe(false)
  expect(acceptPrediction(input, { ...result, revision: 2 }, () => input, actions)).toBe(false)
  expect(acceptPrediction(input, result, () => input, {
    ...actions,
    captureInsertion: () => ({ start: 0, end: 0, draftRev: 3 }),
  })).toBe(false)
  expect(actions.insertText).toHaveBeenCalledTimes(1)
})
