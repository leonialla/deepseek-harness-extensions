import type { SessionId } from '@deepseek-ai/dsh-session'
import type { PostToolDecision, ToolExecution, ToolExecutionResult } from '@deepseek-ai/dsh-tools'
/** Deployment limits for optional, model-facing output compression. */
export interface RtkConfig {
  minChars: number
  minSavingChars: number
  minSavingRatio: number
  maxInputBytes: number
  filterTimeoutMs: number
  maxConcurrent: number
  rtkPath: string
}
/** Process-local character counts, excluding uncompressed calls and tokenizer/billing estimates. */
export interface RtkStats {
  seen: number
  compressed: number
  savedChars: number
  inputChars: number
  outputChars: number
  skipped: Record<string, number>
  methods: Record<string, number>
}

/** Scoped output policy and its disposal drain. */
export interface RtkHook {
  stats: RtkStats
  hook: (exec: ToolExecution, result: Readonly<ToolExecutionResult>, next: () => Promise<PostToolDecision>) => Promise<PostToolDecision>
  bypassNext: (key: SessionId, tool: string) => void
  forget: (key: SessionId) => void
  dispose: () => Promise<void>
}
