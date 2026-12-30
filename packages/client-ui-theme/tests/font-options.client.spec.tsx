import type { PropsStore } from '@deepseek-ai/dsh-client-ui-slots/client'
import type { createFontRowStore, FontRowState } from '../src/client/settings-store.ts'
import { makeTranslate } from '@deepseek-ai/dsh-client-test-runtime'
import { cleanup, fireEvent, render } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { FontOptionsRow } from '../src/client/FontOptionsRow.tsx'
import { en } from '../src/client/locales.ts'
import { DEFAULT_FONT_TYPOGRAPHY } from '../src/typography.ts'

afterEach(cleanup)

it('shows family and weight together and keeps ligatures behind the arrow', () => {
  const state: FontRowState = {
    fontFamilyOptions: ['JetBrains Mono', 'Input'],
    fontFamilies: { text: '', code: '"Input"', terminal: '' },
    fontSizes: { text: 14, code: 12, terminal: 14 },
    typography: { ...DEFAULT_FONT_TYPOGRAPHY, codeFontWeight: 450 },
    revision: 1,
  }
  const useStore: PropsStore<ReturnType<typeof createFontRowStore>>['useStore'] = select => select(state)
  const setFontFamily = vi.fn()
  const setFontWeight = vi.fn()
  const setFontLigatures = vi.fn()
  const view = render(<FontOptionsRow t={makeTranslate(en)} useStore={useStore} role="code" setFontFamily={setFontFamily} setFontWeight={setFontWeight} setFontLigatures={setFontLigatures} />)
  expect(view.queryByRole('textbox')).toBeNull()
  expect(view.getByRole('button', { name: en['fontWeight.code.title'] }).textContent).toContain('450')
  fireEvent.click(view.getByRole('button', { name: en['fontFamily.code.title'] }))
  fireEvent.click(view.getByRole('menuitem', { name: 'JetBrains Mono' }))
  expect(setFontFamily).toHaveBeenCalledWith('"JetBrains Mono"')
  fireEvent.click(view.getByRole('button', { name: en['fontWeight.code.title'] }))
  fireEvent.click(view.getByRole('menuitem', { name: en['font.weight.300'] }))
  expect(setFontWeight).toHaveBeenCalledWith('code', 300)
  fireEvent.click(view.getByRole('button', { name: en['fontLigatures.code.title'] }))
  expect(view.getByRole('textbox', { name: en['fontLigatures.code.title'] })).toBeDefined()
  expect(view.queryByText(en['fontLigatures.description'])).toBeNull()
  fireEvent.click(view.getByRole('button', { name: en['fontLigatures.code.title'] }))
  expect(view.queryByRole('textbox')).toBeNull()
})
