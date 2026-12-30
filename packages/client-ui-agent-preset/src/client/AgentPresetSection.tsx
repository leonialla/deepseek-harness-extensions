import type { ObservableSnapshot, SnapshotStore } from '@deepseek-ai/dsh-client-store'
import type { ConfigFormSnapshot } from '@deepseek-ai/dsh-client-ui-settings/client'
import type { InjectFace, PropsLocale, PropsRenderSlots, PropsRuntime } from '@deepseek-ai/dsh-client-ui-slots/client'
/** Preset selection settings: the roster, its default, mode help, a read-only view of each composition, and the Creator-mode entry. */
import type { KeyboardEvent, ReactNode } from 'react'
import type { ModeSettings } from '../types.ts'
import type { PresetGuidePage } from './PresetGuideDialog.tsx'
import type { AgentPresetSectionState } from './section-store.ts'
import { Button, IconEllipsisOutlineRegular, IconPlusOutlineRegular, Menu, Modal, SegmentedControl, Tag, Tooltip } from '@deepseek-ai/dsh-client-ui-primitives/client'
import { ErrorText } from '@dsh-extensions/ui-compat/client'
import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import css from './AgentPresetSection.module.css'
import { isBuiltInPreset, presetDisplayText } from './locales.ts'
import { presetGuide, PresetGuideDialog, trapPresetReaderTab } from './PresetGuideDialog.tsx'
import { PresetIcon } from './PresetIcon.tsx'
import { modeSelectionError } from './selection-error.ts'
import { requiresCodingTools } from './settings-store.ts'
import { useModeCardOrder } from './use-mode-card-order.ts'

/** Main-view mode used by the global accent and selection cards. */
export interface CurrentModeState { id?: string, sessionId?: string, blank: boolean, busy: boolean }

/** Settings actions and their shared controller state. */
export interface AgentPresetSectionInjected {
  hooks: {
    agentPresetSection: SnapshotStore<AgentPresetSectionState>
    currentMode: SnapshotStore<CurrentModeState>
    configurableModes: SnapshotStore<readonly string[]>
    modeSettings: ObservableSnapshot<ConfigFormSnapshot<ModeSettings>>
    /** Shared Coding Tools preference; off hides the built-in PTC and Minimal cards. */
    developerTools: ObservableSnapshot<boolean>
  }
  /** Stage the `cordis` preset and start a Creator-mode task; absent without a conversation flow. */
  startCreatorDraft?: () => void
  load: () => Promise<void>
  /** Open one preset's declared composition in the read-only viewer. */
  view: (id: string) => Promise<void>
  /** Close the read-only viewer. */
  closeView: () => void
  makeDefault: (id: string) => Promise<void>
  selectCurrent: (id: string) => Promise<void>
  saveModeOrder: (order: string[]) => Promise<boolean>
}
/** Props assembled by the settings renderer. */
export type AgentPresetSectionProps = Pick<PropsRuntime<'settings.section'>, 'close'> & PropsLocale<'extensions.agentPreset'> & InjectFace<AgentPresetSectionInjected> & PropsRenderSlots<'settings.mode.materials'>

function CardDescription({ text }: { text: string }): ReactNode {
  const ref = useRef<HTMLSpanElement | null>(null)
  const [truncated, setTruncated] = useState(false)
  useLayoutEffect(() => {
    const el = ref.current
    /* v8 ignore next -- the ref is attached before layout effects run. */
    if (el === null)
      return
    const measure = (): void => {
      setTruncated(el.scrollHeight > el.clientHeight)
    }
    measure()
    // Card width follows the settings pane, which resizes with the window.
    if (typeof ResizeObserver === 'undefined')
      return
    const observer = new ResizeObserver(measure)
    observer.observe(el)
    return () => {
      observer.disconnect()
    }
  }, [text])
  return (
    // Capped near the card's own width: the default half-viewport bubble would
    // spill a description out of the settings dialog and across the app behind it.
    <Tooltip label={text} side="bottom" delayMs={400} disabled={!truncated} maxWidth={360}>
      {/* The empty title stops the card body's native tooltip from climbing to
        this span: a cut-off description answers with one bubble, not two. */}
      <span ref={ref} className={css.cardDesc} title="">{text}</span>
    </Tooltip>
  )
}

