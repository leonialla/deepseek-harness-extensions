/** Carry explicit original theme preferences into the independent provider without rewriting user YAML. */
import { parse, stringify } from 'yaml'
import { z } from 'zod'

const preferences = z.object({
  preference: z.enum(['light', 'dark', 'system', 'sun']).optional(),
  sunLocation: z.string().optional(),
  fontSize: z.number().finite().optional(),
  codeFontSize: z.number().finite().optional(),
  terminalFontSize: z.number().finite().optional(),
  textFontFamily: z.string().optional(),
  codeFontFamily: z.string().optional(),
  terminalFontFamily: z.string().optional(),
})
function record(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}
/**
 * Append one owned theme override while keeping all existing bytes and explicit extension choices.
 * @param text - Existing profile patch list, possibly empty.
 * @returns Original bytes plus an extension override only when original preferences need carrying forward.
 */
export function themePreferencePatch(text: string): string {
  const document: unknown = parse(text, {
    customTags: [
      {
        tag: 'tag:yaml.org,2002:js',
        resolve: (value: string) => value,
      },
    ],
  })
  if (document === null)
    return text
  if (!Array.isArray(document))
    throw new TypeError('Profile patch must be a YAML list before applying theme preferences')
  if (document.some(row => record(row) && row.id === 'extension-ui-theme'))
    return text
  let source: Record<string, unknown> = {}
  for (const row of document) {
    if (record(row) && row.id === 'ui-theme' && record(row.config)) {
      source = {
        ...source,
        ...row.config,
      }
    }
  }
  const config = preferences.parse(source)
  if (Object.keys(config).length === 0)
    return text
  return `${text}${text.endsWith('\n')
    ? ''
    : '\n'}${stringify([
    { id: 'extension-ui-theme', name: '@dsh-extensions/client-ui-theme', config },
  ])}`
}
