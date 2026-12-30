import type { DeepSeekSearchLlmRequest } from '@deepseek-ai/dsh-web-search-deepseek'
import type { AnthropicResponse } from './types.ts'
/** Paid search admission is owned by this provider; budget plugins subscribe without changing the kernel. */
declare module '@deepseek-ai/cordis' {
  interface Events {
    /** Paid search admission. @mode waterfall @param request - Logged request. @param signal - Cancellation. @param next - Provider exchange. */
    'web/deepseek-search-request': (request: DeepSeekSearchLlmRequest, signal: AbortSignal | undefined, next: () => Promise<AnthropicResponse>) => Promise<AnthropicResponse>
  }
}
