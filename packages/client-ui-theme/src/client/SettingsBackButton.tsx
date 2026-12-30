/** Settings navigation back to the application through the shell's modal owner. */
import type { PropsLocale } from '@deepseek-ai/dsh-client-ui-slots/client'
import { IconChevronLeftOutlineRegular } from '@deepseek-ai/dsh-client-ui-primitives/client'
import css from './SettingsBackButton.module.css'

/**
 * @param props - Localized label and shell-owned close action.
 * @param props.t - Theme dictionary lookup.
 * @param props.backToApp - Close the settings panel through its modal owner.
 * @returns The settings back control.
 */
export function SettingsBackButton({ t, backToApp }: PropsLocale<'extensions.theme'> & { backToApp: () => void }): import('react').ReactNode {
  return (
    <button type="button" className={css.back} onClick={backToApp}>
      <IconChevronLeftOutlineRegular size={16} />
      <span>{t('settings.backToApp')}</span>
    </button>
  )
}
