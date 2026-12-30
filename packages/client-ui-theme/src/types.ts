/** CSS weight accepted by code and terminal renderers. */
export type FontWeight = 'normal' | 'bold' | number

/** Toggle ligatures or select a comma-separated set of OpenType features. */
export type FontLigatures = boolean | string

/** Typography preferences shared by settings and renderers. */
export interface FontTypography {
  codeFontWeight: FontWeight
  codeFontLigatures: FontLigatures
  terminalFontWeight: FontWeight
  terminalFontLigatures: FontLigatures
}
