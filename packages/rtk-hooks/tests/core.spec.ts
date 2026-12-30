import type { RtkConfig } from '../src/types.ts'
import { Buffer } from 'node:buffer'
import { spawnSync } from 'node:child_process'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import process from 'node:process'
import { Context } from '@deepseek-ai/cordis'
import AgentLoop from '@deepseek-ai/dsh-agent-loop'
import { mountAgentLoopTestDependencies } from '@deepseek-ai/dsh-agent-loop-testkit'
import { ToolCallId } from '@deepseek-ai/dsh-llm'
import * as Persistence from '@deepseek-ai/dsh-session-persistence-jsonl'
import { SpillLocator } from '@deepseek-ai/dsh-spill'
import { defineTool } from '@deepseek-ai/dsh-tools'
import { afterEach, expect, it, vi } from 'vitest'
import { completeBash, createHook, pipeFilter, textOf } from '../src/core.ts'
import { chooseFilter, compactMaven, foldRepeats } from '../src/formats.ts'

const config: RtkConfig = {
  minChars: 1200,
  minSavingChars: 160,
  minSavingRatio: 0.1,
  maxInputBytes: 1048576,
  filterTimeoutMs: 1500,
  maxConcurrent: 2,
  rtkPath: process.env.DSH_RTK_PATH ?? 'rtk',
}
const raw = `${'a long dependency progress line for this RTK adapter fixture\n'.repeat(100)}finished\n`
function value(stdout = raw) {
  return {
    kind: 'foreground',
    exitCode: 0,
    signal: null,
    timedOut: false,
    aborted: false,
    stdout: { text: stdout, truncated: false },
    stderr: { text: '', truncated: false },
  }
}
const cleanup: (() => Promise<void>)[] = []
afterEach(async () => {
  for (const dispose of cleanup.splice(0).reverse()) await dispose()
})

async function fixture() {
  const root = await mkdtemp(join(tmpdir(), 'rtk-current-'))
  const ctx = new Context()
  cleanup.push(async () => {
    await ctx.fiber.dispose()
    await rm(root, { recursive: true })
  })
  await ctx.plugin(Persistence, { root })
  await mountAgentLoopTestDependencies(ctx)
  await ctx.plugin(AgentLoop, { agents: [] })
  const handle = await ctx.agents.create({
    meta: { cwd: root },
  })
  let output = raw
  let resultValue = value()
  ctx.effect(() => ctx.tools.register(defineTool({
    name: 'bash',
    description: 'Deterministic executor fixture.',
    parameters: {
      command: { type: 'string', required: true },
    },
    output: {
      schema: { type: 'object', additionalProperties: true },
      render: () => [
        { type: 'text', text: output },
      ],
    },
    execute: async () => resultValue,
  })))
  const original = join(root, 'original.txt')
  const saveText = vi.fn(async (input: { content: string }) => {
    await writeFile(original, input.content)
    return {
      locator: SpillLocator(original),
      bytes: Buffer.byteLength(input.content),
      retrievalHint: 'read',
    }
  })
  ctx.provide('spillStore', { saveText })
  const optimizer = createHook(ctx, config)
  ctx.on('tools/post-execute', async (exec, result, next) => optimizer.hook(exec, result, next))
  ctx.effect(() => async () => optimizer.dispose())
  let sequence = 0
  return {
    ctx,
    agent: handle.agent,
    optimizer,
    saveText,
    original,
    setOutput(text: string, result = value(text)) {
      output = text
      resultValue = result
    },
    async run(command = 'printf fixture') {
      const result = await ctx.tools.execute({
        calls: [
          {
            type: 'tool-call',
            name: 'bash',
            id: ToolCallId(`fixture-${++sequence}`),
            arguments: JSON.stringify({ command }),
          },
        ],
        signal: new AbortController().signal,
        agent: handle.agent,
      })
      return result.results[0]!.result
    },
  }
}

