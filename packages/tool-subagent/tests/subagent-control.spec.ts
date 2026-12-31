import type { Agent } from '@deepseek-ai/dsh-agent'
import type {} from '../../../tooling/test-support/runtime-context.ts'
import { Context } from '@deepseek-ai/cordis'
import { mountAgentLoopTestDependencies, scopedAgent } from '@deepseek-ai/dsh-agent-loop-testkit'
import { createUserMessage } from '@deepseek-ai/dsh-llm'
import { createScope } from '@deepseek-ai/dsh-scope'
import { SessionId } from '@deepseek-ai/dsh-session'
import * as NativeRegistry from '@deepseek-ai/dsh-tool-registry-native'
import { describe, expect, it, vi } from 'vitest'
import { publishMemorySession } from '../../../tooling/test-support/memory-session.ts'
import * as Control from '../src/control.ts'

describe('source-owned subagent identity', () => {
  it('recognizes PTC bindings and removes identity when those bindings are restricted', async () => {
    const ctx = new Context()
    ctx.provide('subagents', {
      namesOf: () => ({ self: 'lead' }),
    } as never)
    ctx.provide('agentTeams', {
      isEnabled: () => true,
    } as never)
    ctx.provide('ptcRuntime', { language: 'typescript', programFormat: 'typescript', retainsState: false } as never)
    try {
      await mountAgentLoopTestDependencies(ctx, {
        tools: { mode: 'ptc' },
      })
      await ctx.plugin(Control, {})
      const agent = await scopedAgent(ctx, publishMemorySession(ctx, SessionId('identity-ptc')))
      const text = async () => (await ctx.systemPrompt.assemble({ agent, scope: agent })).contexts.find(context => context.name === 'subagent:identity')?.text
      expect(ctx.tools.get('send_message', agent)).toBeUndefined()
      expect(ctx.tools.get('run_code', agent)).toBeDefined()
      expect(await text()).toContain('Your name is "lead"')
      expect(await text()).toContain('active tool interface')
      agent.ctx.tools.restrict({ allow: [] })
      expect(await text()).toBe('')
    }
    finally {
      await ctx.fiber.dispose()
    }
  })

  it('tracks the live Team switch per Agent, keeps tools available, and clears old identity on replay', async () => {
    const ctx = new Context()
    let enabled = false
    const namesOf = vi.fn(() => ({ self: 'lead' }))
    ctx.provide('subagents', { namesOf } as never)
    ctx.provide('agentTeams', {
      isEnabled: () => enabled,
    } as never)
    try {
      await mountAgentLoopTestDependencies(ctx)
      await ctx.plugin(Control, { interrupt: false })
      const agent = await scopedAgent(ctx, publishMemorySession(ctx, SessionId('identity-root')))
      const contexts = async () => (await ctx.systemPrompt.assemble({ agent, scope: agent })).contexts.filter(context => context.name === 'subagent:identity' && context.text !== '')
      expect(await contexts()).toEqual([])
      expect(ctx.tools.get('send_message', agent)).toBeDefined()
      expect(ctx.tools.get('list_agents', agent)).toBeDefined()
      expect(ctx.tools.get('wait_agent', agent)).toBeDefined()
      expect(ctx.tools.get('interrupt_agent', agent)).toBeUndefined()
      enabled = true
      expect((await contexts())[0]?.text).toContain('Your name is "lead"')
      const identity = (await contexts()).map(({ name, text }) => ({ name, text }))
      const admitted = createUserMessage({
        source: { kind: 'runtime-context', form: 'snapshot', sections: identity },
        content: [
          {
            type: 'text',
            text: identity.map(section => section.text).join('\n'),
          },
        ],
      })
      agent.session.append('user/message', admitted, { surfaceOp: 'append' })
      enabled = false
      expect(await contexts()).toEqual([])
      expect((await ctx.systemPrompt.assemble()).contexts.every(context => context.name !== 'subagent:identity' || !context.text)).toBe(true)
      // Restoring an ordinary root does not itself enable collaboration.
      const restored = await scopedAgent(ctx, publishMemorySession(ctx, SessionId('identity-restored'), {
        seed: agent.session.snapshotEvents(),
      }))
      expect((await ctx.systemPrompt.assemble({ agent: restored, scope: restored })).contexts.find(context => context.name === 'subagent:identity')?.text).toBe('')
    }
    finally {
      await ctx.fiber.dispose()
    }
  })

  it('keeps actual delegated identity but mentions only tools visible in the current scope', async () => {
    const ctx = new Context()
    ctx.provide('subagents', {
      namesOf: () => ({ self: 'reviewer', parent: 'lead' }),
    } as never)
    ctx.provide('agentTeams', {
      isEnabled: () => false,
    } as never)
    try {
      await mountAgentLoopTestDependencies(ctx)
      await ctx.plugin(Control, {})
      const agent = await scopedAgent(ctx, publishMemorySession(ctx, SessionId('identity-child')))
      const text = async () => (await ctx.systemPrompt.assemble({ agent, scope: agent })).contexts.find(context => context.name === 'subagent:identity')?.text
      expect(await text()).toContain('delegated by agent "lead"')
      expect(await text()).toContain('Return a self-contained final answer')
      expect(await text()).toContain('the runtime delivers it to the delegating agent')
      expect(await text()).not.toContain('When you finish, use send_message')
      await agent.ctx.plugin(NativeRegistry, {
        allow: ['list_agents'],
      })
      expect(await text()).toContain('list_agents')
      expect(await text()).not.toContain('send_message')
      expect(await text()).toContain('Return a self-contained final answer')
      const key = {}
      const restricted = createScope(agent.ctx, key, { parent: agent })
      try {
        await restricted.ctx.plugin(NativeRegistry, { allow: [] })
        expect((await ctx.systemPrompt.assemble({ agent, scope: key })).contexts.find(context => context.name === 'subagent:identity')?.text).toBe('')
      }
      finally {
        await restricted.dispose()
      }
    }
    finally {
      await ctx.fiber.dispose()
    }
  })

  it('omits an unavailable tree identity and propagates unexpected service failures', async () => {
    const ctx = new Context()
    const namesOf = vi.fn<(agent: Agent) => { self: string }>(() => {
      throw Object.assign(new Error('No live root'), { name: 'SubagentError', code: 'UNAUTHORIZED' })
    })
    ctx.provide('subagents', { namesOf } as never)
    try {
      await mountAgentLoopTestDependencies(ctx)
      await ctx.plugin(Control, {})
      const agent = await scopedAgent(ctx, publishMemorySession(ctx, SessionId('identity-no-root')))
      expect((await ctx.systemPrompt.assemble({ agent, scope: agent })).contexts.find(context => context.name === 'subagent:identity')?.text).toBe('')
      namesOf.mockImplementation(() => {
        throw new Error('Unexpected service failure')
      })
      await expect(ctx.systemPrompt.assemble({ agent, scope: agent })).rejects.toThrow('Unexpected service failure')
    }
    finally {
      await ctx.fiber.dispose()
    }
  })
})
