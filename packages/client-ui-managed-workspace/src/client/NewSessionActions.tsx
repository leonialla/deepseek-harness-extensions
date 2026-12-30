import type {} from '@deepseek-ai/dsh-api-remote-access/client'
import type {} from '@deepseek-ai/dsh-api-workspace-controller/client'
import type {} from '@deepseek-ai/dsh-client-ui-sidebar/client'
import type { PropsLocale, PropsRuntime } from '@deepseek-ai/dsh-client-ui-slots/client'
import type { WorkspaceId } from '@deepseek-ai/dsh-workspace/types'
import type { ReactNode } from 'react'
import { IconChevronDownOutlineRegular, IconNewChatOutlineRegular, Menu, Tooltip } from '@deepseek-ai/dsh-client-ui-primitives/client'
import { useState } from 'react'
import css from './Workspace.module.css'

export type NewSessionProps = Pick<PropsRuntime<'sidebar.session.action'>, 'wide' | 'useWorkspaces' | 'useRemoteAccess'> & PropsLocale<'extensions.managedWorkspace'> & {
  children: ReactNode
  start: () => Promise<void>
  project: (id: WorkspaceId) => Promise<void>
}

/** New Session defaults to the managed account; a menu keeps explicit project creation one click away. */
export function NewSessionActions({ wide, children, useWorkspaces, useRemoteAccess, t, start, project }: NewSessionProps): ReactNode {
  const workspaces = useWorkspaces(value => value)
  const allowed = useRemoteAccess('managedWorkspace/ensure')
  const [busy, setBusy] = useState(false)
  const [menu, setMenu] = useState(false)
  const [failure, setFailure] = useState<unknown>()
  if (!allowed)
    return children
  const run = (operation: () => Promise<void>): void => {
    if (busy)
      return
    setBusy(true)
    setMenu(false)
    setFailure(undefined)
    void operation().catch(setFailure).finally(() => {
      setBusy(false)
    })
  }
  return (
    <div className={css.actions}>
      <Tooltip
        label={busy
          ? t('loading')
          : t('newSession')}
        disabled={wide}
        portal
      >
        <button type="button" className={css.create} disabled={busy} aria-label={t('newSession')} aria-busy={busy} onClick={() => { run(start) }}>
          <IconNewChatOutlineRegular size={16} />
          {wide && (
            <span>
              {busy
                ? t('loading')
                : t('newSession')}
            </span>
          )}
        </button>
      </Tooltip>
      {wide && (
        <Menu
          open={menu && !busy}
          portal
          autoFocus
          onClose={() => { setMenu(false) }}
          items={workspaces.items.map(row => ({ id: row.workspaceId, label: row.title }))}
          onSelect={(id) => {
            const row = workspaces.items.find(row => row.workspaceId === id)
            if (row !== undefined)
              run(async () => project(row.workspaceId))
          }}
          anchor={<button type="button" className={css.choose} disabled={busy} aria-label={t('chooseProject')} aria-haspopup="menu" aria-expanded={menu} onClick={() => { setMenu(value => !value) }}><IconChevronDownOutlineRegular size={14} /></button>}
        />
      )}
      {failure !== undefined && (
        <details className={css.failure} open>
          <summary role="alert">{t('failed')}</summary>
          <pre>
            {failure instanceof Error
              ? failure.message
              : String(failure)}
          </pre>
        </details>
      )}
    </div>
  )
}
