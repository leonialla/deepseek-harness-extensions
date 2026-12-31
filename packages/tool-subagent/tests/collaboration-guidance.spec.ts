import { Context } from '@deepseek-ai/cordis'
import { mountAgentLoopTestDependencies, registerTestAgent, scopedAgent } from '@deepseek-ai/dsh-agent-loop-testkit'
import { SessionId } from '@deepseek-ai/dsh-session'
import * as NativeRegistry from '@deepseek-ai/dsh-tool-registry-native'
import { describe, expect, it } from 'vitest'
import { publishMemorySession } from '../../../tooling/test-support/memory-session.ts'
import * as Delegation from '../src/index.ts'
import * as Team from '../src/team.ts'

describe('collaboration guidance at the owning sources', () => {
  it('emits one applicable delegation section only in Team mode, and suppresses inaccessible depth notices', async () => {
    const ctx = new Context()
    let enabled = false
    const selection: { active: boolean, pending?: boolean } = { active: false }
    ctx.provide('subagents', {
      getProvider: () => ({
        name: 'fixture',
        inheritsParentContext: false,
        continuable: true,
        capabilities: { depthLimit: true, agentOptions: false },
      }),
      resolveMaxDepth: () => 0,
    } as never)
    ctx.provide('agentTeams', {
      isEnabled: () => enabled,
    } as never)
    ctx.provide('planMode', {
      get: () => selection,
    } as never)
    try {
      await mountAgentLoopTestDependencies(ctx)
      await ctx.plugin({ ...Delegation }, { provider: 'fixture', toolName: 'subagent' })
      await ctx.plugin({ ...Delegation }, { provider: 'fixture', toolName: 'subagent_fork' })
      const agent = await scopedAgent(ctx, publishMemorySession(ctx, SessionId('delegation-guidance')))
      const assemble = async () => ctx.systemPrompt.assemble({ agent, scope: agent, session: agent.session })
      const policy = async () => (await assemble()).sections.filter(section => section.name === 'tool:subagent' && section.text !== '')
      expect(await policy()).toEqual([])
      expect(ctx.tools.get('subagent', agent)).toBeDefined()
      expect(ctx.tools.get('send_message', agent)).toBeUndefined()
      expect(ctx.tools.get('subagent', agent)?.description).toContain('when a messaging tool is available in the active interface')
      expect(ctx.tools.get('subagent', agent)?.description).not.toContain('Use `send_message`')
      enabled = true
      expect(await policy()).toHaveLength(1)
      expect((await policy())[0]?.text).toContain('subagent or subagent_fork')
      for (const update of (await assemble()).systemUpdates(false))
        agent.session.append('system/message', { turn: 1, step: 1, message: update.message }, update.intent)
      enabled = false
      const updates = (await assemble()).systemUpdates(false)
      expect(updates.flatMap(update => update.message.content).some(block => block.type === 'text' && block.text.includes('earlier instructions from tool:subagent no longer apply'))).toBe(true)
      for (const update of updates)
        agent.session.append('system/message', { turn: 1, step: 1, message: update.message }, update.intent)
      expect((await assemble()).systemUpdates(false)).toEqual([])
      enabled = true
      selection.pending = true
      expect(await policy()).toEqual([])
      selection.active = true
      selection.pending = false
      expect(await policy()).toHaveLength(1)
      expect((await assemble()).contexts.some(context => context.name.endsWith(':depth') && context.text !== '')).toBe(true)
      await agent.ctx.plugin(NativeRegistry, { allow: [] })
      expect(await policy()).toEqual([])
      expect((await assemble()).contexts.filter(context => context.name.endsWith(':depth')).every(context => context.text === '')).toBe(true)
    }
    finally {
      await ctx.fiber.dispose()
    }
  })

  it('requires active Team mode, the full task surface and an effective non-plan selection', async () => {
    const ctx = new Context()
    let enabled = false
    const selection: { active: boolean, pending?: boolean } = { active: false }
    ctx.provide('subagents', {} as never)
    ctx.provide('agentTeams', {
      isEnabled: () => enabled,
    } as never)
    ctx.provide('planMode', {
      get: () => selection,
    } as never)
    try {
      await mountAgentLoopTestDependencies(ctx)
      await ctx.plugin(Team, {})
      const agent = await scopedAgent(ctx, publishMemorySession(ctx, SessionId('team-guidance')))
      await registerTestAgent(ctx, agent)
      const text = async () => (await ctx.systemPrompt.assemble({ agent, scope: agent })).sections.find(section => section.name === 'team:policy')?.text
      expect(await text()).toBe('')
      enabled = true
      agent.session.append('team/mode', { enabled: true })
      expect(await text()).toContain('Agent Teams is available')
      // Writing and other task-only compositions have no messaging or discovery tool.
      expect(await text()).not.toContain('send_message')
      expect(await text()).not.toContain('list_agents')
      selection.pending = true
      expect(await text()).toBe('')
      selection.active = true
      selection.pending = false
      expect(await text()).toContain('Agent Teams is available')
      await agent.ctx.plugin(NativeRegistry, {
        allow: ['team_task_list'],
      })
      expect(await text()).toBe('')
      enabled = false
      agent.session.append('team/mode', { enabled: false })
      expect(ctx.tools.get('team_task_list', agent)).toBeUndefined()
      expect(await text()).toBe('')
    }
    finally {
      await ctx.fiber.dispose()
    }
  })
})
