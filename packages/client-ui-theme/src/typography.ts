/** Validation and CSS serialization for OpenType typography preferences. */
import type { FontLigatures, FontTypography, FontWeight } from './types.ts'
import z from '@deepseek-ai/schemastery'

/** One or more four-character OpenType tags with optional on/off or integer values. */
export const FONT_FEATURES_PATTERN = /^\s*(?:"[\x20\x21\x23-\x7E]{4}"|'[\x20-\x26\x28-\x7E]{4}')(?:\s+(?:on|off|\d+))?(?:\s*,\s*(?:"[\x20\x21\x23-\x7E]{4}"|'[\x20-\x26\x28-\x7E]{4}')(?:\s+(?:on|off|\d+))?)*\s*$/u

/** Numeric variable-font weights and CSS aliases. */
export const FontWeightSchema: z<FontWeight> = z.union([
  'normal',
  'bold',
  z.number().step(1).min(1).max(1000),
]).default('normal')

/** Browser-independent settings validation; CSS input is never interpolated into stylesheets. */
export const FontLigaturesSchema: z<FontLigatures> = z.union([
  z.boolean(),
  z.string().pattern(FONT_FEATURES_PATTERN),
]).default(false)

/** Defaults preserve ordinary code and terminal rendering. */
export const DEFAULT_FONT_TYPOGRAPHY: Readonly<FontTypography> = Object.freeze({
  codeFontWeight: 'normal',
  codeFontLigatures: false,
  terminalFontWeight: 'normal',
  terminalFontLigatures: false,
})

/** @param value Accepted setting. @returns CSS feature list, including explicit disabled features. */
export function fontFeatureSettings(value: FontLigatures): string {
  return typeof value === 'string'
    ? value
    : value ? '"liga" on, "calt" on' : '"liga" off, "calt" off'
}

/** @param value Field draft. @returns Parsed setting, or undefined for invalid input. */
export function parseFontLigatures(value: string): FontLigatures | undefined {
  const text = value.trim()
  if (text === 'true')
    return true
  if (text === 'false')
    return false
  return FONT_FEATURES_PATTERN.test(text)
    ? text
    : undefined
}

/** @param value Field draft. @returns Parsed CSS weight, or undefined for invalid input. */
export function parseFontWeight(value: string): FontWeight | undefined {
  const text = value.trim()
  if (text === 'normal' || text === 'bold')
    return text
  return /^(?:[1-9]\d{0,2}|1000)$/u.test(text)
    ? Number(text)
    : undefined
}

/** Font menu presets; custom installed families remain accepted through the advanced field. */
export const DEFAULT_FONT_FAMILY_OPTIONS = [
  'JetBrains Mono',
  'Input',
  'Fira Code',
  'SF Mono',
  'Menlo',
  'Monaco',
  'Iosevka',
  'Cascadia Code',
  'Consolas',
  'Monaspace Neon',
] as const
