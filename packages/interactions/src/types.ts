import type { SessionId } from '@deepseek-ai/dsh-session/types'
/** JSON requests for the independent interaction controller. */
import type { InteractionLocale } from './prediction-language.ts'

export type InteractionRequest =
  | { readonly sessionId: SessionId, readonly kind: 'side' | 'btw' }
  | { readonly sessionId: SessionId, readonly kind: 'close-btw' }
  | { readonly sessionId: SessionId, readonly kind: 'reset', readonly cause: 'manual' | 'close' }
  | { readonly sessionId: SessionId, readonly kind: 'predict', readonly draft: string, readonly revision: number, readonly locale: InteractionLocale, readonly afterTurnSeq?: number }
export interface InteractionResult {
  readonly sessionId: SessionId
  readonly suggestion?: string
  readonly revision?: number
}

/** Visible conversational intent retained for a background input prediction. */
export interface PredictionConversationMessage {
  readonly role: 'user' | 'assistant'
  readonly seq: number
  text: string
}

export type PredictionSuppression = 'empty' | 'format' | 'unfinished'
export type ValidatedPrediction =
  | { readonly suggestion: string }
  | { readonly suggestion: '', readonly suppression: PredictionSuppression }
export interface InteractionConfig {
  readonly sideContextBytes: number
  readonly btwContextBytes: number
  readonly btwMaxTokens: number
  readonly btwReasoningEffort: string
  readonly clearOnClose: boolean
  readonly predictionReasoningEffort: string
  readonly predictionMaxTokens: number
  readonly predictionContextBytes: number
  readonly predictionSuggestionBytes: number
  readonly predictionDraftBytes: number
  readonly predictionTimeoutMs: number
  readonly predictionDebounceMs: number
}

/** Optional audit records retain exact auxiliary input without changing ordinary conversation messages. */
export interface PredictionRecord {
  readonly surface: 'main' | 'side' | 'btw'
  readonly phase: 'request' | 'result'
  readonly revision: number
  readonly draft: string
  readonly instruction: string
  readonly context: string
  readonly suggestion: string
  readonly requestId: import('@deepseek-ai/dsh-brand').Branded<'PredictionRequestId'>
  readonly mode?: 'next-message'
  readonly response?: string
  readonly suppression?: PredictionSuppression
  readonly afterTurnSeq?: number
  readonly request?: {
    readonly provider: string
    readonly model: string
    readonly reasoningEffort?: import('@deepseek-ai/dsh-llm').ReasoningEffortId
    readonly maxTokens: number
    readonly message: import('@deepseek-ai/dsh-llm').UserMessage
  }
  readonly outcome?: 'completed' | 'cancelled' | 'failed' | 'suppressed'
  readonly failure?: { readonly code: string, readonly message: string }
  readonly usage?: import('@deepseek-ai/dsh-llm').TokenUsage
}

declare module '@deepseek-ai/dsh-session-projection/types' {
  interface SessionProjectionMap {
    /** Latest normally completed reply, cleared by new human input or another turn. */
    extensionInputPredictionTurn: number | null
  }
}
declare module '@deepseek-ai/dsh-session/types' {
  interface SessionEventMap { 'plugin:input/prediction': PredictionRecord }
  interface PluginRecordMap { 'plugin:input/prediction': PredictionRecord }
}

/** Refusals owned by interaction lifecycle and input-suggestion preconditions. */
export type InteractionRefusal = 'closing' | 'quick-only' | 'side-only' | 'draft-limit' | 'model-required' | 'persistence' | 'read-only'
declare module '@deepseek-ai/dsh-typert-protocol' {
  interface RemoteErrorDetailsMap {
    /** Preserve auxiliary provider diagnostics across the RPC boundary. */
    'extension-interactions/prediction-failed': { readonly code: string }
    /** Known interaction failures translated at the client. */
    'extension-interactions/refused': { readonly reason: InteractionRefusal }
  }
}