/** Secondary mode actions share one menu so the selector remains compact. */
function PresetCardMenu({ name, isDefault, help, t, makeDefault, showGuide, view, disabled }: {
  name: string
  isDefault: boolean
  help: ReturnType<typeof presetGuide>
  t: AgentPresetSectionProps['t']
  makeDefault: () => void
  showGuide: (content: NonNullable<ReturnType<typeof presetGuide>>, page: PresetGuidePage) => void
  view: (trigger: HTMLButtonElement | null) => void
  disabled: boolean
}): ReactNode {
  const [open, setOpen] = useState(false)
  const trigger = useRef<HTMLButtonElement>(null)
  const actions = [
    ...isDefault
      ? []
      : [
          {
            id: 'default',
            label: t('setDefault'),
            run: makeDefault,
          },
        ],
    ...help === undefined
      ? []
      : [
          {
            id: 'details',
            label: t('modeExplanation'),
            run: () => showGuide(help, 'explanation'),
          },
          {
            id: 'usage',
            label: t('howToUse'),
            run: () => showGuide(help, 'usage'),
          },
        ],
    {
      id: 'view',
      label: t('view'),
      run: () => view(trigger.current),
    },
  ]
  return (
    <Menu
      open={open}
      portal
      autoFocus
      items={actions.map(({ id, label }) => ({ id, label }))}
      align="end"
      onClose={() => { setOpen(false) }}
      onSelect={(id) => {
        setOpen(false)
        trigger.current?.focus({ preventScroll: true })
        actions.find(action => action.id === id)?.run()
      }}
      anchor={(
        <Tooltip label={t('modeActions', { name })} side="top" portal>
          <button ref={trigger} type="button" className={css.iconButton} disabled={disabled} aria-label={t('modeActions', { name })} aria-haspopup="menu" aria-expanded={open} onClick={() => { setOpen(value => !value) }}>
            <IconEllipsisOutlineRegular size={16} />
          </button>
        </Tooltip>
      )}
    />
  )
}

/**
 * Render the roster with its default, mode help, composition viewer, and the guidance to Creator mode.
 * @param props Settings actions, snapshot hooks and localized text.
 * @returns The preset settings section.
 */
