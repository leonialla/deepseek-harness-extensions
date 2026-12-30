import type { AgentPresetSectionProps } from '../src/client/AgentPresetSection.tsx'
import { makeTranslate } from '@deepseek-ai/dsh-client-test-runtime'
import { RemoteError } from '@deepseek-ai/dsh-typert-protocol'
import { failureCopy } from '@dsh-extensions/ui-compat/client'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it } from 'vitest'
import { AgentPresetSection } from '../src/client/AgentPresetSection.tsx'
import { de, en, es, fr, ja, pt, ru, zh } from '../src/client/locales.ts'
import { modeSelectionError } from '../src/client/selection-error.ts'

afterEach(cleanup)

it.each([
  ['busy', 'switchBusy'],
  ['persistence-failed', 'switchPersistenceFailed'],
] as const)('translates the structured %s refusal independently of its diagnostic', (reason, key) => {
  const error = new RemoteError('extension-modes/refused', 'Host diagnostic changed', { reason })
  for (const dictionary of [en, zh, ja, es, fr, de, ru, pt])
    expect(modeSelectionError(error, makeTranslate(dictionary))).toBe(dictionary[key])
})

it('translates access refusal and supplies a localized summary for unclassified failures', () => {
  expect(modeSelectionError(new RemoteError('remote-access/denied', 'Denied', { action: 'extensionModes/change', reason: 'no-allow' }), makeTranslate(zh))).toBe(zh.switchAccessDenied)
  expect(modeSelectionError(new Error('Connection closed'), makeTranslate(zh))).toBe(failureCopy(new Error('Connection closed')).summary)
})

it('renders localized recovery guidance on the actual settings page and updates it when the locale changes', async () => {
  const props: AgentPresetSectionProps = {
    close: () => {},
    useAgentPresetSection: selector => selector({
      status: 'ready',
      error: null,
      saving: false,
      view: null,
      rows: [
        { id: 'security', name: 'Security', isDefault: false },
      ],
    }),
    useCurrentMode: selector => selector({ id: 'standard', blank: false, busy: false }),
    useConfigurableModes: selector => selector([]),
    useModeSettings: selector => selector({
      status: 'ready',
      value: { modeOrder: [] },
      base: {},
      user: {},
      revision: 1,
      writable: true,
    }),
    useDeveloperTools: selector => selector(true),
    load: async () => {},
    view: async () => {},
    closeView: () => {},
    makeDefault: async () => {},
    selectCurrent: async () => { throw new RemoteError('extension-modes/refused', 'Host diagnostic changed', { reason: 'busy' }) },
    saveModeOrder: async () => true,
    renderSlot: () => null,
    t: makeTranslate(zh),
  }
  const view = render(<AgentPresetSection {...props} />)
  fireEvent.click(screen.getByRole('button', { name: '选择模式: 渗透测试' }))
  expect((await screen.findByRole('alert')).textContent).toContain(zh.switchBusy)
  for (const dictionary of [en, ja, es, fr, de, ru, pt]) {
    view.rerender(<AgentPresetSection {...props} t={makeTranslate(dictionary)} />)
    expect(screen.getByRole('alert').textContent).toContain(dictionary.switchBusy)
  }
})
