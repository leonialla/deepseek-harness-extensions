import z from '@deepseek-ai/schemastery'
import { describe, expect, it } from 'vitest'
import { ThemeSettingsSchema } from '../src/theme-settings.ts'
import { fontFeatureSettings, FontLigaturesSchema, FontWeightSchema, parseFontLigatures, parseFontWeight } from '../src/typography.ts'

const variants = '\'cv01\', \'cv02\', \'cv08\', \'cv11\', \'cv12\', \'cv14\', \'cv18\', \'cv19\', \'cv20\''

describe('font typography settings', () => {
  it('round trips every requested variant and mixed feature values', () => {
    const settings = ThemeSettingsSchema({
      codeFontFamily: 'Fira Code',
      codeFontWeight: 450,
      codeFontLigatures: variants,
      terminalFontLigatures: '"ss01" on, "calt" off, "cv02" 2',
    })
    expect(settings.codeFontWeight).toBe(450)
    expect(settings.codeFontLigatures).toBe(variants)
    expect(fontFeatureSettings(settings.codeFontLigatures)).toBe(variants)
    const saved: Record<string, unknown> = JSON.parse(JSON.stringify(settings)) as Record<string, unknown>
    expect(z.resolve(saved, ThemeSettingsSchema, {})[0]).toEqual(settings)
    expect(fontFeatureSettings(false)).toBe('"liga" off, "calt" off')
    expect(fontFeatureSettings(true)).toBe('"liga" on, "calt" on')
  })
  it.each([
    '',
    'cv01',
    '\'cv001\'',
    '\'cv01\',',
    '\'cv01\' -1',
    '\'cv01\'; color: red',
    'inherit',
    '\'cv01\' yes',
  ])('rejects invalid feature input %s without accepting CSS declarations', (input) => {
    expect(parseFontLigatures(input)).toBeUndefined()
    expect(() => FontLigaturesSchema(input)).toThrow()
  })
  it.each([
    'true',
    'false',
    variants,
    '\'ss01\' on, \'liga\' off, \'cv02\' 2',
  ])('accepts field input %s', (input) => {
    expect(parseFontLigatures(input)).toEqual(input === 'true'
      ? true
      : input === 'false'
        ? false
        : input)
  })
  it.each([1, 450, 1000, 'normal', 'bold'] as const)('accepts weight %s', (weight) => {
    expect(FontWeightSchema(weight)).toBe(weight)
    expect(parseFontWeight(String(weight))).toBe(weight)
  })
  it.each([0, 1001, 1.5, '450x', 'inherit', ''])('rejects weight %s', (weight) => {
    expect(() => z.resolve(weight, FontWeightSchema, {})).toThrow()
    expect(parseFontWeight(String(weight))).toBeUndefined()
  })
  it('loads older settings with ordinary weights and disabled ligatures', () => {
    expect(ThemeSettingsSchema({})).toMatchObject({
      codeFontWeight: 'normal',
      codeFontLigatures: false,
      terminalFontWeight: 'normal',
      terminalFontLigatures: false,
    })
  })
})
