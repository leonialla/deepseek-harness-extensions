import type { SpendPauseId } from '@dsh-extensions/spend-limit/types'
import type { RecoveryServices } from '../src/types.ts'
import { Context } from '@deepseek-ai/cordis'
import AgentLoop from '@deepseek-ai/dsh-agent-loop'
import { createTestAgent, mountAgentLoopTestDependencies } from '@deepseek-ai/dsh-agent-loop-testkit'
import { brandString } from '@deepseek-ai/dsh-brand'
import { SessionId } from '@deepseek-ai/dsh-session'
import { RemoteError } from '@deepseek-ai/dsh-typert-protocol'
import { describe, expect, it, vi } from 'vitest'
import { restorationFor } from '../src/index.ts'

const claim = {
  id: brandString<SpendPauseId>('pause'),
  sessionId: SessionId('recovery'),
}

describe('ordinary conversation recovery', () => {
  it('retains the original Agent owner and requires its durable flush before acknowledgement', async () => {
    const ctx = new Context()
    try {
      await mountAgentLoopTestDependencies(ctx)
      await ctx.plugin(AgentLoop, { agents: [] })
      const agent = await createTestAgent(ctx, claim.sessionId)
      const flush = vi.fn(async () => false)
      const services: RecoveryServices = {
        controller: {
          resolveAgent: vi.fn(async () => ({ agent })),
        },
        sessions: { flush },
      }
      const restore = restorationFor(services)
      const target = await restore(claim, new AbortController().signal)
      if (typeof target === 'string')
        throw new TypeError('Conversation was not restored')
      expect(target.agent).toBe(agent)
      await expect(target.flush()).rejects.toMatchObject({ code: 'SPEND_CONTINUATION_NOT_DURABLE' })
      expect(flush).toHaveBeenCalledWith(agent.session)
      flush.mockResolvedValue(true)
      await expect(target.flush()).resolves.toBeUndefined()
    }
    finally {
      await ctx.fiber.dispose()
    }
  })

  it('retires a missing conversation but leaves a held writer pending', async () => {
    const failure = new RemoteError('session/not-found', 'Missing conversation', { sessionId: claim.sessionId })
    const resolveAgent = vi.fn<RecoveryServices['controller']['resolveAgent']>(async () => ({ error: failure }))
    const restore = restorationFor({
      controller: { resolveAgent },
      sessions: {
        flush: vi.fn(),
      },
    })
    expect(await restore(claim, new AbortController().signal)).toBe('missing')
    resolveAgent.mockResolvedValue({
      error: new RemoteError('session/writer-held', 'Writer is held', { sessionId: claim.sessionId }),
    })
    await expect(restore(claim, new AbortController().signal)).rejects.toMatchObject({ code: 'session/writer-held' })
  })

  it('never starts a cold restore after cancellation', async () => {
    const resolveAgent = vi.fn<RecoveryServices['controller']['resolveAgent']>()
    const restore = restorationFor({
      controller: { resolveAgent },
      sessions: {
        flush: vi.fn(),
      },
    })
    const signal = AbortSignal.abort(new Error('unloaded'))
    await expect(restore(claim, signal)).rejects.toThrow('unloaded')
    expect(resolveAgent).not.toHaveBeenCalled()
  })
})
