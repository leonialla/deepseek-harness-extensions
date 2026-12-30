import type { TagTone } from '@deepseek-ai/dsh-client-ui-primitives/client'

/** How a model identifier relates to the DeepSeek-targeted prompts. */
export type ModelSourceKind =
  /** A DeepSeek model: the prompts apply, and no source badge is shown. */
  | 'deepseek'
  /** A closed frontier family whose safety fence survives rewriting: switching to it warns. */
  | 'fenced'
  /** Any other family, including aliases the client cannot confirm. */
  | 'other'

/** The localized badge labels one surface shows for the three source facts. */
export interface ModelSourceLabels {
  /** The route is outside DeepSeek's own service. */
  readonly external: string
  /** The model belongs to a family whose safety fence survives rewriting. */
  readonly fenced: string
  /** The model is not a DeepSeek model. */
  readonly other: string
}

/** One read-only source marker: the fact it states and the tone it wears. */
export interface ModelSourceBadge {
  readonly kind: 'external' | 'fenced' | 'other'
  readonly label: string
  readonly tone: TagTone
}
