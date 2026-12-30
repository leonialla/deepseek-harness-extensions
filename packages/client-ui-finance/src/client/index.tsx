import type { Context } from '@deepseek-ai/cordis'
import type {} from '@deepseek-ai/dsh-api-gateway/client'
import type {} from '@deepseek-ai/dsh-api-remote-access/client'
import type {} from '@deepseek-ai/dsh-api-remotes/client'
import type {} from '@deepseek-ai/dsh-client-locale/client'
import type {} from '@deepseek-ai/dsh-client-ui-renderer/client'
import type {} from '@deepseek-ai/dsh-client-ui-settings/client'
import type {} from '@deepseek-ai/dsh-client-ui-sidebar/client'
import type { BudgetSectionInjected } from './BudgetSection.tsx'
import { createSnapshotStore } from '@deepseek-ai/dsh-client-store'
import { Button } from '@deepseek-ai/dsh-client-ui-primitives/client'
import balanceRemote from '@dsh-extensions/balance/remote'
import { registerBalance } from '@dsh-extensions/client-ui-balance/client'
import { de, en, es, fr, ja, pt, ru, zh } from '@dsh-extensions/client-ui-finance-core/client'
import spendingRemote from '@dsh-extensions/spend-limit/remote'
import { BUDGET_SECTION_ID, BudgetFocus } from './budget-focus.ts'
import { BudgetSection } from './BudgetSection.tsx'
import { BudgetSidebar } from './BudgetSidebar.tsx'
import { registerGeneralAccount } from './GeneralAccount.tsx'
import { registerSpending } from './spending.ts'

/** Services shared with the original settings shell; RPC namespaces are mounted by this extension. */
export const inject = [
  'slots',
  'locale',
  'remote',
  'configForms',
  'remoteAccess',
]

/** Mount independent finance views and release their namespaces with this plugin. */
export async function apply(ctx: Context): Promise<void> {
  const unmountBalance = await ctx.remote.$mount(balanceRemote)
  ctx.effect(() => unmountBalance)
  const unmountSpending = await ctx.remote.$mount(spendingRemote)
  ctx.effect(() => unmountSpending)
  ctx.effect(() => ctx.locale.register('settings.finance', { en, zh, ja, es, fr, de, ru, pt }))
  const t = ctx.locale.bind('settings.finance')
  const focus = new BudgetFocus()
  const costsOpen = createSnapshotStore(false)
  const balance = registerBalance(ctx)
  registerSpending(ctx, focus.request, costsOpen, balance)
  registerGeneralAccount(ctx)
  ctx.effect(() => ctx.slots.inject('sidebar.footer.action', () => ctx.slots.register({
    name: 'sidebar.footer.action',
    id: 'extension-finance',
    order: -10,
    children: {
      'sidebar.footer.budget': { kind: 'list', scope: 'root' },
    },
  }, BudgetSidebar)))
  ctx.effect(() => ctx.slots.inject('settings.section', () => ctx.slots.register({
    name: 'settings.section',
    id: BUDGET_SECTION_ID,
    order: 60,
    label: () => t('budget.title'),
    locale: 'settings.finance',
    children: {
      'settings.budget.item': { kind: 'list', scope: 'root' },
      'settings.budget.account': { kind: 'single', scope: 'root' },
    },
    inject: (): BudgetSectionInjected => ({
      hooks: { budgetFocus: focus.requests },
      takeBudgetFocus: focus.take,
    }),
  }, props => (
    <section>
      <Button onClick={() => costsOpen.set(true)}>{props.t('finance.openCosts')}</Button>
      <BudgetSection {...props} />
    </section>
  ))))
}
