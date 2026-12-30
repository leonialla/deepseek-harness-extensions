import type { SessionListState } from '@deepseek-ai/dsh-api-session-controller/client'
import type { SessionId } from '@deepseek-ai/dsh-session/types'
import { createSnapshotStore } from '@deepseek-ai/dsh-client-store'
import { bindSnapshotSelector, makeTranslate } from '@deepseek-ai/dsh-client-test-runtime'
import { act, cleanup, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { en } from '../src/client/locales.ts'
import { sessionColorMode, SessionModeColor } from '../src/client/SessionModeColor.tsx'

const id = 'row' as SessionId
function catalog(mode = 'standard'): SessionListState {
  return {
    ids: [id],
    byId: {
      [id]: {
        id,
        displayTitle: 'Row',
        blank: false,
        running: false,
        retainedBy: {},
        updatedAt: 1,
        projectionValues: { agentPreset: mode },
      },
    },
    projectionsBySession: {},
    phase: 'ready',
  }
}
afterEach(cleanup)

it.each([
  'standard',
  'security',
  'reverse',
  'writing',
] as const)('colors %s from cold catalog metadata without Session activation', (mode) => {
  expect(sessionColorMode(catalog(mode), id)).toBe(mode)
})

it('keeps missing, blank, unknown, failed and unreadable rows neutral', () => {
  expect(sessionColorMode(catalog('custom'), id)).toBeUndefined()
  expect(sessionColorMode({
    ...catalog(),
    byId: {},
  }, id)).toBeUndefined()
  const blank = catalog()
  blank.byId[id]!.blank = true
  expect(sessionColorMode(blank, id)).toBeUndefined()
  const failed = catalog()
  failed.byId[id]!.projectionValues = { agentPreset: 'writing', extensionModeFailure: true }
  expect(sessionColorMode(failed, id)).toBeUndefined()
  const unreadable = catalog()
  unreadable.projectionsBySession = {
    [id]: {
      values: { agentPreset: 'security' },
      state: 'error',
      error: null,
    },
  }
  expect(sessionColorMode(unreadable, id)).toBeUndefined()
})

it('follows live catalog changes and prefers the attached projection over the saved summary', () => {
  const state = createSnapshotStore(catalog())
  render(<SessionModeColor sessionId={id} useSessions={bindSnapshotSelector(state)} refreshMode={vi.fn(async () => {})} t={makeTranslate(en)} />)
  expect(screen.getByRole('img', { name: en.presetStandardName })).toBeDefined()
  const live = catalog()
  live.projectionsBySession = {
    [id]: {
      values: { agentPreset: 'writing' },
      state: 'ready',
      error: null,
    },
  }
  act(() => state.set(live))
  expect(screen.queryByRole('img', { name: en.presetStandardName })).toBeNull()
  expect(screen.getByRole('img', { name: en.presetWritingName })).toBeDefined()
  act(() => state.set(catalog('custom')))
  expect(screen.queryByRole('img')).toBeNull()
})

it('reads a visible cold row once, then leaves failed reads neutral without retry loops', async () => {
  const state = createSnapshotStore(catalog())
  const refreshMode = vi.fn(async () => {
    const next = catalog()
    next.projectionsBySession = {
      [id]: { values: {}, state: 'error', error: null },
    }
    state.set(next)
  })
  await act(async () => {
    render(<SessionModeColor sessionId={id} useSessions={bindSnapshotSelector(state)} refreshMode={refreshMode} t={makeTranslate(en)} />)
  })
  expect(refreshMode).toHaveBeenCalledExactlyOnceWith(id)
  expect(screen.queryByRole('img')).toBeNull()
})
