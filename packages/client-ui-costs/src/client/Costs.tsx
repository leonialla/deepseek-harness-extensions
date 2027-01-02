import type { SnapshotStore } from '@deepseek-ai/dsh-client-store'
import type { InjectFace, PropsLocale, PropsRuntime } from '@deepseek-ai/dsh-client-ui-slots/client'
import type { SessionId } from '@deepseek-ai/dsh-session/types'
import type { registerBalance } from '@dsh-extensions/client-ui-balance/client'
import type { SpendingState } from '@dsh-extensions/client-ui-spend-limit/client'
import type { CostRangePreference, CostWidgetPlacement } from '@dsh-extensions/costs/types'
import type { SpendPeriod, SpendSeries } from '@dsh-extensions/spend-limit/types'
import type { CostLayoutController } from './cost-layout.ts'
import type { CostIndex, CostLedgerStore, CostScope, CostWindow } from './cost-ledger.ts'
import type { Charge } from './cost-report.ts'
import type { CostWidgetProps } from './cost-widget-props.ts'
import type { CostPresetId } from './cost-widgets.ts'
import { Modal } from '@deepseek-ai/dsh-client-ui-primitives/client'
/**
 * The cost panel: the time bar and the widget grid on the left, the live billing stream on the right.
 *
 * Every reader samples one window of one shared ledger. The Host change stream feeds that ledger; a full history
 * read stands in while that stream is unavailable.
 */
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { between } from './cost-ledger.ts'
import { balances, payerOf, reconcile, sum } from './cost-report.ts'
import { resolveCostWindow, resolveTier, tierWindow } from './cost-window.ts'
import { CostGrid } from './CostGrid.tsx'
import css from './Costs.module.css'
import { CostStream } from './CostStream.tsx'
import { CostTimeBar } from './CostTimeBar.tsx'
import { CostWidget, CostWidgetScope } from './CostWidgets.tsx'

type Wallet = ReturnType<typeof registerBalance>
/** Cost views share one access grant and the existing balance and limit controllers. */
export interface CostInjected {
  /** Isolate account and bill/range readers without retaining closed reports. */
  ledgerFor?: (address: string) => CostLedgerStore
  hooks: { spending: SnapshotStore<SpendingState>, wallet: Wallet['history'], costsOpen: SnapshotStore<boolean>, ledger: CostLedgerStore, layout: CostLayoutController }
  /** Layout writes of the cost panel. */
  layoutWrites: {
    preset: (id: CostPresetId) => Promise<boolean>
    widgets: (widgets: readonly CostWidgetPlacement[]) => Promise<boolean>
    range: (range: CostRangePreference) => Promise<boolean>
    discard: () => void
  }
  /** The shared aggregation index for one window and scope. */
  ledgerIndex: (window: CostWindow, scope?: CostScope) => CostIndex
  /** Every priced row the shared ledger holds, oldest first; the store caches the sorted view per version. */
  ledgerRows: () => readonly Charge[]
  /** Replace the shared ledger from a full history read; the fallback path uses it. */
  feedLedger: (series: readonly SpendSeries[], unavailable: readonly SessionId[]) => void
  inspectHistory: Wallet['inspectHistory']
  refreshLimits: () => void
  closeCosts: () => void
  showSession: (id: SessionId) => void
  saveCsv: (rows: Charge[]) => Promise<void>
}

type Shared = PropsLocale<'settings.finance'> & InjectFace<CostInjected>
type ReportProps = Shared & Pick<PropsRuntime<'shell.overlay'>, 'useSessions' | 'useResource'> & {
  id?: SessionId
  revision?: number | undefined
  running?: boolean
}

const REFETCH_COALESCE_MS = 1_500
/** Address of the shared ledger stream; every reader of one panel shares one open stream. */
const COST_STREAM_ADDRESS = 'dsh-resource://cost-stream/ledger'

function digestRevisions(entries: readonly string[]): string {
  let hash = 2166136261
  for (const entry of entries) {
    for (let index = 0; index < entry.length; index++) {
      hash ^= entry.charCodeAt(index)
      hash = Math.imul(hash, 16777619)
    }
    hash ^= 0xFF
    hash = Math.imul(hash, 16777619)
  }
  return `${entries.length}-${(hash >>> 0).toString(36)}`
}

