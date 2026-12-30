import type { TurnEndReason } from '@deepseek-ai/dsh-session'
import { Context } from '@deepseek-ai/cordis'
import { MemorySessionDataService } from '@deepseek-ai/dsh-agent-loop-testkit'
import { createUserMessage } from '@deepseek-ai/dsh-llm'
import { SessionId } from '@deepseek-ai/dsh-session'
import SessionProjections from '@deepseek-ai/dsh-session-projection'
import SessionStore from '@deepseek-ai/dsh-session-store'
import { expect, it } from 'vitest'
import { publishMemorySession } from '../../../tooling/test-support/memory-session.ts'
import { predictionTurnProjection } from '../src/prediction-turn.ts'

it('replays successful completion boundaries and clears them for new input, new turns and unsuccessful endings', async () => {
  const ctx = new Context()
  try {
    await ctx.plugin(SessionStore)
    if (!ctx.get('sessionData'))
      await ctx.plugin(MemorySessionDataService)
    await ctx.plugin(SessionProjections)
    const handle = await ctx.sessionProjections.register(predictionTurnProjection)
    const session = publishMemorySession(ctx)
    const read = () => ctx.sessionProjections.snapshot(session).values.extensionInputPredictionTurn
    expect(read()).toBeNull()
    session.append('turn/start', { turn: 1 })
    expect(read()).toBeNull()
    const completed = session.append('turn/end', {
      turn: 1,
      reason: { kind: 'completed' },
    })
    expect(read()).toBe(completed.seq)
    const restored = publishMemorySession(ctx, SessionId('restored-prediction'), {
      seed: [
        ...session.snapshotEvents(),
      ],
    })
    expect(handle.stateOf(restored)).toBe(completed.seq)
    session.append('user/message', createUserMessage({
      source: { kind: 'user' },
      content: [
        { type: 'text', text: 'My own next question' },
      ],
    }), { surfaceOp: 'append' })
    expect(read()).toBeNull()
    const endings: TurnEndReason[] = [
      {
        kind: 'error',
        error: { code: 'OFFLINE', message: 'Fixture' },
      },
      {
        kind: 'aborted',
        reason: { kind: 'user' },
      },
      { kind: 'blocked' },
      { kind: 'max-tokens' },
    ]
    for (const [index, reason] of endings.entries()) {
      session.append('turn/start', { turn: index + 2 })
      session.append('turn/end', { turn: index + 2, reason })
      expect(read()).toBeNull()
    }
    session.append('turn/start', { turn: 6 })
    const next = session.append('turn/end', {
      turn: 6,
      reason: { kind: 'completed' },
    })
    expect(read()).toBe(next.seq)
    session.append('turn/start', { turn: 7 })
    expect(read()).toBeNull()
  }
  finally {
    await ctx.fiber.dispose()
  }
})
