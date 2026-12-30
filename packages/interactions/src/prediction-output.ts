/** Validate one complete next user message before showing ghost text. */
import type { ValidatedPrediction } from './types.ts'
import { z } from 'zod'

const responseSchema = z.strictObject({
  suggestion: z.string().nullable(),
})

/**
 * Reject malformed or unfinished predictions without cutting the output into fragments.
 * @param response - Entire model response, including any formatting whitespace.
 * @returns A complete message or an explicit suppression reason for the audit log.
 */
export function validatePrediction(response: string): ValidatedPrediction {
  let parsed: unknown
  try {
    parsed = JSON.parse(response)
  }
  catch {
    return { suggestion: '', suppression: 'format' }
  }
  const result = responseSchema.safeParse(parsed)
  if (!result.success)
    return { suggestion: '', suppression: 'format' }
  if (result.data.suggestion === null || result.data.suggestion.trim() === '')
    return { suggestion: '', suppression: 'empty' }
  const suggestion = result.data.suggestion.trim()
  if (/[\r\n\u2028\u2029]/u.test(suggestion) || suggestion.includes('\0') || /^(?:```|#{1,6}\s|[-*>]\s|\d+[.)]\s)/u.test(suggestion))
    return { suggestion: '', suppression: 'format' }
  if (!/[.!?。！？]$/u.test(suggestion))
    return { suggestion: '', suppression: 'unfinished' }
  return { suggestion }
}
