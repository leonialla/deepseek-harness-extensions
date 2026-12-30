/** Localized failure summaries keep transport and provider diagnostics explicitly separate. */
import type { ReactNode } from 'react'
import { useId, useState } from 'react'
import * as dictionaries from './error-locales.ts'
import css from './Failure.module.css'
import { displayLocale } from './locale.ts'

const messageKeys = {
  'remote-access/denied': 'denied',
  'settings/conflict': 'conflict',
  'settings/rejected': 'invalid',
  'gateway/bad-request': 'invalid',
  'gateway/invocation-unavailable': 'unavailable',
  'gateway/connection-lost': 'disconnected',
  'gateway/disconnected': 'disconnected',
  'gateway/unconfirmed': 'unconfirmed',
} as const satisfies Record<string, keyof typeof dictionaries.en>

/** @returns Copy for the application's active language; region variants use their language peer. */
function copy(): typeof dictionaries.en {
  const language = displayLocale()?.toLowerCase().split(/[-_]/u)[0] ?? 'en'
  return Object.hasOwn(dictionaries, language)
    ? dictionaries[language as keyof typeof dictionaries]
    : dictionaries.en
}

/**
 * Classify failures by protocol code without matching English diagnostics.
 * @param error Failure object or diagnostic string supplied by an operation.
 * @returns Localized recovery summary and the original diagnostic, when present.
 */
export function failureCopy(error: unknown): { summary: string, diagnostic: string, detailsLabel: string, hideLabel: string } {
  const messages = copy()
  const code = typeof error === 'object' && error !== null && 'code' in error && typeof error.code === 'string'
    ? error.code
    : ''
  const key = Object.hasOwn(messageKeys, code)
    ? messageKeys[code as keyof typeof messageKeys]
    : 'failed'
  const detail = typeof error === 'object' && error !== null && 'message' in error && typeof error.message === 'string'
    ? error.message
    : typeof error === 'string'
      ? error
      : ''
  return {
    summary: messages[key],
    diagnostic: code === ''
      ? detail
      : `${code}${detail === ''
        ? ''
        : `: ${detail}`}`,
    detailsLabel: messages.diagnostic,
    hideLabel: messages.hideDiagnostic,
  }
}

/**
 * Report a failure with localized copy and opt-in, untranslated technical details.
 * @param props Failure and optional domain-owned localized summary.
 * @param props.error Failure object or original diagnostic.
 * @param props.summary Domain-owned localized recovery guidance.
 * @returns Inline-safe summary, accessible disclosure button and original diagnostic text.
 */
export function ErrorText(props: { error: unknown, summary?: string | undefined }): ReactNode {
  const [expanded, setExpanded] = useState(false)
  const id = useId()
  const copy = failureCopy(props.error)
  return (
    <span className={css.failure}>
      <span>{props.summary ?? copy.summary}</span>
      {copy.diagnostic === ''
        ? null
        : (
            <>
              {' '}
              <button className={css.toggle} type="button" aria-expanded={expanded} aria-controls={id} onClick={() => setExpanded(value => !value)}>
                {expanded ? copy.hideLabel : copy.detailsLabel}
              </button>
              <span id={id} hidden={!expanded} className={css.diagnostic} lang="" translate="no">{copy.diagnostic}</span>
            </>
          )}
    </span>
  )
}