it('compresses current pipeline content and recovers the exact authorized original without changing the JSON value', async () => {
  const f = await fixture()
  const result = await f.run()
  expect(result.value).toEqual(value())
  expect(textOf(result.content)).toContain('repeated 100 times total')
  expect(textOf(result.content)).toContain(f.original)
  expect(await readFile(f.original, 'utf8')).toBe(raw)
  expect(f.optimizer.stats.compressed).toBe(1)
})
it('leaves unsuccessful, partial, stderr, sandbox and already-compressed results untouched', async () => {
  const f = await fixture()
  for (const changed of [
    {
      ...value(),
      exitCode: 7,
    },
    {
      ...value(),
      timedOut: true,
    },
    {
      ...value(),
      stdout: { text: raw, truncated: true },
    },
    {
      ...value(),
      stderr: { text: 'warning', truncated: false },
    },
    {
      ...value(),
      sandbox: { denied: true },
    },
  ]) expect(completeBash(changed, raw, 'printf fixture')).toBe(false)
  f.setOutput(raw, {
    ...value(),
    exitCode: 7,
  })
  expect(textOf((await f.run()).content)).toBe(raw)
  expect(f.saveText).not.toHaveBeenCalled()
})
it('consumes one session bypass only when the requested root tool matches', async () => {
  const f = await fixture()
  f.optimizer.bypassNext(f.agent.id, 'bash')
  expect(textOf((await f.run()).content)).toBe(raw)
  expect(textOf((await f.run()).content)).toContain('[rtk-hooks:')
})
it('does not expand a downstream redaction or replace a downstream JSON value', async () => {
  const f = await fixture()
  const dispose = f.ctx.on('tools/post-execute', async (_exec, _result, next) => {
    await next()
    return {
      kind: 'accept',
      content: [
        { type: 'text', text: 'redacted' },
      ],
    }
  })
  expect(textOf((await f.run()).content)).toBe('redacted')
  expect(f.saveText).not.toHaveBeenCalled()
  dispose()
  const stop = f.ctx.on('tools/post-execute', async (_exec, _result, next) => {
    await next()
    return {
      kind: 'accept',
      value: { authorized: true },
    }
  })
  expect((await f.run()).value).toEqual({ authorized: true })
  stop()
})
it('leaves output available when optional recovery storage fails', async () => {
  const f = await fixture()
  f.saveText.mockRejectedValueOnce(new Error('disk unavailable'))
  expect(textOf((await f.run()).content)).toBe(raw)
  expect(f.optimizer.stats.skipped['optimizer-failed']).toBe(1)
})
it('retains errors and accepts only the documented successful native RTK formats', () => {
  const diff = 'diff --git a/a b/a\nindex 111..222 100644\n--- a/a\n+++ b/a\n@@ -1 +1 @@\n-old\n+new\n'
  expect(chooseFilter('git diff', diff)).toBe('git-diff')
  for (const command of [
    'git diff --binary',
    'git diff | cat',
    'git diff && echo x',
    'git log --format=json',
  ]) expect(chooseFilter(command, diff)).toBeUndefined()
  const errors = 'ERROR: retain this exact diagnostic\n'.repeat(20)
  expect(foldRepeats(errors)).toBe(errors)
  const maven = '[INFO] Downloading from central: https://example.invalid/a\n[WARNING] keep\n[INFO] BUILD SUCCESS\n'
  expect(compactMaven('mvn test', maven)).toContain('[WARNING] keep')
  expect(compactMaven('mvn test', maven.replace('BUILD SUCCESS', 'BUILD FAILURE'))).toContain('Downloading')
})
it.skipIf(spawnSync(config.rtkPath, ['--version'], { timeout: 5000 }).status !== 0)('executes real RTK pipe over captured text', async () => {
  const input = Array.from({ length: 30 }, (_, i) => `commit ${i.toString(16).padStart(40, '0')}\nAuthor: Fixture <fixture@example.invalid>\nDate:   Tue Dec 29 00:00:00 2026 +0000\n\n    Fixture message ${i}\n`).join('\n')
  const filtered = await pipeFilter('git-log', input, config, new AbortController().signal)
  expect(filtered?.length).toBeLessThan(input.length)
})
it('drains helper cancellation without requiring an installed RTK executable', async () => {
  const controller = new AbortController()
  const operation = pipeFilter('git-log', 'captured text', { ...config, rtkPath: process.execPath }, controller.signal)
  controller.abort()
  await expect(operation).resolves.toBeUndefined()
})
