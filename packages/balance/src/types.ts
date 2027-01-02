/** Credential-free balance observations exposed to the application. */
import type { Branded } from '@deepseek-ai/dsh-brand'
import type { AccountClientMetadata } from '@deepseek-ai/dsh-deepseek-account/types'
import type { RemoteResult } from '@deepseek-ai/dsh-typert-protocol'

/** Identifies the displayed account history for cleanup within one running Host. */
export type BalanceHistoryTag = Branded<'BalanceHistoryTag'>

/** Topped-up and granted amounts for a single currency in one observation. */
export interface BalanceWallet {
  readonly currency: 'CNY' | 'USD'
  readonly toppedUp: string
  readonly granted: string
}

/** One successful balance observation, never an estimated debit. */
export interface BalanceSample {
  readonly time: number
  readonly wallets: readonly BalanceWallet[]
}

/** Automatic retention applied when a new sample is written. */
export type BalanceAutoCleanup = 'off' | 'count' | 'age'

/** How one manual cleanup removes stored samples. */
export type BalanceCleanupRequest =
  | { readonly mode: 'all' }
  | { readonly mode: 'count', readonly keep: number }
  | { readonly mode: 'age', readonly days: number }

/** Period shown in the sidebar balance history, measured from the latest observation. */
export type BalanceSidebarRange = '0.5' | '1' | '7' | '15' | '30'

/** Local sampling preferences persisted with the application's settings. */
export interface BalancePreferences {
  readonly enabled: boolean
  readonly showInSidebar: boolean
  readonly sidebarDays: BalanceSidebarRange
  readonly refreshSeconds: number
  readonly source: 'local' | 'api'
  /** Automatic cleanup mode applied while sampling. */
  readonly autoCleanup: BalanceAutoCleanup
  /** Samples kept, newest first, when `autoCleanup` is `count`. */
  readonly retainCount: number
  /** Days of history kept when `autoCleanup` is `age`. */
  readonly retainDays: number
}

/** Query state retains prior observations when the API or storage is unavailable. */
export interface BalanceSnapshot {
  readonly status: 'ready' | 'empty' | 'signed-out' | 'disabled' | 'unavailable'
  readonly source: 'local' | 'api'
  readonly account: 'account' | 'api-key' | null
  readonly samples: readonly BalanceSample[]
  readonly sampleCount: number
  /** Monotonic local history generation; chart readers use it to refresh their range. */
  readonly historyRevision?: number
  /** Pre-downsampled observation count inside a ranged sidebar view, when requested. */
  readonly windowSampleCount?: number
  /** Opaque cleanup precondition for a history resolved by this Host. */
  readonly historyTag?: BalanceHistoryTag
  readonly error?: 'request' | 'storage' | 'changed'
}

/** Manual cleanup outcome, including writes completed before an account switch. */
export interface BalanceCleanupSnapshot extends BalanceSnapshot {
  /** The Host committed the cleanup to the selected history. */
  readonly cleanupApplied?: true
}

/** Exact reconciliation over original CNY samples; integer micro-CNY matches report arithmetic. */
export interface BalanceAudit {
  readonly start: number
  readonly end: number
  readonly debits: number
  readonly unit: number
}

/** A bounded chart and exact original-sample facts for one selected time interval. */
export interface BalanceRangeSnapshot {
  readonly samples: readonly BalanceSample[]
  readonly sampleCount: number
  readonly historyRevision: number
  readonly audit?: BalanceAudit
}

/** Public namespace for the explicit local-history contract. */
declare module '@deepseek-ai/dsh-typert-protocol' {
  interface TypertRemoteNamespaceMap {
    balanceHistory: { query: (client: AccountClientMetadata, from: number, to: number) => Promise<RemoteResult<BalanceRangeSnapshot>> }
  }
  interface TypertRemoteMap {
    'balanceHistory/query': (client: AccountClientMetadata, from: number, to: number) => Promise<RemoteResult<BalanceRangeSnapshot>>
  }
}

/** Internal scalar sample used by rebuildable hourly summaries. */
export interface BalanceStoredPoint {
  readonly id: number
  readonly time: number
  readonly cny: number | null
  readonly unit: number | null
}

export interface BalanceHourSummary {
  readonly points: readonly BalanceStoredPoint[]
  readonly count: number
  readonly firstCny?: BalanceStoredPoint
  readonly lastCny?: BalanceStoredPoint
  readonly debits: number
  readonly unit: number | null
}