function Report({ id, revision, running = false, useSessions, useResource, t, useWallet, useSpending, useLayout, useLedger, ledgerFor, ledgerIndex, ledgerRows, feedLedger, inspectHistory, layoutWrites, refreshLimits, showSession, saveCsv }: ReportProps): import('react').ReactNode {
  const [tick, update] = useState(0)
  const [clock, setNow] = useState(Date.now)
  const [period, choosePeriod] = useState<SpendPeriod>('1d')
  const layoutState = useLayout(state => state)
  const range = layoutState.layout.range
  const session = id !== undefined
  const openingWindow = useMemo(() => tierWindow(resolveTier(range.tier, session), Date.now(), 0), [range.tier, session])
  const streamAddress = `${COST_STREAM_ADDRESS}?from=${openingWindow.from}${id === undefined
    ? ''
    : `&bill=${encodeURIComponent(id)}`}`
  const localLedger = useMemo(() => ledgerFor?.(streamAddress), [ledgerFor, streamAddress])
  const subscribeLocal = useCallback((notify: () => void) => localLedger?.subscribe(notify) ?? (() => {}), [localLedger])
  const readLocal = useCallback(() => localLedger?.getSnapshot(), [localLedger])
  const localState = useSyncExternalStore(subscribeLocal, readLocal)

  // Session rows change on every streamed event. The report depends only on their titles and billing.
  const metadata = useSessions(list => JSON.stringify(Object.values(list.byId)
    .map(entry => [
      entry.id,
      entry.displayTitle,
      payerOf(entry),
    ])))
  const { label, payers } = useMemo(() => {
    const known = new Map<SessionId, string>()
    const payers = new Map<SessionId, SessionId>()
    for (const [key, title, payer] of JSON.parse(metadata) as [SessionId, string | null, SessionId | null][]) {
      if (title !== null && title !== '')
        known.set(key, title)
      if (payer !== null)
        payers.set(key, payer)
    }
    return {
      label: (key: SessionId) => known.get(key) ?? key,
      payers,
    }
  }, [metadata])
  const scopeVersion = useSessions((list) => {
    if (id !== undefined) {
      const entries = [`${id}/${String(revision ?? list.byId[id]?.projectionValues?.sessionSpendRevision ?? -1)}`]
      for (const key of list.ids) {
        const entry = list.byId[key]
        if (payerOf(entry) === id)
          entries.push(`${key}/${String(entry?.projectionValues?.sessionSpendRevision ?? -1)}`)
      }
      return digestRevisions(entries)
    }
    return digestRevisions(list.ids.map(key =>
      `${key}/${String(list.byId[key]?.projectionValues?.sessionSpendRevision ?? -1)}`))
  })

  // Deadline throttle: bursts during active turns coalesce into one refetch per interval without starving continuous streams.
  const [fetched, setFetched] = useState(() => ({ id, scope: scopeVersion }))
  const throttleRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const latestScopeRef = useRef({ id, scope: scopeVersion })
  latestScopeRef.current = { id, scope: scopeVersion }
  const immediate = id !== fetched.id || (id !== undefined && !running)
  useEffect(() => {
    if (scopeVersion === fetched.scope && id === fetched.id) {
      if (throttleRef.current !== undefined) {
        clearTimeout(throttleRef.current)
        throttleRef.current = undefined
      }
      return
    }
    if (immediate) {
      if (throttleRef.current !== undefined) {
        clearTimeout(throttleRef.current)
        throttleRef.current = undefined
      }
      setFetched({ id, scope: scopeVersion })
      return
    }
    if (throttleRef.current === undefined) {
      throttleRef.current = setTimeout(() => {
        throttleRef.current = undefined
        setFetched(latestScopeRef.current)
      }, REFETCH_COALESCE_MS)
    }
  }, [
    scopeVersion,
    fetched.scope,
    id,
    fetched.id,
    immediate,
  ])
  useEffect(() => () => {
    if (throttleRef.current !== undefined) {
      clearTimeout(throttleRef.current)
      throttleRef.current = undefined
    }
  }, [])

  const activeScope = immediate ? scopeVersion : fetched.scope
  // The Host stream owns the ledger; a full history read stands in only while that stream is unavailable.
  const stream = useResource<'cost-stream'>(streamAddress)
  const fallback = stream.status === 'none' || stream.status === 'failed'
  const result = useResource<'cost-history'>(fallback
    ? `dsh-resource://cost-history/all?t=${tick}&scope=${activeScope}&from=${openingWindow.from}${id === undefined
      ? ''
      : `&bill=${encodeURIComponent(id)}`}`
    : '')
  const data = result.status === 'live'
    ? result.value
    : undefined
  const wallet = useWallet(state => state)
  const bound = wallet !== undefined
  useEffect(() => bound
    ? inspectHistory()
    : undefined, [bound, inspectHistory])
  const limits = useSpending(state => state)
  const globalState = useLedger(state => state)
  const ledgerState = localState ?? globalState
  const snapshot = fallback
    ? limits.data
    : ledgerState.snapshot ?? limits.data
  const quota = snapshot?.windows.find(entry => entry.period === period) ?? snapshot?.windows[0]
  const readings = fallback && limits.failed
    ? []
    : snapshot?.live ?? []
  useEffect(() => {
    const timer = setInterval(() => {
      setNow(Date.now())
    }, running || readings.length > 0
      ? 1000
      : 30_000)
    return () => {
      clearInterval(timer)
    }
  }, [running, readings.length])
  useEffect(() => {
    setNow(Date.now())
  }, [data])
  useEffect(() => {
    if (!fallback || data === undefined)
      return
    if (localLedger !== undefined)
      localLedger.replaceAll(data.series, data.unavailable)
    else feedLedger(data.series, data.unavailable)
  }, [
    fallback,
    data,
    feedLedger,
    localLedger,
  ])
  // One window drives every widget, the stream and the export; the handles narrow it inside the tier.
  const allRows = useMemo(() => localLedger?.rows() ?? ledgerRows(), [localLedger, ledgerRows, ledgerState.sessions])
  const billed = useMemo(() => {
    const owners = new Map(payers)
    for (const [key, items] of ledgerState.sessions) {
      if (items[0])
        owners.set(key, items[0].billingId)
    }
    return owners
  }, [ledgerState.sessions, payers])
  const inFlight = useMemo(() => readings.filter(item => id === undefined || item.sessionId === id
    || billed.get(item.sessionId) === id), [readings, id, billed])
  const lastSample = wallet?.data?.samples.at(-1)?.time ?? 0
  const now = inFlight.reduce((latest, item) => Math.max(latest, item.time + 1), Math.max(clock, (allRows.at(-1)?.time ?? 0) + 1, lastSample + 1))
  const firstCharge = useMemo(() => id === undefined
    ? allRows[0]
    : allRows.find(row => row.billingId === id), [id, allRows])
  const firstSample = id === undefined
    ? wallet?.data?.samples[0]?.time
    : undefined
  const earliest = inFlight.reduce((first, item) => Math.min(first, item.time), Math.min(firstCharge?.time ?? now, firstSample ?? now))
  const sampling = resolveCostWindow(range, { now, session, earliest })
  const historyFrom = tierWindow(resolveTier(range.tier, session), now, earliest).from
  const start = sampling.from
  const scope = useMemo<CostScope | undefined>(() => id === undefined
    ? undefined
    : {
        key: `bill:${id}`,
        accept: row => row.billingId === id,
      }, [id])
  const index = localLedger?.index(sampling, scope) ?? ledgerIndex(sampling, scope)
  const windowRows = useMemo(() => between(allRows, sampling.from, sampling.to), [allRows, sampling.from, sampling.to])
  const rows = useMemo(() => id === undefined
    ? windowRows
    : windowRows.filter(row => row.billingId === id), [windowRows, id])
  const sampleEnd = sampling.to > lastSample
    ? Infinity
    : sampling.to
  const balanceEnd = Math.min(sampling.to, lastSample + 1)
  const rangeResult = useResource<'balance-range'>(wallet?.data?.historyRevision !== undefined && balanceEnd > start
    ? `dsh-resource://balance-range/history?from=${start}&to=${balanceEnd}&v=${wallet.data.historyRevision}`
    : '')
  const exactRange = rangeResult.status === 'live' && rangeResult.value?.samples !== undefined
    ? rangeResult.value
    : undefined
  const samples = useMemo(() => balances(exactRange?.samples ?? wallet?.data?.samples ?? [], { from: start, to: sampleEnd }), [
    exactRange,
    wallet?.data,
    start,
    sampleEnd,
  ])
  const accountAudit = useResource<'cost-audit'>(id !== undefined && exactRange?.audit !== undefined && layoutState.layout.widgets.some(widget => widget.id === 'balance-reconcile')
    ? `dsh-resource://cost-audit/account?from=${exactRange.audit.start + 1}&to=${exactRange.audit.end + 1}&v=${activeScope}&t=${tick}`
    : '')
  const audit = useMemo(() => {
    if (exactRange?.audit !== undefined) {
      const { start, end, debits, unit } = exactRange.audit
      if (id !== undefined && (accountAudit.status !== 'live' || accountAudit.value?.complete !== true))
        return undefined
      const known = id !== undefined
        ? accountAudit.value!.total
        : sum(windowRows.filter(row => row.time > start && row.time <= end))
      return {
        start,
        end,
        debits,
        unit,
        known,
        difference: debits - known,
      }
    }
    return wallet?.data?.historyRevision === undefined
      ? reconcile(windowRows, samples)
      : undefined
  }, [
    exactRange,
    wallet?.data?.historyRevision,
    windowRows,
    samples,
  ])
  const live = useMemo(() => inFlight.filter(item => item.time >= sampling.from && item.time < sampling.to), [inFlight, sampling.from, sampling.to])
  const unavailable = ledgerState.complete
    ? ledgerState.unavailable
    : data?.unavailable ?? []
  const loading = !ledgerState.complete && (stream.status === 'loading' || result.status === 'loading')
  const refreshing = stream.status === 'loading' || result.status === 'loading'
  const failures = [fallback && result.status === 'failed' && t('cost.failed'), limits.failed && t('spending.failed')]
    .filter((text): text is string => text !== false)
  const widgetProps: CostWidgetProps = {
    index,
    snapshot,
    quota,
    historyFrom,
    choosePeriod,
    live,
    unavailable,
    samples,
    audit,
    now,
    bill: id,
    label,
    showSession,
    useResource,
    t,
  }
  const renderWidget = useCallback((placement: CostWidgetPlacement) => <CostWidget id={placement.id} />, [])
  const refresh = useCallback(() => {
    if (throttleRef.current !== undefined) {
      clearTimeout(throttleRef.current)
      throttleRef.current = undefined
    }
    setFetched({ id, scope: scopeVersion })
    update(n => n + 1)
    refreshLimits()
    setNow(Date.now())
  }, [id, scopeVersion, refreshLimits])
  return (
    <div className={css.report} data-conversation-composer-overlay={id ? '' : undefined} aria-busy={loading || undefined}>
      <div className={css.body}>
        <div className={css.columns}>
          <section className={css.left} aria-label={t('cost.panel')}>
            <CostTimeBar
              range={range}
              session={session}
              now={now}
              earliest={earliest}
              change={(next) => {
                void layoutWrites.range(next)
              }}
              t={t}
            />
            <CostWidgetScope value={widgetProps}>
              <CostGrid
                layout={layoutState.layout}
                render={renderWidget}
                failed={layoutState.failed}
                editable={layoutState.writable}
                change={(widgets) => {
                  void layoutWrites.widgets(widgets)
                }}
                preset={(preset) => {
                  void layoutWrites.preset(preset)
                }}
                discard={layoutWrites.discard}
                t={t}
              />
            </CostWidgetScope>
          </section>
          <div className={css.right}>
            <CostStream
              id={id}
              rows={rows}
              live={live}
              billed={billed}
              label={label}
              showSession={showSession}
              saveCsv={saveCsv}
              unavailable={unavailable.length}
              loading={loading}
              refreshing={refreshing}
              failures={failures}
              refresh={refresh}
              t={t}
            />
          </div>
        </div>
      </div>
    </div>
  )
}

/** @param props - Selection and session revision. @returns The active conversation's cost tab. */
export function SessionCosts(props: PropsRuntime<'conversation.view'> & Shared): import('react').ReactNode {
  const { sessionId, useProjection, useSession } = props
  const billingId = props.useSessions((list) => {
    return payerOf(list.byId[sessionId]) ?? sessionId
  })
  const revision = useProjection('sessionSpendRevision')
  const running = useSession(value => value.running)
  return <Report {...props} key={billingId} id={billingId} revision={revision} running={running} />
}

/** @param props - Account menu visibility and owner callbacks. @returns Account report with a fixed, accessible close action. */
export function AccountCosts(props: PropsRuntime<'shell.overlay'> & Shared): import('react').ReactNode {
  const open = props.useCostsOpen(value => value)
  return (
    <Modal
      open={open}
      title={props.t('cost.title')}
      closeLabel={props.t('close')}
      onClose={props.closeCosts}
      className={css.dialog as string}
      contentClassName={css.content as string}
    >
      {open && <Report {...props} />}
    </Modal>
  )
}
