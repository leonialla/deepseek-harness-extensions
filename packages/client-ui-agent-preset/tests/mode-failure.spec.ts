import { Context } from '@deepseek-ai/cordis'
import { MemorySessionDataService } from '@deepseek-ai/dsh-agent-loop-testkit'
import { SessionId } from '@deepseek-ai/dsh-session'
import SessionProjections from '@deepseek-ai/dsh-session-projection'
import SessionStore from '@deepseek-ai/dsh-session-store'
import { expect, it } from 'vitest'
import { publishMemorySession } from '../../../tooling/test-support/memory-session.ts'
import { modeFailureProjection } from '../src/mode-failure-projection.ts'

it('summarizes completed outcomes on existing history and preserves failure until a later turn ends', async () => {
  const ctx = new Context()
  try {
    await ctx.plugin(SessionStore)
    if (!ctx.get('sessionData'))
      await ctx.plugin(MemorySessionDataService)
    await ctx.plugin(SessionProjections)
    const session = publishMemorySession(ctx)
    session.append('turn/start', { turn: 1 })
    session.append('turn/end', {
      turn: 1,
      reason: {
        kind: 'error',
        error: { code: 'REVIEW_FIXTURE', message: 'Fixture' },
      },
    })
    const handle = await ctx.sessionProjections.register(modeFailureProjection)
    const read = () => ctx.sessionProjections.snapshot(session).values.extensionModeFailure
    expect(read()).toBe(true)
    session.append('turn/start', { turn: 2 })
    expect(read()).toBe(true)
    session.append('turn/end', {
      turn: 2,
      reason: { kind: 'completed' },
    })
    expect(read()).toBe(false)
    const restored = publishMemorySession(ctx, SessionId('restored-stripe'), {
      seed: [
        ...session.snapshotEvents(),
      ],
    })
    expect(handle.stateOf(restored)).toBe(false)
  }
  finally {
    await ctx.fiber.dispose()
  }
})
