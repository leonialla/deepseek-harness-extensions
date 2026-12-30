/** Per-preview directory pickers over the official file API and tab navigation. */
import type { WorkspaceDirectoryListing } from '@deepseek-ai/dsh-api-workspace-files/types'
import type {} from '@deepseek-ai/dsh-client-ui-sidebar-documentpreview/client'
import type { InjectFace, PropsLocale, PropsRuntime } from '@deepseek-ai/dsh-client-ui-slots/client'
import type { SessionId } from '@deepseek-ai/dsh-session/types'
import type { ReactNode } from 'react'
import type { NavigationKey } from './navigation-locales.ts'
import type { NavigationActions } from './navigation-types.ts'
import { IconChevronRightOutlineRegular, Menu, StateDot } from '@deepseek-ai/dsh-client-ui-primitives/client'
import { resolveWorkingDirectory } from '@deepseek-ai/dsh-util-workspace-path'
import { useEffect, useRef, useState } from 'react'
import css from './FileBreadcrumbs.module.css'
import { pathSegments } from './path-segments.ts'

declare module '@deepseek-ai/dsh-client-ui-slots/client' {
  interface LocaleNamespaceMap {
    /** File-navigation copy. */
    'extensions.fileNavigation': NavigationKey
  }
}

/** Runtime and owner-scoped inputs of one file's toolbar. */
export type FileBreadcrumbProps = PropsRuntime<'sidebar.right.tab.document.actions'> & PropsLocale<'extensions.fileNavigation'> & InjectFace<NavigationActions>

type Translate = FileBreadcrumbProps['t']
type TreeProps = Pick<NavigationActions, 'list'> & {
  readonly sessionId: SessionId
  readonly hostId: string | undefined
  readonly path: string
  readonly current: string
  readonly onOpen: (path: string) => void
  readonly t: Translate
}

/** One expanded directory; collapsing or dismissing it cancels its outstanding read. */
export function DirectoryChildren({ list, sessionId, hostId, path, current, onOpen, t }: TreeProps): ReactNode {
  const [listing, setListing] = useState<WorkspaceDirectoryListing>()
  const [failed, setFailed] = useState(false)
  const [revision, setRevision] = useState(0)
  useEffect(() => {
    const controller = new AbortController()
    setListing(undefined)
    setFailed(false)
    void list(sessionId, {
      path,
      ...(hostId === undefined
        ? {}
        : { hostId }),
    }, controller.signal).then((value) => {
      if (!controller.signal.aborted)
        setListing(value)
    }).catch((_error: unknown) => {
      if (!controller.signal.aborted)
        setFailed(true)
    })
    return () => {
      controller.abort()
    }
  }, [
    list,
    sessionId,
    path,
    hostId,
    revision,
  ])
  if (failed) {
    return (
      <div className={css.notice} role="alert">
        {t('failed')}
        <button type="button" onClick={() => { setRevision(value => value + 1) }}>{t('retry')}</button>
      </div>
    )
  }
  if (listing === undefined)
    return <div className={css.notice} role="status" aria-label={t('loading')}><StateDot state="ongoing" size={16} /></div>
  const entries = [...listing.entries].sort((a, b) => Number(b.type === 'directory') - Number(a.type === 'directory'))
  return (
    <ul className={css.tree}>
      {entries.length === 0
        ? <li className={css.notice}>{t('empty')}</li>
        : null}
      {entries.map(entry => (
        <DirectoryEntry
          key={entry.name}
          entry={entry}
          {...{
            list,
            sessionId,
            hostId,
            path,
            current,
            onOpen,
            t,
          }}
        />
      ))}
      {listing.truncated
        ? <li className={css.notice}>{t('truncated')}</li>
        : null}
    </ul>
  )
}

function DirectoryEntry({ entry, ...props }: TreeProps & { readonly entry: WorkspaceDirectoryListing['entries'][number] }): ReactNode {
  const [expanded, setExpanded] = useState(false)
  const child = `${props.path.replace(/\/$/u, '')}/${entry.name}`
  const directory = entry.type === 'directory'
  return (
    <li data-files-entry={directory ? 'directory' : 'file'} data-files-path={child}>
      <div>
        <button
          type="button"
          role="menuitem"
          disabled={entry.type === 'other'}
          aria-expanded={directory ? expanded : undefined}
          aria-current={child === props.current
            ? 'page'
            : undefined}
          title={entry.name}
          onClick={() => {
            if (directory)
              setExpanded(value => !value)
            else props.onOpen(child)
          }}
        >
          <span>{entry.name}</span>
        </button>
      </div>
      {expanded
        ? <DirectoryChildren {...props} path={child} />
        : null}
    </li>
  )
}

/** Each directory segment opens an independently cancellable tree, with the current file highlighted. */
export function FileBreadcrumbs(props: FileBreadcrumbProps): ReactNode {
  const { absolutePath, hostId, sessionId, t, list, open } = props
  const root = useRef<HTMLElement>(null)
  const [expanded, setExpanded] = useState<string>()
  const cwd = props.useSession(session => session.cwd)
  const working = props.useProjection('workingDirectoryHost')
  const projected = props.useProjection('workingDirectory')
  const base = working?.cwd ?? resolveWorkingDirectory(projected, cwd)
  useEffect(() => {
    if (root.current !== null)
      root.current.scrollLeft = root.current.scrollWidth
  }, [absolutePath])
  const segments = pathSegments(absolutePath, base)
  return (
    <nav ref={root} className={css.breadcrumbs} aria-label={t('navigation')} data-file-breadcrumbs>
      {segments.map(segment => (
        <span key={segment.path} className={css.segment}>
          {segment === segments[0]
            ? null
            : <IconChevronRightOutlineRegular size={12} className={css.separator} />}
          <Menu
            open={expanded === segment.path}
            portal
            listClassName={css.menu}
            onClose={() => { setExpanded(undefined) }}
            anchor={(
              <button
                type="button"
                className={css.crumb}
                title={segment.path}
                aria-haspopup="menu"
                aria-expanded={expanded === segment.path}
                aria-current={segment.file ? 'page' : undefined}
                onClick={() => {
                  setExpanded(value => value === segment.path
                    ? undefined
                    : segment.path)
                }}
              >
                {segment.label}
              </button>
            )}
          >
            {expanded === segment.path
              ? (
                  <DirectoryChildren
                    list={list}
                    sessionId={sessionId}
                    hostId={hostId}
                    path={segment.directory}
                    current={absolutePath}
                    t={t}
                    onOpen={(path) => {
                      open(sessionId, path, absolutePath, hostId)
                      setExpanded(undefined)
                    }}
                  />
                )
              : null}
          </Menu>
        </span>
      ))}
    </nav>
  )
}
