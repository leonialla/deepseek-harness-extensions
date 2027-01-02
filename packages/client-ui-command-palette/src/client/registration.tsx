import type { Context } from '@deepseek-ai/cordis'
import type {} from '@deepseek-ai/dsh-api-session-controller/client'
import type {} from '@deepseek-ai/dsh-api-workspace-controller/client'
import type {} from '@deepseek-ai/dsh-client-locale/client'
import type { SnapshotStore } from '@deepseek-ai/dsh-client-store'
import type {} from '@deepseek-ai/dsh-client-ui-layout/client'
import type {} from '@deepseek-ai/dsh-client-ui-renderer/client'
import type {} from '@deepseek-ai/dsh-client-ui-sidebar/client'
import type {} from '@deepseek-ai/dsh-client-ui-workspace/client'
import type { PaletteKey, PaletteProps, PaletteRow } from '../types.ts'
import { useState, useSyncExternalStore } from 'react'
import { CommandPalette } from './CommandPalette.tsx'
import { de, en, es, fr, ja, pt, ru, zh } from './locales.ts'

declare module '@deepseek-ai/dsh-client-ui-slots/client' { interface LocaleNamespaceMap { 'extensions.commandPalette': PaletteKey } }

/** Mount the palette using the native workspace and session owners. */
export function registerPalette(ctx: Context, requests: SnapshotStore<number>): void {
  ctx.effect(() => ctx.locale.register('extensions.commandPalette', { en, zh, ja, es, fr, de, ru, pt }))
  ctx.slots.inject('shell.overlay', () => ctx.slots.register({
    name: 'shell.overlay',
    id: 'command-palette',
    locale: 'extensions.commandPalette',
  }, ({ t }) => {
    const [active, setActive] = useState(false)
    const state = useSyncExternalStore(callback => active
      ? ctx.sessions.list.subscribe(callback)
      : () => {}, () => ctx.sessions.list.getSnapshot())
    const workspaces = useSyncExternalStore(callback => active
      ? ctx.workspaces.list.subscribe(callback)
      : () => {}, () => ctx.workspaces.list.getSnapshot())
    const sequence = useSyncExternalStore(callback => requests.subscribe(callback), () => requests.getSnapshot())
    const projects = new Map(active
      ? workspaces.items.flatMap(row => row.sessionIds.map(id => [id, row.title] as const))
      : [])
    const projectName: PaletteProps['projectName'] = id => projects.get(id) ?? ''
    const archived = new Set(workspaces.archivedSessionIds)
    const rows: PaletteRow[] = active
      ? state.ids.map(id => state.byId[id]!).filter(row => !row.blank && row.parentId === undefined && !archived.has(row.id)).sort((a, b) => b.updatedAt - a.updatedAt).map(row => ({
          id: `session:${row.id}`,
          kind: 'chats',
          title: (row.title ?? '').trim() || t('untitled'),
          detail: projectName(row.id),
          run: () => {
            ctx.uiWorkspace.openSession(row.id)
          },
        }))
      : []
    if (active) {
      rows.push(...workspaces.items.map(row => ({
        id: `project:${row.workspaceId}`,
        kind: 'projects' as const,
        title: row.title,
        detail: row.path,
        run: async () => {
          await ctx.uiWorkspace.openWorkspace(row.workspaceId)
        },
      })))
      rows.push({
        id: 'new-session',
        kind: 'actions',
        title: t('newChat'),
        detail: '',
        run: () => {
          ctx.uiWorkspace.startSession()
        },
      })
    }
    return (
      <CommandPalette
        request={sequence}
        onOpenChange={setActive}
        rows={rows}
        search={(request, signal) => ctx.sessions.searchStream(request, signal)}
        openSession={(id) => {
          ctx.uiWorkspace.openSession(id)
        }}
        projectName={projectName}
        t={t}
      />
    )
  }))
}
