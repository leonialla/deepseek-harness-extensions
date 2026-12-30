/**
 * Read the application language maintained by Harness on the document element.
 * @returns Active BCP 47 language, or the environment default outside a document.
 */
export function displayLocale(): string | undefined {
  return typeof document === 'undefined'
    ? undefined
    : document.documentElement.lang || undefined
}

/** @returns The active language's decimal separator for exact decimal strings. */
export function decimalSeparator(): string {
  return new Intl.NumberFormat(displayLocale()).formatToParts(1.1).find(part => part.type === 'decimal')!.value
}

/**
 * Group an exact decimal string without converting its fractional digits to floating point.
 * @param value Validated decimal amount, with an optional minus sign and a dot separator.
 * @returns Localized grouped integer and the original fractional digits.
 */
export function formatDecimal(value: string): string {
  const [integer = '0', fraction] = value.split('.')
  const whole = BigInt(integer)
  const grouped = new Intl.NumberFormat(displayLocale()).format(whole === 0n && integer.startsWith('-')
    ? -0
    : whole)
  return fraction === undefined
    ? grouped
    : `${grouped}${decimalSeparator()}${fraction}`
}
