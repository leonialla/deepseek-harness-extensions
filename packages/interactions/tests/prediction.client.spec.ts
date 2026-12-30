import { SessionId } from '@deepseek-ai/dsh-session'
import { expect, it, vi } from 'vitest'
import { acceptPrediction } from '../src/client/prediction.ts'

it('accepts a complete next message only into the unchanged empty composer', () => {
  const input = { draft: '', draftRev: 3, phase: 'plain' as const }
  const result = {
    sessionId: SessionId('main'),
    suggestion: 'Please continue.',
    revision: 3,
  }
  const actions = {
    captureInsertion: () => ({ start: 0, end: 0, draftRev: 3 }),
    insertText: vi.fn(() => true),
  }
  expect(acceptPrediction(input, result, () => input, actions)).toBe(true)
  expect(actions.insertText).toHaveBeenCalledWith('Please continue.', { start: 0, end: 0, draftRev: 3 })
  for (const current of [
    { ...input, draft: 'New' },
    { ...input, draftRev: 4 },
    { ...input, phase: 'sending' as const },
  ]) expect(acceptPrediction(input, result, () => current, actions)).toBe(false)
  expect(acceptPrediction(input, { ...result, revision: 2 }, () => input, actions)).toBe(false)
  expect(acceptPrediction(input, result, () => input, {
    ...actions,
    captureInsertion: () => ({ start: 1, end: 1, draftRev: 3 }),
  })).toBe(false)
  const typed = { ...input, draft: '为什么针对' }
  expect(acceptPrediction(typed, result, () => typed, actions)).toBe(false)
  expect(actions.insertText).toHaveBeenCalledTimes(1)
})
