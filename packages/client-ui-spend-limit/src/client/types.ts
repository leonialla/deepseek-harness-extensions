import type { SpendChange, SpendSnapshot } from '@dsh-extensions/spend-limit/types'

/** Shared query state and operation feedback. */
export interface SpendingState {
  data: SpendSnapshot | undefined
  failed: boolean
  saving: boolean
  toast: { id: number, success: boolean } | null
}

/** One acknowledged Host change frame; consumers share the root subscription. */
export interface SpendingFrame {
  readonly generation: number
  readonly value: SpendChange
  accept: () => void
}

export interface SpendingChangeStream extends AsyncIterable<SpendingFrame, void> {
  dispose: () => Promise<void>
}
