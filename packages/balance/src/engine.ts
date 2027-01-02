import type { AccountClientMetadata, PlatformSession } from '@deepseek-ai/dsh-deepseek-account/types'
import type { BalanceHistoryStore } from './history-store.ts'
import type { BalanceAutoCleanup, BalanceCleanupRequest, BalanceCleanupSnapshot, BalanceHistoryTag, BalanceSample, BalanceSidebarRange, BalanceSnapshot, BalanceWallet } from './types.ts'
/** Serial, account-scoped sampling; no credential or raw response enters the stored history. */
import { createHash, createHmac, randomBytes } from 'node:crypto'
import { balanceSample } from './sample-schema.ts'

/** One credential generation resolved on the Host. */
export interface BalanceIdentity {
  readonly key: string
  readonly account: 'account' | 'api-key'
  readonly query: (signal: AbortSignal) => Promise<readonly BalanceWallet[] | null>
  readonly current: () => Promise<boolean>
}

/** Runtime retention policy read from the live sampling preferences. */
export interface BalanceRetention {
  readonly mode: BalanceAutoCleanup
  readonly count: number
  readonly days: number
}

/** IO owned by one installed balance provider. */
export interface BalanceEngineOptions {
  readonly history?: BalanceHistoryStore
  readonly identify: (client: AccountClientMetadata, refreshIdentity: boolean) => Promise<BalanceIdentity | null>
  readonly read: (key: string) => readonly BalanceSample[] | undefined
  readonly write: (key: string, samples: readonly BalanceSample[]) => Promise<void>
  readonly limit: number
  readonly timeoutMs: number
  readonly displayLimit: number
  readonly retention: () => BalanceRetention
  readonly now: () => number
}

/** Milliseconds in one retained day. */
const DAY_MS = 86_400_000

/**
 * Apply the automatic retention policy to samples about to be written.
 * An age window always keeps the newest sample, so history never empties itself
 * merely because sampling paused for longer than the window.
 * @param samples - Samples that would otherwise be stored, oldest first.
 * @param retention - Live policy from the sampling preferences.
 * @param now - Sampling instant used as the age cutoff.
 * @returns The samples to store.
 */
export function retainSamples(samples: readonly BalanceSample[], retention: BalanceRetention, now: number): readonly BalanceSample[] {
  if (retention.mode === 'count')
    return samples.slice(-Math.max(2, Math.floor(retention.count)))
  if (retention.mode === 'age') {
    const cutoff = now - Math.max(1, Math.floor(retention.days)) * DAY_MS
    const kept = samples.filter(sample => sample.time >= cutoff)
    return kept.length > 0
      ? kept
      : samples.slice(-1)
  }
  return samples
}

/**
 * Apply one manual cleanup request.
 * @param samples - Stored samples, oldest first.
 * @param request - Requested cleanup mode and its bound.
 * @param now - Cleanup instant used as the age cutoff.
 * @returns The samples to keep.
 */
export function cleanSamples(samples: readonly BalanceSample[], request: BalanceCleanupRequest, now: number): readonly BalanceSample[] {
  switch (request.mode) {
    case 'all': return []
    case 'count': return samples.slice(-Math.max(1, Math.floor(request.keep)))
    case 'age': {
      const cutoff = now - Math.max(1, Math.floor(request.days)) * DAY_MS
      const kept = samples.filter(sample => sample.time >= cutoff)
      return kept.length > 0
        ? kept
        : samples.slice(-1)
    }
    default: {
      const unreachable: never = request
      return unreachable
    }
  }
}

export { balanceAmount, balanceSample } from './sample-schema.ts'

/**
 * Keep account and API-key identities out of local history filenames.
 * @param value - Host-only account/issuer or API-key identity.
 * @returns Opaque local storage key.
 */
export function balanceStorageKey(value: string): string {
  return createHash('sha256').update(value).digest('hex')
}

/**
 * Scope history to the current session until a stable account ID is available.
 * @param session - Host-only platform session.
 * @returns Opaque storage key, never the raw token.
 */
export function platformBalanceKey(session: PlatformSession): string {
  return balanceStorageKey(session.userId === null
    ? `session:${session.origin}:${session.token}`
    : `account:${session.origin}:${session.userId}`)
}

