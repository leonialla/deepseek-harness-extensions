import type { GenerateOptions, StreamChunk } from '@deepseek-ai/dsh-llm'
import type { SessionEvent } from '@deepseek-ai/dsh-session'
import type { SpendChange } from '../src/types.ts'
import { Context } from '@deepseek-ai/cordis'
import { MemorySessionDataService } from '@deepseek-ai/dsh-agent-loop-testkit'
import LlmRuntime, { LlmAdapter } from '@deepseek-ai/dsh-llm'
import { SessionId, SessionSeq } from '@deepseek-ai/dsh-session'
import SessionProjections from '@deepseek-ai/dsh-session-projection'
import SessionQueryEngine from '@deepseek-ai/dsh-session-query'

import SessionStore from '@deepseek-ai/dsh-session-store'
import { expect, it, vi } from 'vitest'
import { publishMemorySession } from '../../../tooling/test-support/memory-session.ts'
import * as spending from '../src/index.ts'
import { DEFAULT_PREFERENCES } from '../src/ledger.ts'
import { DEFAULT_RATES } from '../src/pricing.ts'

class BillingSessionQuery extends SessionQueryEngine {
  override searchSessions(): never {
    throw new Error('Search is not used for billing')
  }

  override searchEvents(): never {
    throw new Error('Search is not used for billing')
  }
}

function header(seq: number): SessionEvent<'request/header'> {
  return {
    seq: SessionSeq(seq),
    time: seq * 1000,
    type: 'request/header',
    data: {
      reason: 'initial',
      header: {
        config: { provider: 'deepseek-official', model: 'deepseek-flash' },
      },
    },
  }
}
function attempt(seq: number, step = 1): SessionEvent<'assistant/attempt'> {
  return {
    seq: SessionSeq(seq),
    time: seq * 1000,
    type: 'assistant/attempt',
    data: {
      turn: 1,
      step,
      stream: [
        {
          type: 'chunk',
          time: 0,
          chunk: {
            type: 'usage',
            usage: { inputTokens: 100, outputTokens: 20 },
          },
        },
      ],
    },
  }
}

/** Read one frame, failing the test when the stream ended. */
async function nextFrame(stream: AsyncIterator<SpendChange>): Promise<SpendChange> {
  const frame = await stream.next()
  if (frame.done === true)
    throw new Error('the change stream ended')
  return frame.value
}

async function setup(): Promise<Context> {
  const ctx = new Context()
  await ctx.plugin(SessionStore)
  if (!ctx.get('sessionData'))
    await ctx.plugin(MemorySessionDataService)
  await ctx.plugin(SessionProjections)
  await ctx.plugin(BillingSessionQuery)
  await ctx.plugin(LlmRuntime)
  await ctx.plugin(spending, { path: ':memory:', pollMs: 1000, rates: DEFAULT_RATES })
  return ctx
}

it('reads one conversation for an incremental refresh and reports a missing one', async () => {
  const ctx = await setup()
  try {
    const session = publishMemorySession(ctx)
    session.append('request/header', header(0).data)
    session.append('assistant/attempt', attempt(1).data)
    const series = await ctx.spendLimit.sessionCost(session.id)
    expect(series).toMatchObject({ sessionId: session.id, billingId: session.id, origin: 'main' })
    expect(series?.requests).toMatchObject([
      { kind: 'answer', cost: 360 },
    ])
    expect(await ctx.spendLimit.sessionCost(SessionId('missing-conversation'))).toBeNull()
  }
  finally {
    await ctx.fiber.dispose()
  }
})

it('keeps quick questions on the parent bill while retaining their distinct origin', async () => {
  const ctx = await setup()
  try {
    const parent = SessionId('main-conversation')
    const quick = publishMemorySession(ctx, SessionId('session-btw-6e848053-8138-4b69-890c-ab001ce57e22'), {
      meta: { parentSession: parent, origin: 'side' },
    })
    quick.append('request/header', header(0).data)
    quick.append('assistant/attempt', attempt(1).data)
    expect(await ctx.spendLimit.sessionCost(quick.id)).toMatchObject({ billingId: parent, origin: 'btw' })
  }
  finally {
    await ctx.fiber.dispose()
  }
})

it('streams the current state, then one frame per coalesced change', async () => {
  const ctx = await setup()
  try {
    const session = publishMemorySession(ctx)
    session.append('request/header', header(0).data)
    const stream = ctx.spendLimit.watch(new AbortController().signal)[Symbol.asyncIterator]()
    expect(await nextFrame(stream)).toMatchObject({ revision: 1, sessions: [] })
    await ctx.spendLimit.configure({
      ...DEFAULT_PREFERENCES,
      enabledPeriods: ['1d'],
    })
    const configured = await nextFrame(stream)
    expect(configured.revision).toBeGreaterThan(1)
    expect(configured.sessions).toEqual([])
    session.append('assistant/attempt', attempt(1).data)
    const marked = await nextFrame(stream)
    expect(marked.sessions).toEqual([session.id])
    await ctx.spendLimit.forgetSession(session.id)
    const forgotten = await nextFrame(stream)
    expect(forgotten.sessions).toEqual([session.id])
    expect(forgotten.revision).toBeGreaterThan(marked.revision)
    await stream.return?.(undefined)
  }
  finally {
    await ctx.fiber.dispose()
  }
})

it('streams in-flight live usage while spend limits are disabled', async () => {
  const ctx = await setup()
  vi.useFakeTimers()
  const release = Promise.withResolvers<undefined>()
  class LiveAdapter extends LlmAdapter {
    override async* stream(_request: GenerateOptions): AsyncGenerator<StreamChunk> {
      yield { type: 'text-delta', index: 0, text: 'hello' }
      vi.advanceTimersByTime(200)
      yield {
        type: 'usage',
        usage: { inputTokens: 100, outputTokens: 40 },
      }
      await release.promise
      yield {
        type: 'usage',
        usage: { inputTokens: 100, outputTokens: 40 },
      }
      yield {
        type: 'finish',
        reason: { kind: 'stop' },
      }
    }
  }
  ctx.llm.registerAdapter(['deepseek-official'], new LiveAdapter())
  try {
    const session = publishMemorySession(ctx)
    const watch = ctx.spendLimit.watch(new AbortController().signal)[Symbol.asyncIterator]()
    const opening = await nextFrame(watch)
    expect(opening.snapshot.preferences.enabledPeriods).toEqual([])
    expect(opening.snapshot.live).toBeUndefined()

    const active = ctx.llm.stream({
      provider: 'deepseek-official',
      model: 'deepseek-flash',
      sessionId: session.id,
      messages: [],
      maxTokens: 256,
    })[Symbol.asyncIterator]()
    expect((await active.next()).value).toEqual({ type: 'text-delta', index: 0, text: 'hello' })
    const started = await nextFrame(watch)
    expect(started.snapshot.live).toBeUndefined()

    const secondChunk = active.next()
    await vi.advanceTimersByTimeAsync(1000)
    const inFlight = await nextFrame(watch)
    expect(inFlight.snapshot.live).toEqual([
      expect.objectContaining({ sessionId: session.id }),
    ])

    release.resolve(undefined)
    while (!(await secondChunk).done && !(await active.next()).done) {
      // Drain remaining chunks so the observed reader detaches cleanly.
    }
    const settled = await nextFrame(watch)
    expect(settled.snapshot.live).toBeUndefined()
    await watch.return?.(undefined)
  }
  finally {
    release.resolve(undefined)
    vi.useRealTimers()
    await ctx.fiber.dispose()
  }
})
