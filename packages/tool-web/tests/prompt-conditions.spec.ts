import { Context } from '@deepseek-ai/cordis'
import { mountAgentLoopTestDependencies, registerTestAgent, scopedAgent } from '@deepseek-ai/dsh-agent-loop-testkit'
import { SessionId } from '@deepseek-ai/dsh-session'
import * as NativeRegistry from '@deepseek-ai/dsh-tool-registry-native'
import { defineTool } from '@deepseek-ai/dsh-tools'
import { expect, it, vi } from 'vitest'
import { publishMemorySession } from '../../../tooling/test-support/memory-session.ts'
import * as Web from '../src/index.ts'

it('keeps Web guidance aligned with route readiness, root restrictions and definition ownership', async () => {
  const ctx = new Context()
  let ready = true
  let pending: Promise<boolean> | undefined
  ctx.provide('web', {
    searchReady: async () => pending ?? ready,
    fetchReady: async () => pending ?? ready,
  } as never)
  try {
    await mountAgentLoopTestDependencies(ctx)
    await ctx.plugin(Web, {})
    const agent = await scopedAgent(ctx, publishMemorySession(ctx, SessionId('web-guidance')))
    vi.spyOn(agent.model, 'current').mockReturnValue({ provider: 'fixture', model: 'fixture' })
    await registerTestAgent(ctx, agent)
    const sections = async () => (await ctx.systemPrompt.assemble({ agent, scope: agent })).sections
    const text = async (name: string) => (await sections()).find(section => section.name === `tool:${name}`)?.text
    expect(await text('web_search')).toContain('Follow up with web_fetch')
    expect(await text('web_fetch')).toContain('untrusted page content')
    let settle: (value: boolean) => void = () => {}
    pending = new Promise((resolve) => {
      settle = resolve
    })
    ctx.emit('web/providers-changed')
    expect(ctx.tools.get('web_search', agent)).toBeUndefined()
    expect(await text('web_fetch')).toBe('')
    pending = undefined
    ctx.emit('web/providers-changed')
    await vi.waitFor(() => {
      expect(ctx.tools.get('web_fetch', agent)).toBeDefined()
    })
    settle(false)
    await Promise.resolve()
    expect(await text('web_fetch')).toContain('untrusted page content')
    const masked = await agent.ctx.plugin(NativeRegistry, {
      allow: ['web_search'],
    })
    expect(await text('web_search')).toContain('source snippets')
    expect(await text('web_search')).not.toContain('web_fetch')
    expect(await text('web_fetch')).toBe('')
    const unshadow = agent.ctx.tools.register(defineTool({
      name: 'web_search',
      description: 'A different search implementation.',
      parameters: {},
      output: {
        schema: { type: 'string' },
        render: (_args, value) => [
          { type: 'text', text: value },
        ],
      },
      execute: async () => 'different result',
    }))
    expect(await text('web_search')).toBe('')
    unshadow()
    await masked.dispose()
    await agent.ctx.plugin(NativeRegistry, {})
    ready = false
    ctx.emit('web/providers-changed')
    await vi.waitFor(() => {
      expect(ctx.tools.get('web_search', agent)).toBeUndefined()
    })
    expect(await text('web_search')).toBe('')
    expect(await text('web_fetch')).toBe('')
    ready = true
    ctx.emit('web/providers-changed')
    await vi.waitFor(() => {
      expect(ctx.tools.get('web_fetch', agent)).toBeDefined()
    })
    expect(await text('web_search')).toContain('Follow up with web_fetch')
  }
  finally {
    await ctx.fiber.dispose()
  }
})
