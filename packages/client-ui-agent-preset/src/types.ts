import type {} from '@deepseek-ai/dsh-session-projection/types'

/** Settings owned by the independent mode-selection provider. */
export interface ModeSettings {
  modeOrder: string[]
}

/** Refusals owned by the mode-selection controller and translated by its client. */
export type ModeChangeRefusal = 'busy' | 'persistence-failed'

declare module '@deepseek-ai/dsh-typert-protocol' {
  interface RemoteErrorDetailsMap {
    /** The mode owner refused a change or could not durably confirm it. */
    'extension-modes/refused': { readonly reason: ModeChangeRefusal }
  }
}

declare module '@deepseek-ai/dsh-session-projection/types' {
  interface SessionProjectionMap {
    /** Whether the latest completed turn failed; summarized without opening a Session. */
    extensionModeFailure: boolean
  }
}
