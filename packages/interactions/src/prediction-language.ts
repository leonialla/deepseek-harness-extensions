/** Languages supported by the interaction request codec and prediction instructions. */
export const interactionLocales = [
  'en',
  'zh',
  'ja',
  'es',
  'fr',
  'de',
  'ru',
  'pt',
] as const

/** One supported application language, independent of the browser preference. */
export type InteractionLocale = typeof interactionLocales[number]

/**
 * Resolve an application language or regional variant for the prediction request.
 * @param locale Active application locale.
 * @returns Supported base language, or English for a third-party language pack.
 */
export function resolveInteractionLocale(locale: string): InteractionLocale {
  const base = locale.toLowerCase().split('-')[0]
  return interactionLocales.find(value => value === base) ?? 'en'
}

/**
 * Keep a recognizable draft language; otherwise use the explicit application preference.
 * @param draft Unsent natural-language text.
 * @param preferred Application language, when provided by a composer.
 * @returns Exact language instruction persisted with the auxiliary model request.
 */
export function predictionLanguageInstruction(draft: string, preferred?: InteractionLocale): string {
  const language = /[\p{Script=Hiragana}\p{Script=Katakana}]/u.test(draft)
    ? 'ja'
    : /\p{Script=Cyrillic}/u.test(draft)
      ? 'ru'
      : /\p{Script=Han}/u.test(draft)
        ? preferred === 'ja'
          ? 'ja'
          : 'zh'
        : /[A-Za-z]/u.test(draft)
          ? preferred !== undefined && !['zh', 'ja', 'ru'].includes(preferred)
            ? preferred
            : 'en'
          : preferred ?? 'zh'
  const names: Record<InteractionLocale, string> = {
    en: 'English',
    zh: 'Simplified Chinese',
    ja: 'Japanese',
    es: 'Spanish',
    fr: 'French',
    de: 'German',
    ru: 'Russian',
    pt: 'Portuguese',
  }
  return ` Write the suggestion in ${names[language]}.`
}
