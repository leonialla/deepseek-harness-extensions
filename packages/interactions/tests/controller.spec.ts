import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { Context } from '@deepseek-ai/cordis'
import { installModelSelection } from '@deepseek-ai/dsh-agent'
import AgentLoop from '@deepseek-ai/dsh-agent-loop'
import { mountAgentLoopTestDependencies } from '@deepseek-ai/dsh-agent-loop-testkit'
import RemoteAccess from '@deepseek-ai/dsh-api-remote-access'
import PermissionPresets from '@deepseek-ai/dsh-permission-presets'
import SandboxPolicy from '@deepseek-ai/dsh-sandbox-policy'
import { SessionId } from '@deepseek-ai/dsh-session'
import * as SessionPersistence from '@deepseek-ai/dsh-session-persistence-jsonl'
import SessionQuery from '@deepseek-ai/dsh-session-query'
import Typert from '@deepseek-ai/dsh-typert-registry'
import Approval from '@deepseek-ai/dsh-user-approval'
import { expect, it, vi } from 'vitest'
import Interactions from '../src/index.ts'
import { interactionsRemote } from '../src/remote.ts'

it('publishes one durable side generation, resets without deleting history and pins quick questions read-only', async () => {
  const root = await mkdtemp(join(tmpdir(), 'dsh-interactions-'))
  const ctx = new Context()
  try {
    await ctx.plugin(SessionPersistence, { root })
    await mountAgentLoopTestDependencies(ctx)
    await ctx.plugin(Typert)
    await ctx.plugin(RemoteAccess)
    await ctx.plugin(SessionQuery, [])
    await ctx.plugin(Approval, { policy: 'never' })
    ctx.provide('shell', { sandboxMode: 'danger-full-access' })
    await ctx.plugin(SandboxPolicy, { mode: 'danger-full-access', workspaceRoot: root })
    await ctx.plugin(PermissionPresets, {
      presets: {
        'read-only': { sandbox: 'read-only', approval: 'ask' },
        'danger-full-access': { sandbox: 'danger-full-access', approval: 'never' },
      },
    })
    ctx.provide('sessionController', {
      resolveAgent: async (id: SessionId) => {
        const agent = ctx.agents.get(id)
        if (!agent)
          throw new Error('Session is unavailable')
        return { agent }
      },
    })
    ctx.provide('agentPresets', {
      mount: async () => {
        throw new Error('This fixture does not declare presets')
      },
    })
    await ctx.plugin(AgentLoop, { agents: [] })
    const controllerFiber = ctx.plugin(Interactions, {})
    await controllerFiber
    const parent = await ctx.agents.create({
      sessionId: SessionId('parent'),
      meta: { cwd: root },
      agentOptions: { provider: 'fixture', model: 'fixture' },
      setup: (scope) => {
        installModelSelection(scope)
      },
    })
    await ctx.sessions.flush(parent.agent.session)
    const controller = ctx.interactions
    const signal = new AbortController().signal
    const opened = await Promise.all([
      controller.execute({ kind: 'side', sessionId: parent.agent.id }, signal),
      controller.execute({ kind: 'side', sessionId: parent.agent.id }, signal),
    ])
    expect(opened[0]).toEqual(opened[1])
    const first = opened[0].sessionId
    expect(ctx.agents.get(first)?.session.header).toMatchObject({ origin: 'side', parentSession: parent.agent.id })
    const reset = await controller.execute({ kind: 'reset', sessionId: first, cause: 'manual' }, signal)
    expect(reset.sessionId).not.toBe(first)
    expect(await ctx.sessionPersistence.stat(first)).toBeDefined()
    expect((await controller.execute({ kind: 'reset', sessionId: first, cause: 'manual' }, signal)).sessionId).toBe(reset.sessionId)
    expect((await controller.execute({ kind: 'reset', sessionId: reset.sessionId, cause: 'close' }, signal)).sessionId).toBe(reset.sessionId)
    const quick = await controller.execute({ kind: 'btw', sessionId: parent.agent.id }, signal)
    const agent = ctx.agents.get(quick.sessionId)!
    expect(ctx.sandboxPolicy.resolve({ session: agent.session }).mode).toBe('read-only')
    expect(agent.session.snapshotEvents().find(event => event.type === 'permission/preset')?.data).toEqual({ preset: 'read-only' })
    for (const complete of [false, true]) {
      const disposePersona = ctx.systemPrompt.section({
        name: 'deployment:persona-prefix',
        order: 0,
        text: 'Chat persona.',
        complete,
      })
      const restoreContext = ctx.systemPrompt.suppressRuntimeContext()
      try {
        const assembly = await ctx.systemPrompt.assemble({ scope: agent, agent, session: agent.session })
        expect(assembly.sections.map(section => section.text)).toEqual([
          expect.stringContaining('no tool calls'),
        ])
        expect(assembly.tools).toEqual([])
        expect(assembly.contexts.some(context => context.name === 'conversation:main-progress')).toBe(true)
      }
      finally {
        restoreContext()
        disposePersona()
      }
    }
    await controller.execute({ kind: 'close-btw', sessionId: quick.sessionId }, signal)
    expect(ctx.agents.get(quick.sessionId)).toBeUndefined()
    expect(await ctx.sessionPersistence.stat(quick.sessionId)).toBeDefined()
    await expect(controller.execute({ kind: 'close-btw', sessionId: parent.agent.id }, signal)).rejects.toMatchObject({
      code: 'extension-interactions/refused',
      details: { reason: 'quick-only' },
    })
    const blocked = vi.spyOn(ctx.remoteAccess, 'allows').mockReturnValue(false)
    await expect(controller.execute({ kind: 'side', sessionId: parent.agent.id }, signal)).rejects.toMatchObject({ code: 'remote-access/denied' })
    blocked.mockRestore()
    await controllerFiber.dispose()
    expect(ctx.agents.get(quick.sessionId)).toBeUndefined()
    expect(ctx.agents.get(parent.agent.id)).toBeDefined()
    expect(await ctx.sessionPersistence.stat(reset.sessionId)).toBeDefined()
  }
  finally {
    await ctx.fiber.dispose()
    await rm(root, { recursive: true, force: true })
  }
})
it('rejects malformed wire requests and round-trips the declared result codec', () => {
  const method = interactionsRemote.methods['interactions/execute']
  expect(() => method.input().create().parse({
    request: { kind: 'side', sessionId: 'parent', extra: true },
  })).toThrow()
  expect(() => method.input().create().parse({
    request: {
      kind: 'predict',
      sessionId: 'parent',
      revision: -1,
      draft: 'x',
      locale: 'zh',
    },
  })).toThrow()
  expect(method.result.create().parse({ sessionId: 'child', suggestion: ' suffix', revision: 2 })).toEqual({ sessionId: 'child', suggestion: ' suffix', revision: 2 })
})