function atIndex<T>(items: readonly T[], index: number): T {
  const item = items[index]
  if (item === undefined)
    throw new RangeError(`Balance history index ${index} is out of range`)
  return item
}

const DECIMAL_LITERAL = /^([+-])?(?:(\d+)(?:\.(\d*))?|\.(\d+))(?:e([+-]?\d+))?$/iu
const MAX_DECIMAL_EXPONENT = 1_000

function parseDecimal(value: string): { mantissa: bigint, scale: number } | null {
  const match = DECIMAL_LITERAL.exec(value.trim())
  if (match === null)
    return null
  const [, sign, whole = '', fracA = '', fracB = '', rawExponent] = match
  const fraction = fracA + fracB
  const exponent = rawExponent === undefined
    ? 0
    : Number(rawExponent)
  if (!Number.isSafeInteger(exponent) || Math.abs(exponent) > MAX_DECIMAL_EXPONENT)
    return null
  const mantissa = BigInt(whole + fraction)
  if (mantissa === 0n)
    return { mantissa: 0n, scale: 0 }
  return {
    mantissa: sign === '-'
      ? -mantissa
      : mantissa,
    scale: exponent - fraction.length,
  }
}

function increased(previous: BalanceSample, current: BalanceSample): boolean {
  return current.wallets.some((wallet) => {
    const prior = previous.wallets.find(entry => entry.currency === wallet.currency)
    if (prior === undefined)
      return false
    const curTop = parseDecimal(wallet.toppedUp)
    const curGrant = parseDecimal(wallet.granted)
    const prevTop = parseDecimal(prior.toppedUp)
    const prevGrant = parseDecimal(prior.granted)
    if (curTop === null || curGrant === null || prevTop === null || prevGrant === null)
      return false
    const minScale = Math.min(curTop.scale, curGrant.scale, prevTop.scale, prevGrant.scale)
    const scale = (part: { mantissa: bigint, scale: number }): bigint => part.mantissa * 10n ** BigInt(part.scale - minScale)
    return scale(curTop) + scale(curGrant) > scale(prevTop) + scale(prevGrant)
  })
}

function displaySamples(samples: readonly BalanceSample[], limit: number): readonly BalanceSample[] {
  if (samples.length <= limit)
    return samples
  const last = samples.length - 1
  const selected = new Set([0, last])
  for (let index = last; index > 0 && selected.size < limit; index -= 1) {
    const needed = Number(!selected.has(index - 1)) + Number(!selected.has(index))
    if (needed > limit - selected.size || !increased(atIndex(samples, index - 1), atIndex(samples, index)))
      continue
    selected.add(index - 1)
    selected.add(index)
  }
  const remaining = limit - selected.size
  if (remaining > 0) {
    const available = samples.map((_sample, index) => index).filter(index => !selected.has(index))
    for (let index = 1; index <= remaining; index += 1) {
      const offset = Math.round(index * (available.length + 1) / (remaining + 1)) - 1
      selected.add(atIndex(available, offset))
    }
  }
  return samples.filter((_sample, index) => selected.has(index))
}

function snapshotSamples(samples: readonly BalanceSample[], limit: number, view?: 'history' | BalanceSidebarRange): {
  samples: readonly BalanceSample[]
  windowSampleCount?: number
} {
  if (view === 'history')
    return { samples }
  const latest = samples.at(-1)
  if (view === undefined || latest === undefined) {
    return {
      samples: displaySamples(samples, limit),
    }
  }
  const cutoff = latest.time - Number(view) * DAY_MS
  const first = samples.findIndex(sample => sample.time >= cutoff)
  const start = first > 0 && samples.length - first === 1
    ? first - 1
    : first
  const windowed = samples.slice(start)
  return {
    samples: displaySamples(windowed, limit),
    windowSampleCount: windowed.length,
  }
}

/** Owns sampling, credential-change checks, and write settlement before disposal. */
export class BalanceEngine {
  private readonly lifetime = new AbortController()
  private readonly tagSecret = randomBytes(32)
  private tail: Promise<void> = Promise.resolve()
  private readonly historyViews = new Map<BalanceHistoryTag, ReturnType<BalanceHistoryStore['snapshot']>>()
  /** @param options - Provider-owned IO and validated limits. */
  constructor(private readonly options: BalanceEngineOptions) {}

