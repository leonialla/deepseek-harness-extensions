/** Assemble the shared spending controls over the built-in Host ledger. */
import type { Context } from '@deepseek-ai/cordis'
import type { ResourceProvider } from '@deepseek-ai/dsh-client-resources/client'
import type { SnapshotStore } from '@deepseek-ai/dsh-client-store'
import type {} from '@deepseek-ai/dsh-client-ui-settings-general/client'
import type { SessionId } from '@deepseek-ai/dsh-session/types'
import type { RemoteResult } from '@deepseek-ai/dsh-typert-protocol'
import type { BalancePreferences } from '@dsh-extensions/balance/types'
import type { registerBalance } from '@dsh-extensions/client-ui-balance/client'
import type { SpendingInjected } from '@dsh-extensions/client-ui-spend-limit/client'
import type { SpendChange, SpendSnapshot } from '@dsh-extensions/spend-limit/types'
import { brandString } from '@deepseek-ai/dsh-brand'
import { RemoteError, remoteErrorOf } from '@deepseek-ai/dsh-typert-protocol'
import { registerCosts, SessionSpending } from '@dsh-extensions/client-ui-costs/client'
import { SpendingBanner, SpendingController, SpendingSettings, SpendingSidebar, SpendingToast } from '@dsh-extensions/client-ui-spend-limit/client'
import { withRemoteNamespaces } from '@dsh-extensions/core'
import { BUDGET_SECTION_ID } from './budget-focus.ts'

async function unwrap(request: Promise<RemoteResult<SpendSnapshot>>): Promise<SpendSnapshot> {
  const result = await request
  if (!result.ok)
    throw result.error
  return result.value
}

/**
 * Register spending controls and feedback.
 * @param ctx - Account plugin scope, independent of Settings panels.
 * @param focusBudget - Request that the Models page scroll to its budget block once it opens.
 * @param open - Account report visibility.
 * @param history - Balance observations for reconciliation.
 */
export function registerSpending(ctx: Context, focusBudget: () => void, open: SnapshotStore<boolean>, history: ReturnType<typeof registerBalance>): void {
  withRemoteNamespaces(ctx, ['spending'], (scope) => {
    scope.remoteAccess.whenAccess('spending/get', function* () {
      const controller = new SpendingController(async () => unwrap(scope.remote.spending.get()), 2000, () => scope.remote.$stream<SpendChange>({
        name: 'shared spending state',
        open: signal => scope.remote.spending.watch(signal),
        ended: () => new Error('spending state stream ended'),
        carrierFailed: (error) => { scope.logger.warn('account: spending carrier lost', error) },
      }))
      const balance = scope.configForms.get<BalancePreferences>('balance')
      yield scope.effect(() => async () => controller.dispose(), 'account: spending requests')
      const inject = (): SpendingInjected => ({
        hooks: { spending: controller.state },
        refreshSpending: controller.refresh,
        configureSpendingWindow: async value => controller.mutate(async () => unwrap(scope.remote.spending.configureWindow(value))),
        setSpendingAutoResume: async value => controller.mutate(async () => unwrap(scope.remote.spending.setAutoResume(value))),
        disableAllSpending: async () => controller.mutate(async () => unwrap(scope.remote.spending.disableAll())),
        resetSpending: async period => controller.mutate(async () => unwrap(scope.remote.spending.reset(period))),
        resumeSpending: async () => controller.mutate(async () => unwrap(scope.remote.spending.resume())),
        dismissSpendingToast: controller.dismiss,
      })
      yield scope.slots.inject('settings.budget.item', () => scope.slots.register({
        name: 'settings.budget.item',
        id: 'spending',
        order: 10,
        label: () => scope.locale.bind('settings.finance')('spending.title'),
        locale: 'settings.finance',
        inject,
      }, SpendingSettings))
      yield scope.slots.inject('shell.overlay', () => scope.slots.register({
        name: 'shell.overlay',
        id: 'spending-feedback',
        locale: 'settings.finance',
        inject,
      }, SpendingToast))
      yield scope.slots.inject('sidebar.footer.budget', () => scope.slots.register({
        name: 'sidebar.footer.budget',
        id: 'spending-state',
        order: 0,
        locale: 'settings.finance',
        inject,
      }, SpendingSidebar))
      yield scope.slots.inject('conversation.input.dock', () => scope.slots.register({
        name: 'conversation.input.dock',
        id: 'spending-pause',
        order: -30,
        locale: 'settings.finance',
        inject: () => {
          const settings = scope.get('settingsNavigation')
          const budget = settings === undefined
            ? {}
            : {
                openBudgetSettings: () => {
                  focusBudget()
                  settings.open({ section: BUDGET_SECTION_ID })
                },
              }
          return {
            ...inject(),
            ...budget,
          }
        },
      }, SpendingBanner))
      const resources = scope.inject(['resources'], (child) => {
        registerCosts(child, controller, open, history)
        const provider: ResourceProvider<'session-cost'> = {
          protocol: 'session-cost',
          async* open(address, { signal }) {
            try {
              const id = decodeURIComponent(new URL(address).pathname.slice(1))
              if (!id)
                throw new Error('Missing session identity')
              const result = await child.remote.spending.sessionUsage(brandString<SessionId>(id))
              if (!signal.aborted)
                yield result
            }
            catch (error) {
              if (!signal.aborted)
                yield { ok: false, error: remoteErrorOf(error) ?? new RemoteError('gateway/internal', 'Session cost is unavailable.', {}) }
            }
          },
        }
        child.effect(() => child.resources.register(provider), 'account: session cost resource')
        child.slots.inject('conversation.composer.dock', () => {
          let unregister: (() => void) | undefined
          const sync = (): void => {
            // Balance statistics off hide these readings too. Before the first
            // accepted section, and without a balance namespace, they stay.
            if (balance.getSnapshot().value?.enabled !== false) {
              unregister ??= child.slots.register({
                name: 'conversation.composer.dock',
                id: 'spending',
                order: 3,
                locale: 'settings.finance',
                inject,
              }, SessionSpending)
            }
            else {
              unregister?.()
              unregister = undefined
            }
          }
          const stop = balance.subscribe(sync)
          sync()
          return () => {
            stop()
            unregister?.()
          }
        })
      })
      yield () => {
        void resources.dispose()
      }
    })
  })
}
