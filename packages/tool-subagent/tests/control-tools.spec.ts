import { Context } from '@deepseek-ai/cordis'
import { mountAgentLoopTestDependencies, mountAgentLoopTestHarness } from '@deepseek-ai/dsh-agent-loop-testkit'
import { createUserMessage, ToolCallId } from '@deepseek-ai/dsh-llm'
import { SessionId } from '@deepseek-ai/dsh-session'
import { executeToolFixture } from '@deepseek-ai/dsh-tool-testkit'
import { expect, it } from 'vitest'
import * as Control from '../src/control.ts'

it('keeps inbox waiting non-consuming, ignores already reported input and cancels waits on unload', async () => {
  const ctx = new Context()
  ctx.provide('subagents', {} as never)
  try {
    await mountAgentLoopTestDependencies(ctx)
    const control = await ctx.plugin(Control, {})
    const loop = await mountAgentLoopTestHarness(ctx)
    const agent = await loop.create(SessionId('wait-control'))
    const message = () => createUserMessage({
      source: { kind: 'user' },
      content: [
        { type: 'text', text: 'Fixture steering.' },
      ],
    })
    const wait = async (id: string, timeout_ms = 10_000) => executeToolFixture(ctx, {
      name: 'wait_agent',
      arguments: { timeout_ms },
      agent,
      signal: new AbortController().signal,
      callId: ToolCallId(id),
    })
    agent.inbox.append('next-step', message())
    expect((await wait('same-call')).value).toEqual({ timedOut: false })
    expect(agent.inbox.nextStep).toHaveLength(1)
    let settled = false
    const repeated = wait('same-call').then((result) => {
      settled = true
      return result
    })
    await new Promise<void>(resolve => setTimeout(resolve, 0))
    expect(settled).toBe(false)
    agent.inbox.append('next-step', message())
    expect((await repeated).value).toEqual({ timedOut: false })
    expect(agent.inbox.nextStep).toHaveLength(2)
    expect((await wait('bad-timeout', 1)).isError).toBe(true)
    agent.inbox.clear()
    const cancelled = wait('unload')
    await new Promise<void>(resolve => setTimeout(resolve, 0))
    await control.dispose()
    const result = await cancelled
    expect(result.isError).toBe(true)
    expect(JSON.stringify(result)).toContain('WAIT_UNAVAILABLE')
  }
  finally {
    await ctx.fiber.dispose()
  }
})
