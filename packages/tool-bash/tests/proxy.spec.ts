import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { Context } from '@deepseek-ai/cordis'
import AgentLoop from '@deepseek-ai/dsh-agent-loop'
import { createTestAgent, mountAgentLoopTestDependencies } from '@deepseek-ai/dsh-agent-loop-testkit'
import { LocalBashExecutor } from '@deepseek-ai/dsh-bash-local'
import * as Credentials from '@deepseek-ai/dsh-credentials-local'
import { ToolCallId } from '@deepseek-ai/dsh-llm'
import { SessionId } from '@deepseek-ai/dsh-session'
import * as ShellEnvironment from '@deepseek-ai/dsh-shell-env'
import LocalSubprocess from '@deepseek-ai/dsh-subprocess-local'
import { executeToolFixture } from '@deepseek-ai/dsh-tool-testkit'
import Web from '@deepseek-ai/dsh-web'
import * as WebFetch from '@deepseek-ai/dsh-web-fetch-http'
import * as Proxy from '@dsh-extensions/security-proxy-local'
import { expect, it } from 'vitest'
import { startLocalProxy, startLocalTarget, startTcpEcho } from '../../security-proxy-local/tests/support/local-proxy.ts'
import * as ToolWeb from '../../tool-web/src/index.ts'
import * as Bash from '../src/index.ts'

it('captures actual Bash and Web tool requests through the Security proxy while ordinary Agents retain their route', async () => {
  const root = await mkdtemp(join(tmpdir(), 'dsh-tool-proxy-'))
  const ctx = new Context()
  const proxy = await startLocalProxy()
  const target = await startLocalTarget()
  const echo = await startTcpEcho()
  try {
    await mountAgentLoopTestDependencies(ctx, { workingDirectory: true })
    await ctx.plugin(LocalSubprocess)
    await ctx.plugin(ShellEnvironment)
    await ctx.plugin(LocalBashExecutor, {})
    await ctx.plugin(Web)
    await ctx.plugin(WebFetch, {})
    await ctx.plugin(Credentials.default, {
      path: join(root, 'credentials.yml'),
      watch: false,
    })
    await ctx.plugin(Proxy, {
      path: join(root, 'proxy.json'),
      testHost: '127.0.0.1',
      testPort: echo.port,
    })
    await ctx.plugin(Bash, {})
    await ctx.plugin(ToolWeb, { search: false })
    await ctx.plugin(AgentLoop, { agents: [] })
    const security = await createTestAgent(ctx, SessionId('security'), { provider: 'fixture', model: 'fixture' }, { cwd: root })
    security.session.append('agent-preset/selected', { agentPreset: 'security' })
    expect((await ctx.securityProxy.configure({ enabled: true, host: '127.0.0.1', port: proxy.port })).status).toBe('ready')
    const fetched = await executeToolFixture(ctx, {
      name: 'web_fetch',
      arguments: { url: target.url },
      agent: security,
      signal: AbortSignal.timeout(10000),
      callId: ToolCallId('web'),
    })
    expect(fetched.isError, JSON.stringify(fetched)).toBe(false)
    expect(JSON.stringify(fetched)).toContain('target body')
    const shell = await executeToolFixture(ctx, {
      name: 'bash',
      arguments: { description: 'Exercise the configured local HTTP proxy', command: `curl --silent --show-error --noproxy '' '${target.url}'` },
      agent: security,
      signal: AbortSignal.timeout(10000),
      callId: ToolCallId('bash'),
    })
    expect(shell.isError, JSON.stringify(shell)).toBe(false)
    expect(JSON.stringify(shell)).toContain('target body')
    expect((await ctx.securityProxy.list({})).flows).toEqual(expect.arrayContaining([
      expect.objectContaining({ tool: 'bash', sessionId: security.id, status: 200 }),
      expect.objectContaining({ tool: 'web_fetch', sessionId: security.id, status: 200 }),
    ]))
    const ordinary = await createTestAgent(ctx, SessionId('standard'), {}, { cwd: root })
    expect(await ctx.securityProxy.environment(ordinary, 'bash')).toBeUndefined()
  }
  finally {
    await ctx.fiber.dispose()
    await Promise.all([
      proxy.close(),
      target.close(),
      echo.close(),
    ])
    await rm(root, { recursive: true, force: true })
  }
})
