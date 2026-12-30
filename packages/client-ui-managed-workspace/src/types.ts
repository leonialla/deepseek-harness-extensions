import type { WorkspaceId } from '@deepseek-ai/dsh-workspace/types'

/** Host-owned location for project-free conversations. */
export interface ManagedWorkspaceConfig { readonly path: string }
export interface ManagedWorkspaceResult { readonly workspaceId: WorkspaceId, readonly path: string }
export type ManagedWorkspaceKey = 'newSession' | 'defaultWorkspace' | 'chooseProject' | 'failed' | 'loading'
