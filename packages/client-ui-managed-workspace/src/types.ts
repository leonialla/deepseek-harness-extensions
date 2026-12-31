import type { SessionHeader } from '@deepseek-ai/dsh-session'
import type { WorkspaceId } from '@deepseek-ai/dsh-workspace/types'

/** Host-owned location for project-free conversations. */
export interface ManagedWorkspaceConfig { readonly path: string, readonly sessionRoot: string }
export interface ManagedWorkspaceResult { readonly workspaceId: WorkspaceId, readonly path: string }
export type ManagedSessionHeader = Pick<SessionHeader, 'id' | 'cwd' | 'origin'> & Partial<Pick<SessionHeader, 'isSeeded'>>
export type ManagedWorkspaceKey = 'newSession' | 'defaultWorkspace' | 'chooseProject' | 'failed' | 'loading'