export function AgentPresetSection(props: AgentPresetSectionProps): import('react').ReactNode {
  const {
    useAgentPresetSection,
    load,
    view,
    closeView,
    makeDefault,
    selectCurrent,
    useCurrentMode,
    useConfigurableModes,
    useModeSettings,
    saveModeOrder,
    renderSlot,
    startCreatorDraft,
    close: closeSettings,
    useDeveloperTools,
    t,
  } = props

  const state = useAgentPresetSection(value => value)
  const configTabsId = useId()
  const current = useCurrentMode(value => value)
  const configurable = useConfigurableModes(value => value)
  const settings = useModeSettings(value => value)
  const [configChoice, setConfigChoice] = useState<string | undefined>()
  const [selectionError, setSelectionError] = useState<{ error: unknown } | null>(null)
  const developerTools = useDeveloperTools(enabled => enabled)
  const cardOrder = useModeCardOrder({
    rows: state.rows.toSorted((a, b) => {
      const rank = (id: string): number => [
        'standard',
        'security',
        'reverse',
        'writing',
      ].includes(id)
        ? [
            'standard',
            'security',
            'reverse',
            'writing',
          ].indexOf(id)
        : 4
      return rank(a.id) - rank(b.id)
    }).filter(row => isBuiltInPreset(row) && (developerTools || !requiresCodingTools(row))),
    order: settings.value?.modeOrder,
    enabled: settings.writable && !state.saving,
    saveOrder: saveModeOrder,
  })
  const configRows = state.rows.filter(row => configurable.includes(row.id))
  const configRow = configRows.find(row => row.id === (configChoice ?? current.id)) ?? configRows[0]
  const select = async (id: string): Promise<void> => {
    setSelectionError(null)
    try {
      await selectCurrent(id)
      setConfigChoice(id)
    }
    catch (error: unknown) {
      setSelectionError({ error })
    }
  }
  const [guide, setGuide] = useState<{
    content: NonNullable<ReturnType<typeof presetGuide>>
    page: PresetGuidePage
  } | null>(null)
  const viewTrigger = useRef<HTMLButtonElement | null>(null)
  const closeViewOnUnmount = useRef(closeView)
  useEffect(() => {
    void load()
  }, [load])
  useLayoutEffect(() => {
    closeViewOnUnmount.current = closeView
  }, [closeView])
  useEffect(() => () => {
    closeViewOnUnmount.current()
  }, [])
  const closeViewer = useCallback((): void => {
    closeView()
    viewTrigger.current?.focus()
  }, [closeView])
  const closeGuide = useCallback((): void => {
    setGuide(null)
  }, [])
  const showGuide = useCallback((content: NonNullable<ReturnType<typeof presetGuide>>, page: PresetGuidePage): void => {
    setGuide({ content, page })
  }, [])
  const viewKeyDown = useCallback((event: KeyboardEvent<HTMLDivElement>): void => {
    if (event.key === 'Escape') {
      event.preventDefault()
      event.stopPropagation()
      closeViewer()
    }
    else {
      trapPresetReaderTab(event)
    }
  }, [closeViewer])
  const viewed = state.view
  const viewedRow = viewed === null
    ? undefined
    : state.rows.find(row => row.id === viewed.id)
  const viewedTitle = viewed === null
    ? ''
    : viewedRow === undefined
      ? viewed.title
      : presetDisplayText(viewedRow, t).name
  // Creator mode authors presets in conversation; it needs the flow to land a
  // session in and the self-referential preset on the roster.
  const creator = startCreatorDraft !== undefined && state.rows.some(row => row.id === 'cordis')
    ? startCreatorDraft
    : undefined
  /* The custom group is where a preset of one's own appears, so its entry
     stays on screen even while the group is empty. */
  const creatorButton = creator === undefined
    ? null
    : (
        <button
          type="button"
          className={css.creatorButton}
          disabled={state.saving}
          onClick={() => {
            creator()
            closeSettings()
          }}
        >
          <IconPlusOutlineRegular size={14} />
          {t('creatorDraft')}
        </button>
      )
  return (
    <section className={css.section}>
      <div className={css.sectionHeader}>
        <h2 className={css.title}>{t('nav')}</h2>
        <p className={css.intro}>{t('sectionIntro')}</p>
      </div>
      {selectionError === null
        ? null
        : <p className={css.error} role="alert"><ErrorText error={selectionError.error} summary={modeSelectionError(selectionError.error, t)} /></p>}
      {state.error === null
        ? null
        : <p className={css.error} role="alert"><ErrorText error={state.error} /></p>}
      {([true, false] as const).map((builtIn) => {
        const rows = (builtIn
          ? cardOrder.items.map(item => item.row)
          : state.rows).filter(row => isBuiltInPreset(row) === builtIn && (developerTools || !requiresCodingTools(row)))
        const entry = builtIn ? null : creatorButton
        if (rows.length === 0 && entry === null)
          return null
        return (
          <section key={String(builtIn)} className={css.group}>
            <h3 className={css.groupHead}>{t(builtIn ? 'builtInGroup' : 'customGroup')}</h3>
            {rows.length === 0
              ? null
              : (
                  <ul
                    className={css.cards}
                    ref={builtIn ? cardOrder.listRef : undefined}
                    {...builtIn
                      ? cardOrder.listHandlers
                      : {}}
                  >
                    {rows.map((row) => {
                      const display = presetDisplayText(row, t)
                      const help = presetGuide(row.id, builtIn ? 'system' : 'user')
                      const orderState = builtIn
                        ? cardOrder.items.find(item => item.row.id === row.id)?.order
                        : undefined
                      const selected = current.id === undefined
                        ? row.isDefault
                        : current.id === row.id
                      const selectionAction = row.broken !== undefined
                        ? t('brokenBadge')
                        : t('selectCurrent')
                      return (
                        <li
                          key={row.id}
                          data-agent-preset-id={row.id}
                          data-mode={row.id}
                          data-pressing={orderState?.pressing || undefined}
                          data-dragging={orderState?.dragging || undefined}
                          data-settling={orderState?.settling || undefined}
                          data-over-forbidden={orderState?.overForbidden || undefined}
                          data-shifting={orderState?.shifting || undefined}
                          data-drop-forbidden={orderState?.forbidden || undefined}
                          style={orderState?.style}
                          onPointerDown={orderState?.onPointerDown}
                          onKeyDown={orderState?.onKeyDown}
                          className={[
                            css.card,
                            orderState?.reorderable ? css.cardReorderable : undefined,
                            row.broken === undefined
                              ? undefined
                              : css.cardBroken,
                            selected ? css.cardActive : undefined,
                          ].filter(Boolean).join(' ')}
                        >
                          <button
                            type="button"
                            className={css.cardMain}
                            data-mode-card-body
                            aria-pressed={selected}
                            disabled={selected || current.busy || (row.broken === undefined && state.saving)}
                            aria-disabled={row.broken !== undefined}
                            aria-label={`${selectionAction}: ${display.name}`}
                            title={selectionAction}
                            onClick={() => {
                              if (row.broken === undefined)
                                void select(row.id)
                            }}
                          >
                            <span className={css.cardHead}>
                              <span className={css.cardIdentity}>
                                <span className={css.orderBadge} data-mode-position={orderState?.position} aria-hidden="true">{orderState?.position}</span>
                                <PresetIcon id={row.id} size={20} className={css.cardIcon} />
                                <span className={css.cardName} title={display.name}>{display.name}</span>
                                {row.broken === undefined
                                  ? null
                                  : (
                                      <span className={css.brokenBadge}>
                                        {t('brokenBadge')}
                                        <span className={css.brokenTip} aria-hidden="true">{row.broken}</span>
                                      </span>
                                    )}
                                <Tag tone={row.isDefault ? 'solid' : 'outline'}>
                                  {row.isDefault
                                    ? t('inUse')
                                    : t(builtIn ? 'builtInGroup' : 'customGroup')}
                                </Tag>
                              </span>
                              <code className={css.cardId} title={row.id}>{row.id}</code>
                            </span>
                            <CardDescription text={display.description ?? t('noDescription')} />
                            {row.broken === undefined
                              ? null
                              : <span className={css.cardBrokenReason} role="alert">{row.broken}</span>}
                          </button>
                          <div className={css.cardFoot}>
                            {configurable.includes(row.id)
                              ? <Button variant="ghost" className={css.helpButton} onClick={() => setConfigChoice(row.id)}>{t('configure')}</Button>
                              : null}
                            <PresetCardMenu
                              name={display.name}
                              isDefault={row.isDefault}
                              help={help}
                              t={t}
                              disabled={state.saving}
                              makeDefault={() => { void makeDefault(row.id) }}
                              showGuide={showGuide}
                              view={(trigger) => {
                                viewTrigger.current = trigger
                                void view(row.id)
                              }}
                            />
                          </div>
                        </li>
                      )
                    })}
                    {builtIn && cardOrder.dropSlot !== null
                      ? <li aria-hidden="true" data-drop-slot-mode={cardOrder.dropSlot.id} data-hidden={cardOrder.dropSlot.hidden || undefined} className={css.dropSlot} style={cardOrder.dropSlot.style} />
                      : null}
                  </ul>
                )}
            {entry}
          </section>
        )
      })}
      {configRow === undefined
        ? null
        : (
            <section className={css.config}>
              <div className={css.configHead}>
                <h3 className={css.sectionHead}>{t('modeConfig')}</h3>
                <SegmentedControl id={configTabsId} label={t('modeConfig')} value={configRow.id} options={configRows.map(row => ({ value: row.id, label: presetDisplayText(row, t).name }))} onChange={setConfigChoice} />
              </div>
              <p className={css.configHint}>{t('modeConfigHint')}</p>
              <div className={css.materials}>{renderSlot('settings.mode.materials', { modeId: configRow.id })}</div>
            </section>
          )}
      {guide === null
        ? null
        : <PresetGuideDialog guide={guide.content} initialPage={guide.page} t={t} onClose={closeGuide} />}
      <Modal
        open={viewed !== null}
        onClose={closeViewer}
        closeLabel={t('close')}
        onKeyDownCapture={viewKeyDown}
        title={viewed === null
          ? ''
          : `${t('view')} · ${viewedTitle}`}
        className={css.dialog as string}
        footer={<Button variant="outline" autoFocus onClick={closeViewer}>{t('close')}</Button>}
      >
        {viewed === null
          ? null
          : <pre className={css.viewerCode}>{viewed.content}</pre>}
      </Modal>
    </section>
  )
}
