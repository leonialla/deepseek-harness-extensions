import type { ConfigFormSnapshot } from '@deepseek-ai/dsh-client-ui-settings/client'
import type { AgentPresetSectionProps, CurrentModeState } from '../src/client/AgentPresetSection.tsx'
import type { AgentPresetSectionState } from '../src/client/section-store.ts'
import type { ModeSettings } from '../src/types.ts'
import { createSnapshotStore } from '@deepseek-ai/dsh-client-store'
import { bindSnapshotSelector, makeTranslate } from '@deepseek-ai/dsh-client-test-runtime'
import { cleanup, fireEvent, render, within } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { AgentPresetSection } from '../src/client/AgentPresetSection.tsx'
import { en } from '../src/client/locales.ts'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

it('keeps secondary mode actions in a dismissible menu and preserves the action target', () => {
  vi.stubGlobal('ResizeObserver', class { observe(): void {} unobserve(): void {} disconnect(): void {} })
  const state = createSnapshotStore<AgentPresetSectionState>({
    status: 'ready',
    error: null,
    saving: false,
    view: null,
    rows: [
      { id: 'standard', isDefault: true },
      { id: 'security', isDefault: false },
    ],
  })
  const policy = createSnapshotStore<ConfigFormSnapshot<ModeSettings>>({
    status: 'ready',
    value: { modeOrder: [] },
    base: undefined,
    user: undefined,
    revision: 1,
    writable: true,
  })
  const makeDefault = vi.fn(async () => {})
  const viewPreset = vi.fn(async () => {})
  const props: AgentPresetSectionProps = {
    close: vi.fn(),
    t: makeTranslate(en),
    useAgentPresetSection: bindSnapshotSelector(state),
    useCurrentMode: bindSnapshotSelector(createSnapshotStore<CurrentModeState>({ blank: false, busy: false, id: 'standard' })),
    useConfigurableModes: bindSnapshotSelector(createSnapshotStore<readonly string[]>([])),
    useModeSettings: bindSnapshotSelector(policy),
    useDeveloperTools: bindSnapshotSelector(createSnapshotStore(true)),
    load: vi.fn(async () => {}),
    view: viewPreset,
    closeView: vi.fn(),
    makeDefault,
    selectCurrent: vi.fn(async () => {}),
    saveModeOrder: vi.fn(async () => true),
    renderSlot: () => null,
  }
  const view = render(<AgentPresetSection {...props} />)
  expect(view.queryByRole('switch')).toBeNull()
  fireEvent.click(view.getByRole('button', { name: 'Select mode: Security' }))
  expect(props.selectCurrent).toHaveBeenCalledWith('security')
  expect(view.queryByRole('button', { name: en.setDefault })).toBeNull()
  const trigger = view.getByRole('button', { name: 'More actions for Security' })
  fireEvent.click(trigger)
  fireEvent.click(within(view.getByRole('menu')).getByRole('menuitem', { name: en.setDefault }))
  expect(makeDefault).toHaveBeenCalledWith('security')
  expect(view.queryByRole('menu')).toBeNull()
  fireEvent.click(trigger)
  fireEvent.keyDown(view.getByRole('menu'), { key: 'Escape' })
  expect(view.queryByRole('menu')).toBeNull()
})
