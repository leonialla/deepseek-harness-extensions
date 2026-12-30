import type { InteractionRefusal } from '../types.ts'
import type { en } from './locales.ts'
import { remoteErrorOf } from '@deepseek-ai/dsh-typert-protocol'
import { failureCopy } from '@dsh-extensions/ui-compat/client'

const keys = {
  'closing': 'errorClosing',
  'quick-only': 'errorQuickOnly',
  'side-only': 'errorSideOnly',
  'draft-limit': 'errorDraftLimit',
  'model-required': 'errorModelRequired',
  'persistence': 'errorPersistence',
  'read-only': 'errorReadOnly',
} as const satisfies Record<InteractionRefusal, keyof typeof en>

/**
 * Translate expected owner failures while preserving external diagnostics.
 * @param error Failure from the interaction request.
 * @param t Current interaction dictionary.
 * @returns Recovery guidance for a known failure, otherwise its diagnostic.
 */
export function interactionError(error: unknown, t: (key: keyof typeof en) => string): string {
  const failure = remoteErrorOf(error)
  if (failure?.code === 'extension-interactions/refused')
    return t(keys[failure.details.reason])
  if (failure?.code === 'remote-access/denied')
    return t('errorAccessDenied')
  return failureCopy(error).summary
}