  private historyTag(identity: BalanceIdentity): BalanceHistoryTag {
    return createHmac('sha256', this.tagSecret).update(identity.key).digest('hex') as BalanceHistoryTag
  }

  /**
   * Read cached history or append one successful API sample.
   * @param client - Request identity used by the account provider.
   * @param source - Local history only, or a fresh API observation.
   * @param view - Full history or the time window to downsample.
   * @returns Credential-free state; failures never fabricate a zero balance.
   */
  async read(client: AccountClientMetadata, source: 'local' | 'api', view?: 'history' | BalanceSidebarRange): Promise<BalanceSnapshot> {
    const operation = this.tail.then(async () => this.query(client, source, view)).then((result) => {
      const stored = this.options.history !== undefined && result.historyTag !== undefined && result.account !== null
        ? this.historyViews.get(result.historyTag)
        : undefined
      const projected = stored ?? snapshotSamples(result.samples, this.options.displayLimit, view)
      return {
        ...result,
        sampleCount: stored?.sampleCount ?? result.samples.length,
        samples: projected.samples,
        ...(projected.windowSampleCount === undefined
          ? {}
          : { windowSampleCount: projected.windowSampleCount }),
        ...(stored === undefined
          ? {}
          : { historyRevision: stored.historyRevision }),
      }
    })
    this.tail = operation.then(() => undefined, () => undefined)
    return operation
  }

  private async query(client: AccountClientMetadata, source: 'local' | 'api', view?: 'history' | BalanceSidebarRange): Promise<Omit<BalanceSnapshot, 'sampleCount'>> {
    let samples: readonly BalanceSample[] = []
    let identity: BalanceIdentity | null = null
    let failure: 'request' | 'storage' = 'request'
    try {
      this.lifetime.signal.throwIfAborted()
      identity = await this.options.identify(client, source === 'api')
      if (identity === null) {
        return {
          status: 'signed-out',
          source,
          account: null,
          samples,
        }
      }
      failure = 'storage'
      samples = this.options.history?.snapshot(identity.key, view, this.options.displayLimit).samples ?? this.options.read(identity.key) ?? []
      if (this.options.history !== undefined)
        this.historyViews.set(this.historyTag(identity), this.options.history.snapshot(identity.key, view, this.options.displayLimit))
      if (source === 'local') {
        return await this.snapshot(identity, source, samples.length === 0
          ? 'empty'
          : 'ready', samples)
      }
      failure = 'request'
      const wallets = await identity.query(AbortSignal.any([
        this.lifetime.signal,
        AbortSignal.timeout(this.options.timeoutMs),
      ]))
      this.lifetime.signal.throwIfAborted()
      if (wallets === null || !await identity.current()) {
        return {
          status: 'unavailable',
          source,
          account: null,
          samples: [],
          error: 'changed',
        }
      }
      const now = this.options.now()
      const sample = balanceSample.parse({ time: now, wallets })
      failure = 'storage'
      this.lifetime.signal.throwIfAborted()
      const next = this.options.history === undefined
        ? retainSamples([...samples, sample].slice(-this.options.limit), this.options.retention(), now)
        : (this.options.history.append(identity.key, sample, this.options.retention(), this.options.limit, now), this.options.history.snapshot(identity.key, view, this.options.displayLimit).samples)
      if (this.options.history === undefined)
        await this.options.write(identity.key, next)
      if (this.options.history !== undefined)
        this.historyViews.set(this.historyTag(identity), this.options.history.snapshot(identity.key, view, this.options.displayLimit))
      return await this.snapshot(identity, source, 'ready', next)
    }
    catch {
      return identity === null
        ? {
            status: 'unavailable',
            source,
            account: null,
            samples: [],
            error: failure,
          }
        : this.snapshot(identity, source, 'unavailable', samples, failure)
    }
  }

  private async snapshot(identity: BalanceIdentity, source: BalanceSnapshot['source'], status: BalanceSnapshot['status'], samples: readonly BalanceSample[], error?: BalanceSnapshot['error']): Promise<Omit<BalanceSnapshot, 'sampleCount'>> {
    if (!await identity.current().catch(() => false)) {
      return {
        status: 'unavailable',
        source,
        account: null,
        samples: [],
        error: 'changed',
      }
    }
    return {
      status,
      source,
      account: identity.account,
      historyTag: this.historyTag(identity),
      samples,
      ...(error === undefined
        ? {}
        : { error }),
    }
  }

