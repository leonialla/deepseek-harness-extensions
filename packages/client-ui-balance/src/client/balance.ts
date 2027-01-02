import type { Context } from '@deepseek-ai/cordis'
import type {} from '@deepseek-ai/dsh-client-locale/client'
import type { SnapshotStore } from '@deepseek-ai/dsh-client-store'
import type {} from '@deepseek-ai/dsh-client-ui-settings-account/client'
import type {} from '@dsh-extensions/balance/remote'
import type { BalancePreferences, BalanceRangeSnapshot } from '@dsh-extensions/balance/types'
import type { BalanceViewState } from './balance-controller.ts'
import type { BalanceInjected } from './BalanceView.tsx'
/** Assemble the built-in balance views over one observable controller. */
import { createSnapshotStore } from '@deepseek-ai/dsh-client-store'
import { withRemoteNamespaces } from '@dsh-extensions/core'
import { BalanceController } from './balance-controller.ts'
import { BalanceSettings, BalanceSidebar } from './BalanceView.tsx'
import { accountClientMetadata } from './client-metadata.ts'

/**
 * Bind balance settings and views to the account lifecycle.
 * @param ctx - Account plugin context.
 * @returns A read-only bridge to the active owner's balance history.
 */
export function registerBalance(ctx: Context): {
  history: SnapshotStore<BalanceViewState | undefined>
  range: (from: number, to: number) => Promise<BalanceRangeSnapshot>
  inspectHistory: () => (() => void) | undefined
} {
  const history = createSnapshotStore<BalanceViewState | undefined>(undefined)
  let current: BalanceController | undefined
  withRemoteNamespaces(ctx, ['balance'], (scope) => {
    scope.remoteAccess.whenAccess('balance/get', function* () {
      const form = scope.configForms.get<BalancePreferences>('balance')
      const controller = new BalanceController(form, async (view) => {
        const client = accountClientMetadata(scope.locale.getSnapshot().active, '0.1.0')
        const result = await scope.remote.balance.get(client, view)
        if (!result.ok)
          throw result.error
        return result.value
      }, async (request, view, expectedHistory) => {
        const client = accountClientMetadata(scope.locale.getSnapshot().active, '0.1.0')
        const result = await scope.remote.balance.clear(client, request, view, expectedHistory)
        if (!result.ok)
          throw result.error
        return result.value
      })
      yield scope.effect(() => async () => controller.dispose(), 'account: balance polling')
      yield scope.effect(() => {
        current = controller
        const sync = (): void => {
          history.set(controller.state.getSnapshot())
        }
        sync()
        const stop = controller.state.subscribe(sync)
        return () => {
          stop()
          current = undefined
          history.set(undefined)
        }
      }, 'account: balance history for costs')
      yield scope.on('account-ui/change', (_state, reset) => {
        if (reset)
          controller.invalidate()
      })
      yield scope.effect(() => scope.remote.$on('credentials/reference-updated', controller.invalidate), 'account: balance credential changes')
      yield scope.on('account-ui/refresh', async () => {
        controller.refresh()
        return Promise.resolve()
      })
      const injected = (): BalanceInjected => ({
        hooks: { balance: controller.state, balancePreferences: form },
        inspectHistory: controller.inspectHistory,
        refresh: controller.refresh,
        save: controller.save,
        clear: controller.clear,
        dismissToast: controller.dismissToast,
      })
      yield scope.slots.inject('sidebar.footer.budget', () => scope.slots.register({
        name: 'sidebar.footer.budget',
        id: 'balance',
        order: 10,
        locale: 'settings.finance',
        inject: injected,
      }, BalanceSidebar))
      yield scope.slots.inject('settings.budget.item', () => {
        let unregister: (() => void) | undefined
        const sync = (): void => {
          if (form.getSnapshot().status === 'ready') {
            unregister ??= scope.slots.register({
              name: 'settings.budget.item',
              id: 'balance',
              order: 0,
              label: () => scope.locale.bind('settings.finance')('balance.title'),
              locale: 'settings.finance',
              inject: injected,
            }, BalanceSettings)
          }
          else {
            unregister?.()
            unregister = undefined
          }
        }
        const stop = form.subscribe(sync)
        sync()
        return () => {
          stop()
          unregister?.()
        }
      })
    })
  })
  return {
    history,
    range: async (from, to) => {
      const client = accountClientMetadata(ctx.locale.getSnapshot().active, '0.1.0')
      const result = await ctx.remote.balanceHistory.query(client, from, to)
      if (!result.ok)
        throw result.error
      return result.value
    },
    inspectHistory: () => current?.inspectHistory(),
  }
}
