/** Owner-only history reads, visible only during an active access grant. */
import type { Context } from '@deepseek-ai/cordis'
import type {} from '@deepseek-ai/dsh-client-locale/client'
import type { ResourceProvider } from '@deepseek-ai/dsh-client-resources/client'
import type { SnapshotStore } from '@deepseek-ai/dsh-client-store'
import type {} from '@deepseek-ai/dsh-client-ui-conversation/client'
import type {} from '@deepseek-ai/dsh-client-ui-file-actions/client'
import type {} from '@deepseek-ai/dsh-client-ui-settings/client'
import type {} from '@deepseek-ai/dsh-client-ui-workspace/client'
import type { SessionId } from '@deepseek-ai/dsh-session/types'
import type { BalanceRangeSnapshot } from '@dsh-extensions/balance/types'
import type { registerBalance } from '@dsh-extensions/client-ui-balance/client'
import type { SpendingController } from '@dsh-extensions/client-ui-spend-limit/client'
import type { CostLayout } from '@dsh-extensions/costs/types'
import type {} from '@dsh-extensions/spend-limit/remote'
import type { SpendChange, SpendCursor, SpendPeriod, SpendReport, SpendWindowPoint } from '@dsh-extensions/spend-limit/types'
import type { CostInjected } from './Costs.tsx'
import { RemoteError, remoteErrorOf } from '@deepseek-ai/dsh-typert-protocol'
import { CostLayoutController } from './cost-layout.ts'
import { CostLedgerStore } from './cost-ledger.ts'
import { costCsv } from './cost-report.ts'
import { costStreamProvider } from './cost-stream.ts'
import { AccountCosts, SessionCosts } from './Costs.tsx'

declare module '@deepseek-ai/dsh-client-ui-slots/client' {
  interface ResourceProtocolMap {
    'cost-history': Omit<SpendReport, 'next'>
    'window-history': SpendWindowPoint[]
    'balance-range': BalanceRangeSnapshot
    'cost-audit': { total: number, complete: boolean }
  }
}

/**
 * Register history resources and both views for the active spending owner.
 * @param ctx - Spending resource scope.
 * @param controller - Rolling window controller.
 * @param open - Account menu request.
 * @param balance - Shared balance polling and identity lifetime.
 */
