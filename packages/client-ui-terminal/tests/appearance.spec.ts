import type { Terminal } from '@xterm/xterm'
import { expect, it, vi } from 'vitest'
import { TerminalTheme } from '../src/client/terminal-theme.ts'
import { Config } from '../src/index.ts'
import { DEFAULT_TERMINAL_APPEARANCE } from '../src/palette.ts'

it('uses quiet selections without replacing ANSI text colors in both schemes', () => {
  const settings = Config({})
  expect(settings.drawBoldTextInBrightColors.get()).toBe(false)
  expect(settings.fontWeightBold.get()).toBe('inherit')
  const terminal: Pick<Terminal, 'options'> & { parser: Pick<Terminal['parser'], 'registerOscHandler'> } = {
    options: { theme: {} },
    parser: {
      registerOscHandler: vi.fn(() => ({
        dispose: vi.fn(),
      })),
    },
  }
  const theme = new TerminalTheme(terminal)
  for (const mode of ['light', 'dark'] as const) {
    const palette = DEFAULT_TERMINAL_APPEARANCE.palette[mode]
    theme.update(palette)
    expect(terminal.options.theme).toMatchObject(palette)
    expect(terminal.options.theme?.selectionForeground).toBeUndefined()
    expect(terminal.options.theme?.selectionBackground).not.toBe(palette.foreground)
  }
  theme.dispose()
})

it('validates overrides and fills omitted light colors from the light palette', () => {
  const settings = Config({
    palette: {
      light: { blue: '#123456' },
    },
  })
  expect(settings.palette.get().light.blue).toBe('#123456')
  expect(settings.palette.get().light.background).toBe('#ffffff')
  expect(() => Config({
    palette: {
      dark: { blue: 'broken' },
    },
  })).toThrow()
  expect(() => Config({ fontWeightBold: 1001 })).toThrow()
  expect(() => Config({ minimumContrastRatio: 22 })).toThrow()
})

it('keeps program-defined OSC colors across scheme changes and restores current defaults on reset', async () => {
  const handlers = new Map<number, (data: string) => boolean | Promise<boolean>>()
  const terminal: Pick<Terminal, 'options'> & { parser: Pick<Terminal['parser'], 'registerOscHandler'> } = {
    options: {},
    parser: {
      registerOscHandler: (code, handler) => {
        handlers.set(code, handler)
        return {
          dispose: () => { handlers.delete(code) },
        }
      },
    },
  }
  const theme = new TerminalTheme(terminal)
  theme.update(DEFAULT_TERMINAL_APPEARANCE.palette.dark)
  await handlers.get(4)?.('4;#123456')
  await handlers.get(10)?.('#abcdef')
  theme.update(DEFAULT_TERMINAL_APPEARANCE.palette.light)
  expect(terminal.options.theme?.blue).toBe('#123456')
  expect(terminal.options.theme?.foreground).toBe('#abcdef')
  await handlers.get(104)?.('4')
  await handlers.get(110)?.('')
  expect(terminal.options.theme?.blue).toBe(DEFAULT_TERMINAL_APPEARANCE.palette.light.blue)
  expect(terminal.options.theme?.foreground).toBe(DEFAULT_TERMINAL_APPEARANCE.palette.light.foreground)
  theme.dispose()
  expect(handlers.size).toBe(0)
})
