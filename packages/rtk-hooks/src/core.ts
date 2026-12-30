/** Current SDK post-execute adapter; execution arguments, values and policy decisions remain authoritative. */
import type { Context } from '@deepseek-ai/cordis'
import type { ContentBlock } from '@deepseek-ai/dsh-llm'
import type { SessionId } from '@deepseek-ai/dsh-session'
import type {} from '@deepseek-ai/dsh-spill'
import type { PostToolDecision, ToolExecution, ToolExecutionResult } from '@deepseek-ai/dsh-tools'
import type { RtkConfig, RtkHook, RtkStats } from './types.ts'
import { Buffer } from 'node:buffer'
import { spawn } from 'node:child_process'
import process from 'node:process'
import { z } from 'zod'
import { chooseFilter, compactMaven, foldRepeats } from './formats.ts'

const streamSchema = z.object({
  text: z.string(),
  truncated: z.literal(false),
})
const foregroundSchema = z.object({
  kind: z.literal('foreground'),
  exitCode: z.literal(0),
  signal: z.null(),
  timedOut: z.literal(false),
  aborted: z.literal(false),
  stdout: streamSchema,
  stderr: streamSchema,
  stopped: z.never().optional(),
  sandbox: z.object({
    denied: z.literal(false).optional(),
    runnerFailed: z.literal(false).optional(),
  }).optional(),
})
const globSchema = z.object({
  paths: z.array(z.string().regex(/^[^\r\n\0]*$/u)).min(4).max(100),
})
const grepSchema = z.object({
  matches: z.array(z.object({
    path: z.string().regex(/^[^\r\n\0]*$/u),
    lineNumber: z.number().int().positive(),
    line: z.string().regex(/^[^\r\n\0]*$/u),
  })).min(4).max(250),
})
const commandSchema = z.object({
  command: z.string(),
})

