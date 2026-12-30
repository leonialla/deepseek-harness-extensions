/** Host-backed appearance preferences for the independent terminal renderer. */
import type { Context } from '@deepseek-ai/cordis'
import type {} from '@deepseek-ai/dsh-settings'
import type { TerminalPalette } from './types.ts'
import z from '@deepseek-ai/schemastery'
import { DEFAULT_TERMINAL_APPEARANCE } from './palette.ts'

const color = (): z<string> => z.string().pattern(/^#[\da-f]{6}$/iu)
function palette(defaults: TerminalPalette): z<Partial<TerminalPalette>, TerminalPalette> {
  return z.object({
    background: color().default(defaults.background),
    foreground: color().default(defaults.foreground),
    cursor: color().default(defaults.cursor),
    cursorAccent: color().default(defaults.cursorAccent),
    selectionBackground: color().default(defaults.selectionBackground),
    selectionInactiveBackground: color().default(defaults.selectionInactiveBackground),
    black: color().default(defaults.black),
    red: color().default(defaults.red),
    green: color().default(defaults.green),
    yellow: color().default(defaults.yellow),
    blue: color().default(defaults.blue),
    magenta: color().default(defaults.magenta),
    cyan: color().default(defaults.cyan),
    white: color().default(defaults.white),
    brightBlack: color().default(defaults.brightBlack),
    brightRed: color().default(defaults.brightRed),
    brightGreen: color().default(defaults.brightGreen),
    brightYellow: color().default(defaults.brightYellow),
    brightBlue: color().default(defaults.brightBlue),
    brightMagenta: color().default(defaults.brightMagenta),
    brightCyan: color().default(defaults.brightCyan),
    brightWhite: color().default(defaults.brightWhite),
  })
}

/** Configurable ANSI colors, selection fills and SGR bold behavior. */
export const Config = z.object({
  palette: z.object({
    light: palette(DEFAULT_TERMINAL_APPEARANCE.palette.light).default(DEFAULT_TERMINAL_APPEARANCE.palette.light),
    dark: palette(DEFAULT_TERMINAL_APPEARANCE.palette.dark).default(DEFAULT_TERMINAL_APPEARANCE.palette.dark),
  }).default(DEFAULT_TERMINAL_APPEARANCE.palette).volatile(),
  fontWeightBold: z.union([
    'inherit',
    'normal',
    'bold',
    z.number().step(1).min(1).max(1000),
  ]).default(DEFAULT_TERMINAL_APPEARANCE.fontWeightBold).volatile(),
  drawBoldTextInBrightColors: z.boolean().default(DEFAULT_TERMINAL_APPEARANCE.drawBoldTextInBrightColors).volatile(),
  minimumContrastRatio: z.number().min(1).max(21).default(DEFAULT_TERMINAL_APPEARANCE.minimumContrastRatio).volatile(),
})

/** @param ctx Owning Host scope. */
export function apply(ctx: Context): void {
  ctx.inject(['settings'], (child) => {
    child.effect(() => child.settings.configure({ auto: false }, ctx.fiber))
  })
}
