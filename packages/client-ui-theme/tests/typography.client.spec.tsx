import type { PropsStore } from '@deepseek-ai/dsh-client-ui-slots/client'
import type { createFontRowStore, FontRowState } from '../src/client/settings-store.ts'
import type { ThemeSettings } from '../src/theme-settings.ts'
import { Context } from '@deepseek-ai/cordis'
import { makeTranslate, stubConfigForm } from '@deepseek-ai/dsh-client-test-runtime'
import { cleanup, fireEvent, render } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { installCodeTypography } from '../src/client/code-typography.ts'
import { ThemeRuntime } from '../src/client/index.ts'
import { en } from '../src/client/locales.ts'
import { TypographyRows } from '../src/client/TypographyRows.tsx'
import { ThemeSettingsSchema } from '../src/theme-settings.ts'
import { DEFAULT_FONT_TYPOGRAPHY } from '../src/typography.ts'

const variants = '\'cv01\', \'cv02\', \'cv08\', \'cv11\', \'cv12\', \'cv14\', \'cv18\', \'cv19\', \'cv20\''
afterEach(cleanup)

it('persists independent code/terminal settings and presents code CSS without losing feature tags', async () => {
  const ctx = new Context()
  const host = stubConfigForm<ThemeSettings>()
  const theme = new ThemeRuntime(ctx, host.scope)
  installCodeTypography(ctx, theme)
  theme.setFontFamily('code', 'Fira Code, monospace')
  theme.setFontWeight('code', 450)
  theme.setFontLigatures('code', variants)
  theme.setFontWeight('terminal', 'bold')
  theme.setFontLigatures('terminal', true)
  expect(host.set).toHaveBeenCalledWith('codeFontWeight', 450)
  expect(host.set).toHaveBeenCalledWith('codeFontLigatures', variants)
  expect(theme.getExtendedTheme()).toMatchObject({
    codeFontWeight: 450,
    codeFontLigatures: variants,
    terminalFontWeight: 'bold',
    terminalFontLigatures: true,
  })
  expect(document.body.style.getPropertyValue('--dsh-code-font-features')).toBe(variants)
  expect(document.body.style.getPropertyValue('--dsh-code-font-weight')).toBe('450')
  expect(theme.getTheme().fontFamilies.code).toBe('"Fira Code", monospace')
  await ctx.fiber.dispose()
  expect(document.body.style.getPropertyValue('--dsh-code-font-features')).toBe('')
})

it('adopts externally changed feature lists without writing them back', async () => {
  const ctx = new Context()
  const host = stubConfigForm<ThemeSettings>()
  host.publish({
    status: 'ready',
    value: ThemeSettingsSchema({ codeFontLigatures: variants, terminalFontWeight: 600 }),
    revision: 1,
    writable: true,
  })
  const theme = new ThemeRuntime(ctx, host.scope)
  expect(theme.getExtendedTheme()).toMatchObject({ codeFontLigatures: variants, terminalFontWeight: 600 })
  expect(host.set).not.toHaveBeenCalled()
  await ctx.fiber.dispose()
})

it('retains invalid drafts, accepts the complete feature list and clears errors on external changes', () => {
  let state: FontRowState = {
    fontFamilyOptions: [],
    fontSizes: { text: 14, code: 12, terminal: 14 },
    fontFamilies: { text: '', code: '', terminal: '' },
    typography: DEFAULT_FONT_TYPOGRAPHY,
    revision: 0,
  }
  const useStore: PropsStore<ReturnType<typeof createFontRowStore>>['useStore'] = select => select(state)
  const setFontWeight = vi.fn()
  const setFontLigatures = vi.fn()
  const props = {
    t: makeTranslate(en),
    useStore,
    role: 'code' as const,
    setFontWeight,
    setFontLigatures,
  }
  const view = render(<TypographyRows {...props} showWeight />)
  const weight = view.getByRole('textbox', { name: en['fontWeight.code.title'] })
  fireEvent.change(weight, {
    target: { value: '1001' },
  })
  fireEvent.blur(weight)
  expect(weight.getAttribute('aria-invalid')).toBe('true')
  expect(setFontWeight).not.toHaveBeenCalled()
  state = {
    ...state,
    typography: { ...state.typography, codeFontWeight: 450 },
  }
  view.rerender(<TypographyRows {...props} showWeight />)
  expect(view.queryByRole('alert')).toBeNull()
  const features = view.getByRole('textbox', { name: en['fontLigatures.code.title'] })
  fireEvent.change(features, {
    target: { value: variants },
  })
  fireEvent.blur(features)
  expect(setFontLigatures).toHaveBeenCalledWith('code', variants)
  fireEvent.change(features, {
    target: { value: '\'cv01\',' },
  })
  fireEvent.blur(features)
  expect(features.getAttribute('aria-invalid')).toBe('true')
  expect(view.getByRole('alert').textContent).toBe(en['fontLigatures.invalid'])
})