  /** Read an exact local range and a bounded chart, independent of the provider polling loop. */
  async range(client: AccountClientMetadata, from: number, to: number): Promise<import('./types.ts').BalanceRangeSnapshot> {
    const operation = this.tail.then(async () => {
      this.lifetime.signal.throwIfAborted()
      const identity = await this.options.identify(client, false)
      if (identity === null || this.options.history === undefined)
        return { samples: [], sampleCount: 0, historyRevision: 0 }
      const result = this.options.history.range(identity.key, from, to, this.options.displayLimit)
      if (!await identity.current())
        return { samples: [], sampleCount: 0, historyRevision: 0 }
      return result
    })
    this.tail = operation.then(() => undefined, () => undefined)
    return operation
  }

  /** Stop admission and await every query and durable write before storage closes. @returns Quiescent completion. */
  async close(): Promise<void> {
    this.lifetime.abort()
    await this.tail
  }

  /**
   * Remove stored samples under the current identity.
   * @param client - Request identity used by the account provider.
   * @param request - Cleanup mode and its bound.
   * @param view - Full history or the time window to downsample.
   * @param expectedHistory - History shown when the user requested cleanup, when supplied by the client.
   * @returns The remaining history and its account tag.
   */
  async clear(client: AccountClientMetadata, request: BalanceCleanupRequest, view?: 'history' | BalanceSidebarRange, expectedHistory?: BalanceHistoryTag): Promise<BalanceCleanupSnapshot> {
    // Older clients omit the tag. Capture their target before waiting for pending writes.
    const target = this.lifetime.signal.aborted
      ? undefined
      : this.options.identify(client, false).catch(() => undefined)
    const operation = this.tail.then(async () => this.remove(await target, request, expectedHistory, view)).then((result) => {
      const stored = this.options.history !== undefined && result.historyTag !== undefined && result.account !== null
        ? this.historyViews.get(result.historyTag)
        : undefined
      const projected = stored ?? snapshotSamples(result.samples, this.options.displayLimit, view)
      return {
        ...result,
        sampleCount: stored?.sampleCount ?? result.samples.length,
        samples: projected.samples,
        ...(projected.windowSampleCount === undefined
          ? {}
          : { windowSampleCount: projected.windowSampleCount }),
        ...(stored === undefined
          ? {}
          : { historyRevision: stored.historyRevision }),
      }
    })
    this.tail = operation.then(() => undefined, () => undefined)
    return operation
  }

  private async remove(identity: BalanceIdentity | null | undefined, request: BalanceCleanupRequest, expectedHistory?: BalanceHistoryTag, view?: 'history' | BalanceSidebarRange): Promise<Omit<BalanceCleanupSnapshot, 'sampleCount'>> {
    if (identity === undefined) {
      return {
        status: 'unavailable',
        source: 'local',
        account: null,
        samples: [],
        error: 'storage',
      }
    }
    if (identity === null) {
      return expectedHistory === undefined
        ? {
            status: 'signed-out',
            source: 'local',
            account: null,
            samples: [],
          }
        : {
            status: 'unavailable',
            source: 'local',
            account: null,
            samples: [],
            error: 'changed',
          }
    }
    try {
      this.lifetime.signal.throwIfAborted()
      if ((expectedHistory !== undefined && expectedHistory !== this.historyTag(identity)) || !await identity.current()) {
        return {
          status: 'unavailable',
          source: 'local',
          account: null,
          samples: [],
          error: 'changed',
        }
      }
      this.lifetime.signal.throwIfAborted()
      let next: readonly BalanceSample[]
      if (this.options.history !== undefined) {
        this.options.history.clear(identity.key, request, this.options.now())
        const stored = this.options.history.snapshot(identity.key, view, this.options.displayLimit)
        this.historyViews.set(this.historyTag(identity), stored)
        next = stored.samples
      }
      else {
        next = cleanSamples(this.options.read(identity.key) ?? [], request, this.options.now())
        await this.options.write(identity.key, next)
      }
      return {
        ...await this.snapshot(identity, 'local', next.length === 0
          ? 'empty'
          : 'ready', next),
        cleanupApplied: true,
      }
    }
    catch {
      return {
        status: 'unavailable',
        source: 'local',
        account: null,
        samples: [],
        error: 'storage',
      }
    }
  }
}
