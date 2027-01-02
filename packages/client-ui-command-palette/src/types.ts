import type { SessionSearchFrame, SessionSearchStreamRequest } from '@deepseek-ai/dsh-api-session-controller/client'
import type { StoredEntry } from '@deepseek-ai/dsh-client-ui-slots/client'
import type { SessionId } from '@deepseek-ai/dsh-session/types'

/** The palette owns presentation only; all navigation and search stay with the Host. */
export interface PaletteRow {
  id: string
  kind: 'chats' | 'text' | 'projects' | 'actions'
  title: string
  detail: string
  snippet?: string
  run: () => void | Promise<void>
}
export type PaletteFilter = 'all' | PaletteRow['kind']
export interface PaletteProps {
  request: number
  onOpenChange?: (open: boolean) => void
  rows: readonly PaletteRow[]
  search: (request: SessionSearchStreamRequest, signal: AbortSignal) => AsyncIterable<SessionSearchFrame>
  openSession: (id: SessionId) => void
  projectName: (id: SessionId) => string
  t: (key: PaletteKey) => string
}

/** Complete translatable copy owned by this plugin. */
export type PaletteKey = 'all' | 'chats' | 'actions' | 'projects' | 'text' | 'title' | 'placeholder' | 'searchLabel' | 'close' | 'recentChats' | 'results' | 'scope' | 'searching' | 'unavailable' | 'indexing' | 'searchFailed' | 'openFailed' | 'more' | 'noResults' | 'untitled' | 'newChat' | 'select' | 'open'

/** Type-erased boundary of the public slot registration overloads. */
export interface WorkspaceSlotRegistration {
  name: string
  inject?: StoredEntry['inject']
  [key: string]: unknown
}
export type WorkspaceSlotRegister = (options: WorkspaceSlotRegistration, component: unknown) => () => void