export function registerCosts(ctx: Context, controller: SpendingController, open: SnapshotStore<boolean>, balance: ReturnType<typeof registerBalance>): void {
  ctx.remoteAccess.whenAccess('spending/costPage', function* () {
    const stores = new Map<string, WeakRef<CostLedgerStore>>()
    const ledgerFor = (key: string): CostLedgerStore => {
      const existing = stores.get(key)?.deref()
      if (existing !== undefined)
        return existing
      for (const [id, store] of stores) {
        if (store.deref() === undefined)
          stores.delete(id)
      }
      const ledger = new CostLedgerStore()
      stores.set(key, new WeakRef(ledger))
      return ledger
    }
    const initialCursor = (address: string): SpendCursor => {
      const url = new URL(address)
      const bill = url.searchParams.get('bill')
      const from = Number(url.searchParams.get('from') ?? 0)
      return {
        sessionId: '' as SessionId,
        offset: 0,
        from,
        ...(bill === null
          ? {}
          : { billingId: bill as SessionId }),
      }
    }
    const provider: ResourceProvider<'cost-history'> = {
      protocol: 'cost-history',
      async* open(address, { signal }) {
        const data: Omit<SpendReport, 'next'> = { series: [], unavailable: [] }
        let cursor: SpendCursor | undefined = initialCursor(address)
        try {
          do {
            const result = await ctx.remote.spending.costPage(cursor)
            if (signal.aborted)
              return
            if (!result.ok) {
              yield result
              return
            }
            data.series.push(...result.value.series)
            for (const id of result.value.unavailable) data.unavailable.push(id)
            cursor = result.value.next ?? undefined
          } while (cursor)
          yield { ok: true, value: data }
        }
        catch (error) {
          if (!signal.aborted)
            yield { ok: false, error: remoteErrorOf(error) ?? new RemoteError('gateway/internal', 'Cost history unavailable.', {}) }
        }
      },
    }
    const balanceRanges: ResourceProvider<'balance-range'> = {
      protocol: 'balance-range',
      async* open(address, { signal }) {
        const url = new URL(address)
        try {
          const value = await balance.range(Number(url.searchParams.get('from')), Number(url.searchParams.get('to')))
          if (!signal.aborted)
            yield { ok: true, value }
        }
        catch (error) {
          if (!signal.aborted)
            yield { ok: false, error: remoteErrorOf(error) ?? new RemoteError('gateway/internal', 'Balance range unavailable.', {}) }
        }
      },
    }
    yield ctx.resources.register(balanceRanges)
    const ledger = new CostLedgerStore()
    const layout = new CostLayoutController(ctx.configForms.get<CostLayout>('costs'))
    const stream: ResourceProvider<'cost-stream'> = {
      protocol: 'cost-stream',
      open(address, options) {
        const cursor = initialCursor(address)
        const scoped = ledgerFor(address)
        return costStreamProvider(scoped, {
          page: async next => ctx.remote.spending.costPage(next ?? cursor),
          session: async (id) => {
            const result = await ctx.remote.spending.sessionCost(id)
            if (!result.ok || result.value === null)
              return result
            const value = result.value
            return {
              ok: true,
              value: cursor.billingId !== undefined && value.billingId !== cursor.billingId
                ? null
                : {
                    ...value,
                    requests: value.requests.filter(row => row.time >= (cursor.from ?? 0)),
                  },
            }
          },
          stream: () => controller.changes() ?? ctx.remote.$stream<SpendChange>({
            name: 'cost ledger changes',
            open: signal => ctx.remote.spending.watch(signal),
            ended: () => new Error('cost ledger stream ended'),
            carrierFailed: (error) => { ctx.logger.warn('account: cost ledger carrier lost', error) },
          }),
          warn: (message, error) => { ctx.logger.warn(message, error) },
        }).open(address, options)
      },
    }
    const audit: ResourceProvider<'cost-audit'> = {
      protocol: 'cost-audit',
      async* open(address, { signal }) {
        const url = new URL(address)
        try {
          const result = await ctx.remote.spending.costPage({
            sessionId: '' as SessionId,
            offset: 0,
            from: Number(url.searchParams.get('from')),
            to: Number(url.searchParams.get('to')),
            aggregateOnly: true,
          })
          if (signal.aborted)
            return
          if (!result.ok) {
            yield result
            return
          }
          yield {
            ok: true,
            value: { total: result.value.accountTotal ?? 0, complete: result.value.accountTotal !== undefined && result.value.unavailable.length === 0 },
          }
        }
        catch (error) {
          if (!signal.aborted)
            yield { ok: false, error: remoteErrorOf(error) ?? new RemoteError('gateway/internal', 'Account reconciliation unavailable.', {}) }
        }
      },
    }
    yield ctx.resources.register(audit)
    const inject = (): CostInjected => ({
      ledgerFor,
      hooks: {
        spending: controller.state,
        wallet: balance.history,
        costsOpen: open,
        ledger,
        layout,
      },
      layoutWrites: {
        preset: async id => layout.applyPreset(id),
        widgets: async widgets => layout.setWidgets(widgets),
        range: async range => layout.setRange(range),
        discard: () => {
          layout.discardDraft()
        },
      },
      ledgerIndex: (window, scope) => ledger.index(window, scope),
      ledgerRows: () => ledger.rows(),
      feedLedger: (series, unavailable) => {
        ledger.replaceAll(series, unavailable)
      },
      inspectHistory: balance.inspectHistory,
      closeCosts: () => {
        open.set(false)
      },
      showSession: (id) => {
        const workspace = ctx.get('uiWorkspace')
        if (workspace) {
          open.set(false)
          workspace.openSession(id)
        }
      },
      refreshLimits: controller.refresh,
      saveCsv: async (rows) => {
        const actions = ctx.get('fileActions')
        if (!actions)
          throw new Error('File download unavailable')
        const mediaType = 'text/csv;charset=utf-8'
        const blob = new Blob([
          costCsv(rows),
        ], { type: mediaType })
        await actions.save({
          url: 'dshu-costs:request-history',
          mediaType,
          name: 'dshu-costs.csv',
          read: async (signal) => {
            signal.throwIfAborted()
            return Promise.resolve(blob)
          },
        }, 'download')
      },
    })
    yield () => {
      layout.dispose()
      open.set(false)
    }
    yield ctx.resources.register(provider)
    yield ctx.resources.register(stream)
    const history: ResourceProvider<'window-history'> = {
      protocol: 'window-history',
      async* open(address, { signal }) {
        const url = new URL(address)
        const period = url.pathname.slice(1) as SpendPeriod
        try {
          const result = await ctx.remote.spending.windowHistory(period, Number(url.searchParams.get('from')))
          if (!signal.aborted)
            yield result
        }
        catch (error) {
          if (!signal.aborted)
            yield { ok: false, error: remoteErrorOf(error) ?? new RemoteError('gateway/internal', 'History unavailable.', {}) }
        }
      },
    }
    yield ctx.resources.register(history)
    yield ctx.slots.inject('conversation.view', () => ctx.slots.register({
      name: 'conversation.view',
      id: 'costs',
      order: 20,
      locale: 'settings.finance',
      inject,
      label: () => ctx.locale.bind('settings.finance')('cost.title'),
    }, SessionCosts))
    yield ctx.slots.inject('shell.overlay', () => ctx.slots.register({
      name: 'shell.overlay',
      id: 'costs',
      locale: 'settings.finance',
      inject,
    }, AccountCosts))
  })
}
