import type { CurrentModeState } from '../src/client/AgentPresetSection.tsx'
import type { ModeNoticesProps } from '../src/client/types.ts'
import { SessionId } from '@deepseek-ai/dsh-session/types'
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, expect, it } from 'vitest'
import { ModeNotices } from '../src/client/ModeNotices.tsx'

afterEach(cleanup)

function props(mode: CurrentModeState, session = 'main'): ModeNoticesProps {
  return {
    sessionId: SessionId(session),
    useActiveMode: selector => selector(mode),
    renderSlot: (_name, owner) => (
      <div role="status">
        {'modeId' in owner
          ? String(owner.modeId)
          : ''}
      </div>
    ),
  }
}

it('renders the active main-conversation mode through the mode-owned notice slot', () => {
  const view = render(
    <ModeNotices {...props({
      id: 'security',
      sessionId: 'main',
      blank: false,
      busy: false,
    })}
    />,
  )
  expect(screen.getByRole('status').textContent).toBe('security')
  view.rerender(
    <ModeNotices {...props({
      id: 'reverse',
      sessionId: 'main',
      blank: false,
      busy: false,
    })}
    />,
  )
  expect(screen.getByRole('status').textContent).toBe('reverse')
})

it('does not leak the main mode into side conversations or render an unresolved mode', () => {
  const view = render(
    <ModeNotices {...props({
      id: 'security',
      sessionId: 'main',
      blank: false,
      busy: false,
    }, 'aside')}
    />,
  )
  expect(screen.queryByRole('status')).toBeNull()
  view.rerender(<ModeNotices {...props({ sessionId: 'main', blank: true, busy: false })} />)
  expect(screen.queryByRole('status')).toBeNull()
})
