import { makeTranslate } from '@deepseek-ai/dsh-client-test-runtime'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it } from 'vitest'
import { presetDisplayText } from '../src/client/display.ts'
import { en, zh } from '../src/client/locales.ts'
import { PresetPicker } from '../src/client/PresetPicker.tsx'
import { professionalModes } from '../src/professional-copy.ts'

afterEach(cleanup)
it.each([
  ['en', en],
  ['zh', zh],
] as const)('renders professional names and introductions in %s in the real picker', (_locale, dictionary) => {
  const t = makeTranslate(dictionary)
  render(
    <PresetPicker
      state={{
        current: 'standard',
        options: [
          { id: 'standard' },
          ...Object.entries(professionalModes).map(([id, copy]) => ({ id, name: copy.en.name, description: copy.en.description })),
        ],
        error: null,
        busy: false,
        introduce: false,
      }}
      developerTools
      select={async () => undefined}
      dismissRefusal={() => {}}
      hint="Modes"
      classes={{
        trigger: undefined,
        icon: undefined,
        label: undefined,
        chevron: undefined,
      }}
      label="Modes"
      t={t}
    />,
  )
  fireEvent.click(screen.getByRole('button', { name: 'Modes' }))
  for (const key of [
    'presetSecurityName',
    'presetReverseName',
    'presetWritingName',
    'presetSecurityDescription',
    'presetReverseDescription',
    'presetWritingDescription',
  ] as const) expect(screen.getByText(dictionary[key])).toBeDefined()
  expect(screen.queryByText(dictionary.noDescription)).toBeNull()
  for (const raw of ['security', 'reverse', 'writing'])expect(screen.queryByText(raw, { exact: true })).toBeNull()
})
it('preserves an operator-authored display name and description', () => {
  expect(presetDisplayText({ id: 'writing', name: 'Team writing', description: 'Internal process' }, key => en[key])).toEqual({ name: 'Team writing', description: 'Internal process' })
})
it('uses consistent four-character Chinese names for professional modes', () => {
  expect([zh.presetSecurityName, zh.presetReverseName, zh.presetWritingName]).toEqual([
    '渗透测试',
    '逆向工程',
    '写作模式',
  ])
})
