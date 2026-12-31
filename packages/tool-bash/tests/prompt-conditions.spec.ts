import { Context } from '@deepseek-ai/cordis'
import { mountAgentLoopTestDependencies, scopedAgent } from '@deepseek-ai/dsh-agent-loop-testkit'
import { LocalBashExecutor } from '@deepseek-ai/dsh-bash-local'
import { SessionId } from '@deepseek-ai/dsh-session'
import * as ShellEnvironment from '@deepseek-ai/dsh-shell-env'
import LocalSubprocess from '@deepseek-ai/dsh-subprocess-local'
import * as NativeRegistry from '@deepseek-ai/dsh-tool-registry-native'
import { defineTool } from '@deepseek-ai/dsh-tools'
import { expect, it } from 'vitest'
import { publishMemorySession } from '../../../tooling/test-support/memory-session.ts'
import * as Pwsh from '../../tool-pwsh/src/index.ts'
import * as Bash from '../src/index.ts'

it.each([
  { tool: 'bash', plugin: Bash },
  { tool: 'pwsh', plugin: Pwsh },
])('offers $tool guidance only for its visible owned definition, and withdraws old guidance once', async ({ tool, plugin }) => {
  const ctx = new Context()
  try {
    await mountAgentLoopTestDependencies(ctx, { workingDirectory: true })
    await ctx.plugin(LocalSubprocess)
    await ctx.plugin(ShellEnvironment)
    await ctx.plugin(LocalBashExecutor, {})
    const fiber = await ctx.plugin(plugin, { enableRunInBackground: false })
    const agent = await scopedAgent(ctx, publishMemorySession(ctx, SessionId(`guidance-${tool}`)))
    const assemble = async () => ctx.systemPrompt.assemble({ agent, scope: agent, session: agent.session })
    const text = async () => (await assemble()).sections.find(section => section.name === `tool:${tool}`)?.text
    expect(await text()).toContain('exit code: N')
    if (tool === 'pwsh') {
      expect(await text()).toContain('a killed process')
      expect(ctx.tools.get(tool, agent)?.description).not.toContain('force-killed command')
    }
    for (const update of (await assemble()).systemUpdates(false))
      agent.session.append('system/message', { turn: 1, step: 1, message: update.message }, update.intent)
    const masked = await agent.ctx.plugin(NativeRegistry, { allow: [] })
    expect(await text()).toBe('')
    const updates = (await assemble()).systemUpdates(false)
    expect(updates.flatMap(update => update.message.content).some(block => block.type === 'text' && block.text.includes(`earlier instructions from tool:${tool} no longer apply`))).toBe(true)
    for (const update of updates)
      agent.session.append('system/message', { turn: 1, step: 1, message: update.message }, update.intent)
    expect((await assemble()).systemUpdates(false)).toEqual([])
    await masked.dispose()
    await agent.ctx.plugin(NativeRegistry, {})
    expect(await text()).toContain('exit code: N')
    const unshadow = agent.ctx.tools.register(defineTool({
      name: tool,
      description: 'Different implementation with its own result format.',
      parameters: {},
      output: {
        schema: { type: 'string' },
        render: (_args, value) => [
          { type: 'text', text: value },
        ],
      },
      execute: async () => 'different result',
    }))
    expect(await text()).toBe('')
    unshadow()
    expect(await text()).toContain('exit code: N')
    await fiber.dispose()
    expect((await assemble()).sections.some(section => section.name === `tool:${tool}` && section.text.includes('exit code: N'))).toBe(false)
  }
  finally {
    await ctx.fiber.dispose()
  }
})
