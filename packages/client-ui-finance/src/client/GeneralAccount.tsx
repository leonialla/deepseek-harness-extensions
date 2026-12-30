import type { Context } from '@deepseek-ai/cordis'
import type { AccountSectionInjected, AccountSectionProps } from '@deepseek-ai/dsh-client-ui-settings-account/client'
import type {} from '@deepseek-ai/dsh-client-ui-settings-general/client'
import type { InjectFace, PropsLocale, PropsRuntime, StoredEntry } from '@deepseek-ai/dsh-client-ui-slots/client'
import type { ComponentType, ReactNode } from 'react'
import { closeTopModal } from '@deepseek-ai/dsh-client-ui-primitives/client'
import { useLayoutEffect } from 'react'
import css from './GeneralAccount.module.css'

type GroupProps = PropsRuntime<'settings.general.group'> & PropsLocale<'settings.account'> & InjectFace<AccountSectionInjected>

/** Keep account deep links working while removing the redundant navigation destination. */
export function AccountNavigationBridge({ active, openGeneral }: Pick<PropsRuntime<'settings.section.icon'>, 'active'> & { openGeneral: () => void }): ReactNode {
  useLayoutEffect(() => {
    if (active)
      openGeneral()
  }, [active, openGeneral])
  return <span data-general-account-navigation className={css.navigation} />
}

/** Reuse the native account component and its owned operations; never create another account stream. */
export function registerGeneralAccount(ctx: Context): void {
  ctx.inject(['settingsNavigation'], (scope) => {
    const openGeneral = (): void => {
      scope.settingsNavigation.open({ section: 'general' })
    }
    scope.slots.inject('settings.section.icon', () => scope.slots.register({
      name: 'settings.section.icon',
      id: 'account',
      order: -100,
      inject: () => ({ openGeneral }),
    }, AccountNavigationBridge))
    scope.slots.inject('settings.general.group', () => {
      let current: StoredEntry | undefined
      let dispose: (() => void) | undefined
      const reconcile = (): void => {
        const account = scope.slots.entries('settings.section').find(entry => entry.options.id === 'account')
        if (account === current)
          return
        dispose?.()
        dispose = undefined
        current = account
        if (account === undefined || typeof account.component !== 'function' || account.inject === undefined)
          return
        const Account = account.component as ComponentType<AccountSectionProps>
        const inject = account.inject
        dispose = scope.slots.register({
          name: 'settings.general.group',
          id: 'account-summary',
          order: -100,
          locale: 'settings.account',
          label: account.options.label ?? (() => scope.locale.bind('settings.account')('nav')),
          inject: (): AccountSectionInjected => {
            const face: unknown = Reflect.apply(inject, undefined, [])
            return face as AccountSectionInjected
          },
        }, (props: GroupProps) => (
          <div className={css.summary} data-general-account>
            <Account {...props} close={() => { closeTopModal(document) }} />
          </div>
        ))
      }
      reconcile()
      const stop = scope.slots.subscribe('settings.section', reconcile)
      return () => {
        stop()
        dispose?.()
      }
    })
  })
}
