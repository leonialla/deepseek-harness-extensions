/** Inputs bound by the file-navigation registration. */
import type { WorkspaceDirectoryListing, WorkspaceLocation } from '@deepseek-ai/dsh-api-workspace-files/types'
import type { SessionId } from '@deepseek-ai/dsh-session/types'

/** Browser-safe actions and the synced width source. */
export interface NavigationActions {
  readonly list: (sessionId: SessionId, location: WorkspaceLocation, signal: AbortSignal) => Promise<WorkspaceDirectoryListing>
  readonly open: (sessionId: SessionId, path: string, sourcePath: string, hostId?: string) => void
}
