import type { ModeChangeRefusal } from '../types.ts'
import type { AgentPresetSettingsKey } from './locales.ts'
import { remoteErrorOf } from '@deepseek-ai/dsh-typert-protocol'
import { failureCopy } from '@dsh-extensions/ui-compat/client'

const refusalKeys = {
  'busy': 'switchBusy',
  'persistence-failed': 'switchPersistenceFailed',
} as const satisfies Record<ModeChangeRefusal, AgentPresetSettingsKey>

/**
 * Translate mode-owner refusals without depending on the Host diagnostic language.
 * @param error Failure returned by the mode-change request.
 * @param t Active mode dictionary.
 * @returns Localized recovery guidance, or the diagnostic for an unclassified failure.
 */
export function modeSelectionError(error: unknown, t: (key: AgentPresetSettingsKey) => string): string {
  const failure = remoteErrorOf(error)
  if (failure?.code === 'extension-modes/refused')
    return t(refusalKeys[failure.details.reason])
  if (failure?.code === 'remote-access/denied')
    return t('switchAccessDenied')
  return failureCopy(error).summary
}
