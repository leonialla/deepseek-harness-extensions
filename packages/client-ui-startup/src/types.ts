import type {} from '@deepseek-ai/dsh-client-ui-settings/client'
import type { PropsLocale, PropsRuntime } from '@deepseek-ai/dsh-client-ui-slots/client'
import type { StartupKey } from './client/locales.ts'

/** Introduction presentation without unrelated shell props. */
export interface InkStartupProps {
  complete: () => void
  t: (key: StartupKey) => string
}

/** Complete step props supplied by the public settings coordinator. */
export type StartupStepProps = PropsRuntime<'settings.onboarding'> & PropsLocale<'extensions.startup'>
