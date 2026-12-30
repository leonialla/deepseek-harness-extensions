/** Legacy optional prediction records used to verify billing reader compatibility. */
import type { Branded } from '@deepseek-ai/dsh-brand'
import type { TokenUsage, UserMessage } from '@deepseek-ai/dsh-llm'
import type { SessionSeq } from '@deepseek-ai/dsh-session'

export interface PredictionFixtureEvent {
  type: 'plugin:input/prediction'
  time: number
  seq: SessionSeq
  data: {
    surface: string
    revision: number
    draft: string
    instruction: string
    context: string
    suggestion: string
    requestId?: Branded<'PredictionRequestId'>
    phase: 'request' | 'result'
    outcome?: 'completed' | 'cancelled'
    request?: { provider: string, model: string, maxTokens: number, message: UserMessage }
    usage?: TokenUsage
  }
}
