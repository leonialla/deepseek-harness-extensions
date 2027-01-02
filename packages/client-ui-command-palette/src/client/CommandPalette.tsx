import type { KeyboardEvent, ReactNode } from 'react'
import type { PaletteFilter, PaletteKey, PaletteProps, PaletteRow } from '../types.ts'
import { IconFolderOpenOutlineRegular, IconLayersOutlineRegular, IconNewChatOutlineRegular, IconPlusOutlineRegular, IconSearchOutlineRegular, Modal } from '@deepseek-ai/dsh-client-ui-primitives/client'
import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import css from './Palette.module.css'

const filters: readonly PaletteFilter[] = [
  'all',
  'chats',
  'actions',
  'projects',
  'text',
]
/** Plain text only: snippets and user titles never become HTML. */
function Highlight({ text, query }: { text: string, query: string }): ReactNode {
  if (!query)
    return text
  const offset = text.toLocaleLowerCase().indexOf(query.toLocaleLowerCase())
  if (offset < 0)
    return text
  return (
    <>
      {text.slice(0, offset)}
      <mark>{text.slice(offset, offset + query.length)}</mark>
      {text.slice(offset + query.length)}
    </>
  )
}

/** One mounted palette retains no history or parallel search index. */
export function CommandPalette(props: PaletteProps): ReactNode {
  const { request, rows, t, onOpenChange } = props
  const [seen, setSeen] = useState(request)
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<PaletteFilter>('all')
  const [selected, setSelected] = useState(0)
  const [remote, setRemote] = useState<PaletteRow[]>([])
  const [status, setStatus] = useState<PaletteKey | ''>('')
  const [more, setMore] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  const id = useId()
  const latest = useRef(props)
  latest.current = props
  if (seen !== request) {
    setSeen(request)
    setOpen(true)
    setQuery('')
    setFilter('all')
    setSelected(0)
    setRemote([])
    setStatus('')
  }
  useLayoutEffect(() => {
    onOpenChange?.(open)
  }, [open, onOpenChange])
  useLayoutEffect(() => {
    if (open)
      input.current?.focus({ preventScroll: true })
  }, [open, request])
  const normalized = query.trim()
  const close = (): void => {
    setOpen(false)
  }
  useEffect(() => {
    if (!open || normalized === '') {
      setRemote([])
      setStatus('')
      setMore(false)
      return
    }
    const controller = new AbortController()
    setRemote([])
    setMore(false)
    setStatus('searching')
    const timer = setTimeout(() => {
      const run = async (): Promise<void> => {
        const hits = new Map<string, PaletteRow>()
        for await (const frame of latest.current.search({ query: normalized, archived: 'exclude' }, controller.signal)) {
          if (controller.signal.aborted)
            return
          if (frame.type === 'matches') {
            for (const hit of frame.items) {
              hits.set(hit.sessionId, {
                id: `session:${hit.sessionId}`,
                kind: hit.field === 'title'
                  ? 'chats'
                  : 'text',
                title: (hit.title ?? '').trim(),
                detail: latest.current.projectName(hit.sessionId),
                snippet: hit.snippet,
                run: () => {
                  latest.current.openSession(hit.sessionId)
                },
              })
            }
            setRemote([
              ...hits.values(),
            ])
          }
          else {
            setMore(frame.hasMore)
            setStatus(!frame.available
              ? 'unavailable'
              : !frame.complete
                  ? 'indexing'
                  : '')
          }
        }
      }
      void run().catch(() => {
        if (!controller.signal.aborted)
          setStatus('searchFailed')
      })
    }, 180)
    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [open, normalized])
  const matches = (row: PaletteRow): boolean => !normalized || `${row.title} ${row.detail}`.toLocaleLowerCase().includes(normalized.toLocaleLowerCase())
  const byId = new Map(rows.filter(matches).map(row => [row.id, row]))
  for (const row of remote) byId.set(row.id, row)
  const visible = filters.slice(1).flatMap(kind => [
    ...byId.values(),
  ].filter(row => row.kind === kind && (filter === 'all' || row.kind === filter)).slice(0, normalized
    ? 30
    : kind === 'chats'
      ? 8
      : 5))
  const active = Math.min(selected, Math.max(0, visible.length - 1))
  useEffect(() => {
    if (open)
      input.current?.ownerDocument.getElementById(`${id}-${active}`)?.scrollIntoView?.({ block: 'nearest' })
  }, [active, id, open])
  const run = (row: PaletteRow | undefined): void => {
    if (!row)
      return
    try {
      const result = row.run()
      if (result instanceof Promise) {
        const actionRequest = request
        void result.then(() => {
          if (latest.current.request === actionRequest)
            close()
        }).catch(() => {
          if (latest.current.request === actionRequest)
            setStatus('openFailed')
        })
      }
      else {
        close()
      }
    }
    catch { setStatus('openFailed') }
  }
  const keys = (event: KeyboardEvent<HTMLDivElement>): void => {
    if (event.nativeEvent.isComposing || event.keyCode === 229)
      return
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      setSelected(visible.length === 0
        ? 0
        : (active + (event.key === 'ArrowDown'
            ? 1
            : visible.length - 1)) % visible.length)
    }
    else if (event.key === 'Enter' && event.target === input.current) {
      event.preventDefault()
      run(visible[active])
    }
    else if ((event.metaKey || event.ctrlKey) && /^[1-9]$/.test(event.key)) {
      event.preventDefault()
      run(visible[Number(event.key) - 1])
    }
  }
  return (
    <Modal open={open} onClose={close} title={t('title')} shortcutModal="command-palette" headless className={css.palette!} onKeyDownCapture={keys}>
      <div className={css.inputRow}>
        <IconSearchOutlineRegular size={20} />
        <input
          ref={input}
          data-modal-autofocus
          role="combobox"
          aria-label={t('searchLabel')}
          aria-expanded={open}
          aria-controls={`${id}-results`}
          aria-activedescendant={visible.length
            ? `${id}-${active}`
            : undefined}
          autoComplete="off"
          maxLength={500}
          placeholder={t('placeholder')}
          value={query}
          onChange={(event) => {
            setQuery(event.target.value)
            setSelected(0)
          }}
        />
        <button type="button" className={css.escape} onClick={close} aria-label={t('close')}>⎋</button>
      </div>
      <div id={`${id}-results`} className={css.results} role="listbox" aria-label={t('results')}>
        {visible.map((row, index) => (
          <div key={row.id}>
            {(index === 0 || visible[index - 1]?.kind !== row.kind) && (
              <div className={css.heading}>
                {!normalized && row.kind === 'chats'
                  ? (t('recentChats'))
                  : t(row.kind)}
              </div>
            )}
            <div
              id={`${id}-${index}`}
              role="option"
              aria-selected={active === index}
              className={css.result}
              onMouseMove={() => {
                setSelected(index)
              }}
              onClick={() => {
                run(row)
              }}
            >
              <span className={css.icon}>
                {row.kind === 'text'
                  ? <IconLayersOutlineRegular size={17} />
                  : row.kind === 'chats'
                    ? <IconNewChatOutlineRegular size={17} />
                    : row.kind === 'actions'
                      ? <IconPlusOutlineRegular size={17} />
                      : <IconFolderOpenOutlineRegular size={17} />}
              </span>
              <span className={css.copy}>
                <span className={css.title}><Highlight text={row.title || t('untitled')} query={normalized} /></span>
                {row.snippet !== undefined && row.kind === 'text' && <span className={css.snippet}><Highlight text={row.snippet} query={normalized} /></span>}
              </span>
              <span className={css.detail}>{row.detail}</span>
              {index < 9 && <kbd className={css.shortcut}>{index + 1}</kbd>}
            </div>
          </div>
        ))}
        {visible.length === 0 && <div className={css.empty}>{t('noResults')}</div>}
      </div>
      <div role="status" className={css.status}>
        {status && <span title={t(status)}>{t(status)}</span>}
        {more && <span title={t('more')}>{t('more')}</span>}
      </div>
      <div className={css.footer}>
        <div role="group" aria-label={t('scope')} className={css.filters}>
          {filters.map(value => (
            <button
              key={value}
              type="button"
              aria-pressed={value === filter}
              onClick={() => {
                setFilter(value)
                setSelected(0)
                input.current?.focus()
              }}
            >
              {t(value)}
            </button>
          ))}
        </div>
        <span className={css.hint}>
          ↑↓
          {' '}
          <span>{t('select')}</span>
          {' '}
          ↵
          {' '}
          <span>{t('open')}</span>
        </span>
      </div>
    </Modal>
  )
}
