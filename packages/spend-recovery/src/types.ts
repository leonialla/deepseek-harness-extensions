import type SessionController from '@deepseek-ai/dsh-api-session-controller'
import type { SessionStore } from '@deepseek-ai/dsh-session-store'

/** Public owners retained while one durable spending pause is restored. */
export interface RecoveryServices {
  controller: Pick<SessionController, 'resolveAgent'>
  sessions: Pick<SessionStore, 'flush'>
}