/** @param content - Authorized tool presentation. @returns Its sole text block, if it has one. */
export function textOf(content: readonly ContentBlock[]): string | undefined {
  return content.length === 1 && content[0]?.type === 'text'
    ? content[0].text
    : undefined
}
/** @param raw - Original authorized text. @param candidate - Candidate including any recovery notice. @param config - Saving thresholds. @returns Whether replacement pays for its own recovery metadata. */
export function worthwhile(raw: string, candidate: string | undefined, config: RtkConfig): candidate is string {
  return candidate !== undefined && candidate.trim().length > 0 && raw.length - candidate.length >= config.minSavingChars
    && (raw.length - candidate.length) / raw.length >= config.minSavingRatio
}
/** @param filter - Fixed RTK filter name. @param input - Captured text, delivered only on stdin. @param config - Helper path and process limits. @param signal - Cancellation drained through child exit. @returns Filter text, or undefined on optional helper failure. */
export async function pipeFilter(filter: string, input: string, config: RtkConfig, signal: AbortSignal): Promise<string | undefined> {
  if (signal.aborted || Buffer.byteLength(input) > config.maxInputBytes)
    return undefined
  return new Promise((resolve) => {
    const child = spawn(config.rtkPath, ['pipe', '--filter', filter], {
      stdio: ['pipe', 'pipe', 'pipe'],
      windowsHide: true,
      env: { ...process.env, NO_COLOR: '1' },
    })
    let bytes = 0
    let failed = false
    const chunks: Buffer[] = []
    const abort = (): void => {
      failed = true
      child.kill('SIGKILL')
    }
    const timer = setTimeout(abort, config.filterTimeoutMs)
    signal.addEventListener('abort', abort, { once: true })
    child.stdout.on('data', (chunk: Buffer) => {
      bytes += chunk.length
      if (bytes > config.maxInputBytes)
        abort()
      else chunks.push(chunk)
    })
    child.stderr.resume()
    child.stdin.on('error', (_error: Error) => {
      failed = true
    })
    child.once('error', (_error: Error) => {
      failed = true
    })
    child.once('close', (code) => {
      clearTimeout(timer)
      signal.removeEventListener('abort', abort)
      resolve(!failed && !signal.aborted && code === 0
        ? Buffer.concat(chunks).toString('utf8')
        : undefined)
    })
    if (signal.aborted)
      abort()
    else child.stdin.end(input)
  })
}
/** @param value - JSON value returned by Bash. @param raw - Already-authorized presentation. @param command - Tool's literal command argument. @returns Whether this is a complete successful foreground run. */
export function completeBash(value: unknown, raw: string, command: string): boolean {
  const parsed = foregroundSchema.safeParse(value)
  return parsed.success && parsed.data.stdout.text === raw && parsed.data.stderr.text === ''
    && !/(?:^|\s)rtk(?:\s|$)|DSH_RTK_BYPASS=1/u.test(command)
    && !raw.includes('\0') && !/\[(?:sandbox:|output truncated|still running|rtk-hooks:)/u.test(raw)
}
/** @param tool - Search tool name. @param value - Native JSON result. @param raw - Authorized presentation. @returns A lossless directory grouping only when the native presentation matches exactly. */
export function compactSearch(tool: string, value: unknown, raw: string): string | undefined {
  if (tool === 'glob') {
    const parsed = globSchema.safeParse(value)
    if (!parsed.success || raw !== parsed.data.paths.join('\n'))
      return undefined
    const groups = new Map<string, string[]>()
    for (const path of parsed.data.paths) {
      const slash = path.lastIndexOf('/')
      const directory = slash < 0
        ? '.'
        : path.slice(0, slash)
      groups.set(directory, [
        ...groups.get(directory) ?? [],
        path.slice(slash + 1),
      ])
    }
    return `${parsed.data.paths.length} paths (grouped by directory; every path retained)\n${[...groups].map(([dir, files]) => `${dir}/\n${files.map(file => `  ${JSON.stringify(file)}`).join('\n')}`).join('\n')}`
  }
  const parsed = grepSchema.safeParse(value)
  if (tool !== 'grep' || !parsed.success || parsed.data.matches.some(match => Buffer.byteLength(match.line) > 2000))
    return undefined
  const groups = new Map<string, typeof parsed.data.matches>()
  for (const match of parsed.data.matches) {
    groups.set(match.path, [
      ...groups.get(match.path) ?? [],
      match,
    ])
  }
  const original = `Found ${parsed.data.matches.length} ${parsed.data.matches.length === 1
    ? 'match'
    : 'matches'}\n\n${[...groups].map(([path, matches]) => `${path}\n${matches.map(match => `Line ${match.lineNumber}: ${match.line}`).join('\n')}`).join('\n\n')}`
  if (raw !== original)
    return undefined
  return `${parsed.data.matches.length} matches (all retained; file → line: exact text)\n${[...groups].map(([path, matches]) => `${path}\n${matches.map(match => `${match.lineNumber}:${match.line}`).join('\n')}`).join('\n\n')}`
}
/** @param ctx - Scope supplying optional recovery storage. @param config - Validated deployment limits. @returns Owned post-execute hook, session bypass and unload drain. */
export function createHook(ctx: Context, config: RtkConfig): RtkHook {
  const stats: RtkStats = {
    seen: 0,
    compressed: 0,
    savedChars: 0,
    inputChars: 0,
    outputChars: 0,
    skipped: {},
    methods: {},
  }
  const bypass = new Map<SessionId, string>()
  const lifetime = new AbortController()
  const pending = new Set<Promise<PostToolDecision>>()
  const skip = (reason: string): void => {
    stats.skipped[reason] = (stats.skipped[reason] ?? 0) + 1
  }
  const optimize = async (exec: ToolExecution, result: Readonly<ToolExecutionResult>, decision: PostToolDecision): Promise<PostToolDecision> => {
    if (!['bash', 'grep', 'glob'].includes(exec.name) || exec.parent !== undefined)
      return decision
    stats.seen++
    const key = exec.agent?.id
    const armed = key === undefined
      ? undefined
      : bypass.get(key)
    if (key !== undefined && (armed === 'all' || armed === exec.name)) {
      bypass.delete(key)
      skip('bypass')
      return decision
    }
    if (decision.kind !== 'accept' || 'value' in decision || result.isError || exec.signal.aborted || lifetime.signal.aborted) {
      skip('policy-or-error')
      return decision
    }
    if (decision.content !== undefined && JSON.stringify(decision.content) !== JSON.stringify(result.content)) {
      skip('already-transformed')
      return decision
    }
    const raw = textOf(decision.content ?? result.content)
    if (raw === undefined || raw.length < config.minChars || Buffer.byteLength(raw) > config.maxInputBytes
      || raw.includes('\0') || /full (?:sorted result|output|.*list).*?(?:stored|saved)|\[rtk-hooks:/iu.test(raw)) {
      skip('size-or-format')
      return decision
    }
    if (key === undefined || pending.size > config.maxConcurrent) {
      skip('no-session-or-busy')
      return decision
    }
    try {
      const signal = AbortSignal.any([exec.signal, lifetime.signal])
      let method = `native-${exec.name}`
      let candidate = compactSearch(exec.name, result.value, raw)
      const command = commandSchema.safeParse(exec.arguments)
      if (exec.name === 'bash' && command.success && completeBash(result.value, raw, command.data.command)) {
        const filter = chooseFilter(command.data.command, raw)
        candidate = filter === undefined
          ? undefined
          : await pipeFilter(filter, raw, config, signal)
        method = candidate === undefined
          ? 'safe-log'
          : `rtk:${filter}`
        candidate ??= foldRepeats(compactMaven(command.data.command, raw))
      }
      if (!worthwhile(raw, candidate, config)) {
        skip('no-gain')
        return decision
      }
      if (signal.aborted)
        return decision
      const store = ctx.get('spillStore')
      if (store === undefined) {
        skip('no-recovery-store')
        return decision
      }
      const saved = await store.saveText({
        owner: { sessionId: key },
        source: {
          kind: 'tool',
          toolName: exec.name,
          callId: exec.callId,
          label: 'rtk-original',
        },
        suggestedName: `rtk-${exec.name}-original.txt`,
        content: raw,
      })
      if (signal.aborted)
        return decision
      if (saved.locator === '' || /[\r\n]/u.test(saved.locator)) {
        skip('invalid-recovery')
        return decision
      }
      const text = `${candidate.trimEnd()}\n\n[rtk-hooks: ${method}; original: ${saved.locator}; use read for exact output]`
      if (!worthwhile(raw, text, config)) {
        skip('recovery-overhead')
        return decision
      }
      stats.compressed++
      stats.inputChars += raw.length
      stats.outputChars += text.length
      stats.savedChars += raw.length - text.length
      stats.methods[method] = (stats.methods[method] ?? 0) + 1
      return {
        ...decision,
        content: [
          { type: 'text', text },
        ],
      }
    }
    catch (optimizerFailure: unknown) {
      void optimizerFailure
      skip('optimizer-failed')
      return decision
    }
  }
  return {
    stats,
    async hook(exec: ToolExecution, result: Readonly<ToolExecutionResult>, next: () => Promise<PostToolDecision>): Promise<PostToolDecision> {
      const decision = await next()
      const operation = Promise.resolve().then(async () => optimize(exec, result, decision))
      pending.add(operation)
      try {
        return await operation
      }
      finally {
        pending.delete(operation)
      }
    },
    bypassNext(key: SessionId, tool: string): void {
      if (!['all', 'bash', 'grep', 'glob'].includes(tool))
        throw new Error('Invalid bypass tool')
      if (bypass.size >= 256 && !bypass.has(key)) {
        const oldest = bypass.keys().next().value
        if (oldest !== undefined)
          bypass.delete(oldest)
      }
      bypass.set(key, tool)
    },
    forget(key: SessionId): void {
      bypass.delete(key)
    },
    async dispose(): Promise<void> {
      lifetime.abort()
      await Promise.allSettled(pending)
      bypass.clear()
    },
  }
}
