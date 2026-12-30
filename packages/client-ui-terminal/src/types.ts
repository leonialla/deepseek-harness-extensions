/** Terminal colors and emphasis configured by the independent provider. */
export interface TerminalPalette {
  background: string
  foreground: string
  cursor: string
  cursorAccent: string
  selectionBackground: string
  selectionInactiveBackground: string
  black: string
  red: string
  green: string
  yellow: string
  blue: string
  magenta: string
  cyan: string
  white: string
  brightBlack: string
  brightRed: string
  brightGreen: string
  brightYellow: string
  brightBlue: string
  brightMagenta: string
  brightCyan: string
  brightWhite: string
}

/** Host-backed defaults; application OSC colors remain authoritative until reset. */
export interface TerminalAppearance {
  palette: { light: TerminalPalette, dark: TerminalPalette }
  fontWeightBold: 'inherit' | 'normal' | 'bold' | number
  drawBoldTextInBrightColors: boolean
  minimumContrastRatio: number
}
