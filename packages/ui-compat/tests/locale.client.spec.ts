import { afterEach, expect, it } from 'vitest'
import { decimalSeparator, displayLocale, formatDecimal } from '../src/client/locale.ts'

const original = document.documentElement.lang
afterEach(() => {
  document.documentElement.lang = original
})

it.each([
  'en',
  'zh',
  'ja',
  'es',
  'fr',
  'de',
  'ru',
  'pt',
])('uses the selected %s application language rather than the browser setting', (locale) => {
  document.documentElement.lang = locale
  expect(displayLocale()).toBe(locale)
  const formatter = new Intl.NumberFormat(locale)
  const decimal = formatter.formatToParts(1.1).find(part => part.type === 'decimal')!.value
  expect(decimalSeparator()).toBe(decimal)
  expect(formatDecimal('12345678901234567890.001234')).toBe(`${formatter.format(12345678901234567890n)}${decimal}001234`)
  expect(formatDecimal('-0.01')).toBe(`${formatter.format(-0)}${decimal}01`)
})
