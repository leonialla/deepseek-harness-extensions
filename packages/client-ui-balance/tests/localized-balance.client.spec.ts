import { afterEach, expect, it } from 'vitest'
import { formatBalance, formatBalanceDetail, splitSubCent } from '../src/client/formatBalance.ts'
import { amountNumber, formatRolling } from '../src/client/rolling-amount.ts'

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
])('keeps precision, parsing and animation consistent in %s', (locale) => {
  document.documentElement.lang = locale
  const number = new Intl.NumberFormat(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(1234.56)
  expect(formatBalance('1234.5699', '¥')).toBe(`¥${number}`)
  expect(formatRolling(`¥${number}`, 1234.56)).toBe(`¥${number}`)
  expect(amountNumber(`¥${number}`)).toBe(1234.56)
  expect(amountNumber(`-¥${number}`)).toBe(-1234.56)
  const detailed = formatBalanceDetail('1234.560078', '¥')
  expect(splitSubCent(detailed)).toEqual({ head: `¥${number}`, tail: '0078' })
  expect(amountNumber(`<¥${number}`)).toBeUndefined()
})
