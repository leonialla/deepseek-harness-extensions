import type {} from '@deepseek-ai/dsh-client-ui-agent-preset/client'
import type { InjectFace, PropsLocale, PropsRuntime } from '@deepseek-ai/dsh-client-ui-slots/client'
import type { SecurityProxyInjected } from './SecurityProxySection.tsx'
import { IconWarningOutlineRegular } from '@deepseek-ai/dsh-client-ui-primitives/client'
import { Switch } from '@dsh-extensions/ui-compat/client'
/** Persistent mode-scoped reminder controlled by the saved warning preference. @module */
import { useEffect } from 'react'
import css from './SecurityProxyBanner.module.css'

type Props = PropsRuntime<'conversation.mode.notice'> & PropsLocale<'settings.securityProxy'>
  & InjectFace<Pick<SecurityProxyInjected, 'hooks' | 'load' | 'configure'>>

/**
 * @param props - Current mode and saved proxy state. @returns The warning while security mode has no dedicated proxy.
 * @param props.modeId - Selected agent preset.
 * @param props.useSecurityProxy - Read the proxy settings state.
 * @param props.load - Refresh saved settings.
 * @param props.configure - Save proxy settings.
 * @param props.t - Localized labels.
 */
export function SecurityProxyBanner(props: Props): import('react').ReactNode {
  const { modeId, useSecurityProxy, load, configure, t } = props

  const view = useSecurityProxy(value => value)
  useEffect(() => {
    if (modeId === 'security')
      load()
  }, [modeId, load])
  const settings = view.state?.settings
  if (modeId !== 'security' || settings === undefined || settings.enabled || !settings.warnWhenDisabled)
    return null
  return (
    <div className={css.banner} role="status">
      <IconWarningOutlineRegular size={18} className={css.icon} />
      <div className={css.copy}>
        <span className={css.title}>{t('securityProxy.bannerTitle')}</span>
        <span className={css.hint}>
          {t(view.feedback?.code === 'saveFailed'
            ? 'securityProxy.saveFailed'
            : 'securityProxy.bannerHint')}
        </span>
      </div>
      <label className={css.preference}>
        <span>{t('securityProxy.bannerPreference')}</span>
        <Switch
          checked
          disabled={view.saving}
          label={t('securityProxy.bannerPreference')}
          onChange={() => {
            void configure({ warnWhenDisabled: false })
          }}
        />
      </label>
    </div>
  )
}
