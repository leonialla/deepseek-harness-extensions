import type { TerminalView, TerminalViewState } from '@deepseek-ai/dsh-api-terminal-controller/client'
import type { InjectFace, PropsLocale, PropsRuntime } from '@deepseek-ai/dsh-client-ui-slots/client'
import type { ThemeSnapshot } from '@deepseek-ai/dsh-client-ui-theme/client'
import type { FontTypography } from '@dsh-extensions/client-ui-theme/client'
import type { ReactNode } from 'react'
import type { TerminalAppearance } from '../types.ts'
import type {} from './locales.ts'
import type { TerminalInjected } from './types.ts'
import { Button, IconPlusOutlineRegular } from '@deepseek-ai/dsh-client-ui-primitives/client'
import { FitAddon } from '@xterm/addon-fit'
import { LigaturesAddon } from '@xterm/addon-ligatures/lib/addon-ligatures.mjs'
import { Terminal } from '@xterm/xterm'
/** Sidebar terminal screen and connection recovery. */
import { useCallback, useEffect, useLayoutEffect, useRef } from 'react'
import { observeTerminalCursor } from './terminal-cursor.ts'
import { observeImeCommits } from './terminal-ime.ts'
import { TerminalTheme } from './terminal-theme.ts'
import css from './terminal.module.css'
import { TerminalHandBack } from './TerminalHandBack.tsx'
import '@xterm/xterm/css/xterm.css'

/** Standard sidebar owner share plus terminal model and localized copy. */
export type TerminalBodyProps = PropsRuntime<'sidebar.right.pane.tab'> & PropsLocale<'extensions.terminal'> & InjectFace<TerminalInjected>

/**
 * Render the retained terminal with the application theme.
 * @returns the terminal screen and any pending or exceptional state.
 */
export function TerminalBody({ useTabInfo, useTerminal, useTheme, useTypography, useAppearance, view, t }: TerminalBodyProps): ReactNode {
  const { tab } = useTabInfo()
  const theme = useTheme(value => value)
  const typography = useTypography(value => value)
  const appearance = useAppearance(value => value)
  const model = view(tab.id)
  const state = useTerminal(tab.id)
  useEffect(() => model.mount(), [model])
  const openTerminalTab = useCallback(() => {
    tab.actions.openTab('terminal', { replaceTab: true })
  }, [tab.actions])
  const connectTerminal = useCallback(() => {
    model.connect()
  }, [model])
  const refreshTerminal = useCallback((): void => {
    void model.refresh()
  }, [model])
  if (state === undefined)
    return null
  const newTerminal = (
    <Button
      variant="primary"
      size={state.issue === 'missingTerminal'
        ? 'md'
        : 'sm'}
      icon={<span className={css.actionIcon} aria-hidden="true"><IconPlusOutlineRegular /></span>}
      onClick={openTerminalTab}
    >
      {t('new')}
    </Button>
  )
  if (state.issue === 'missingTerminal') {
    return (
      <section className={css.root} data-sidebar-terminal>
        <div className={css.empty}>
          <svg width="36" height="36" viewBox="0 0 28 28" fill="none" aria-hidden="true">
            <rect x="3" y="5" width="22" height="19" rx="3" fill="#17191d" />
            <path d="m8 10 4 4-4 4M15 18h5" stroke="#fff" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <p className={css.emptyMessage} role="alert">{t('missingTerminal')}</p>
          {newTerminal}
        </div>
      </section>
    )
  }
  const error = state.phase === 'disconnected'
    ? undefined
    : state.issue === undefined
      ? state.error ?? state.info?.error
      : t(state.issue)
  let status: string | undefined
  if (state.phase === 'idle' || state.phase === 'loading') {
    status = t('loading')
  }
  else
    if (state.phase === 'creating' || state.phase === 'connecting' || state.phase === 'disconnected') {
      status = t(state.phase)
    }
    else
      if (state.info?.state === 'exited') {
        status = t('exited', {
          code: String(state.info.exitCode ?? '—'),
        })
      }
      else
        if (state.info?.state === 'failed') {
          status = t('unavailable')
        }
        else
          if (state.phase === 'closed') {
            status = t('closed')
          }
  const ended = state.info?.state === 'exited' || state.phase === 'closed'
  const retry = !ended && (state.phase === 'failed' || state.phase === 'disconnected')
  const readOnly = state.phase === 'connected' && state.info?.state === 'running' && !state.writable
  // An Agent terminal the person took over can go back to its Agent until that Agent gives the terminal up.
  const returnable = state.phase === 'connected' && state.info?.state === 'running' && state.info.origin === 'agent'
    && state.info.control === 'user' && state.info.agentReleased !== true
  let retryKey: 'reconnect' | 'retry' = 'retry'
  if (state.phase === 'disconnected')
    retryKey = 'reconnect'
  return (
    <section className={css.root} data-sidebar-terminal>
      {(status !== undefined || retry || readOnly) && (
        <div className={css.status} role="status">
          {status}
          {readOnly && (
            <>
              {t('readonly')}
              {' '}
              <Button variant="outline" size="sm" onClick={connectTerminal}>{t('control')}</Button>
            </>
          )}
          {retry && (state.info === undefined
            ? <Button variant="outline" size="sm" onClick={refreshTerminal}>{t(retryKey)}</Button>
            : <Button variant="outline" size="sm" onClick={connectTerminal}>{t('reconnect')}</Button>)}
          {ended && newTerminal}
        </div>
      )}
      {returnable && <TerminalHandBack model={model} t={t} />}
      {state.info !== undefined && <TerminalScreen state={state} model={model} visible={tab.visible} label={t('title')} theme={theme} typography={typography} appearance={appearance} />}
      {error !== undefined && <p className={css.error} role="alert">{t('failed', { message: error })}</p>}
    </section>
  )
}

/**
 * xterm.js reports the person's input and terminal-protocol replies through the same data event, so input that
 * follows a person's gesture within this window counts as typed; IME commits arrive in a later task. Scrolling is
 * not a gesture: xterm turns the wheel into arrow keys on the alternate screen, and reading must not take over.
 */
const TYPED_INPUT_WINDOW_MS = 250
const INPUT_GESTURES = [
  'keydown',
  'beforeinput',
  'paste',
  'compositionend',
  'drop',
  'mousedown',
  'touchstart',
] as const
/** Focus-in and focus-out reports (DECSET 1004) that xterm.js sends when a click focuses the screen. */
const FOCUS_REPORTS = new Set(['\x1B[I', '\x1B[O'])

/* oxlint-disable typescript/no-non-null-assertion -- React sets the DOM ref, then these effects initialize and use the emulator. */
function TerminalScreen({ state, model, visible, label, theme, typography, appearance }: {
  state: TerminalViewState
  model: TerminalView
  visible: boolean
  label: string
  theme: ThemeSnapshot
  typography: FontTypography
  appearance: TerminalAppearance
}): ReactNode {
  const element = useRef<HTMLDivElement>(null)
  const terminal = useRef<Terminal>(undefined)
  const fit = useRef<FitAddon>(undefined)
  const colors = useRef<TerminalTheme>(undefined)
  const ligatures = useRef<LigaturesAddon>(undefined)
  const fontWeight = typography.terminalFontWeight
  const fontWeightBold = appearance.fontWeightBold === 'inherit'
    ? fontWeight
    : appearance.fontWeightBold
  const palette = appearance.palette[theme.active.colorScheme]
  const lastRevision = useRef(0)
  const fontFamily = terminalFontFamily(theme.fontFamilies.terminal)
  const fontSize = theme.fontSizes.terminal
  const current = useRef({
    state,
    visible,
    fontFamily,
    fontSize,
    fontWeight,
    fontWeightBold,
    appearance,
  })
  current.current = {
    state,
    visible,
    fontFamily,
    fontSize,
    fontWeight,
    fontWeightBold,
    appearance,
  }

  useLayoutEffect(() => {
    const node = element.current!
    const xterm = new Terminal({
      allowProposedApi: true,
      fontWeight: current.current.fontWeight,
      fontWeightBold: current.current.fontWeightBold,
      drawBoldTextInBrightColors: current.current.appearance.drawBoldTextInBrightColors,
      minimumContrastRatio: current.current.appearance.minimumContrastRatio,
      cursorBlink: true,
      fontSize: current.current.fontSize,
      fontFamily: current.current.fontFamily,
      scrollback: current.current.state.environment?.scrollback ?? 0,
    })
    const addon = new FitAddon()
    xterm.loadAddon(addon)
    xterm.open(node)
    const palette = new TerminalTheme(xterm)
    colors.current = palette
    const cursor = observeTerminalCursor(xterm, node, () => palette.cursor)
    xterm.textarea?.setAttribute('aria-label', label)
    const selectAll = (): void => {
      xterm.selectAll()
    }
    const inputElement = xterm.textarea
    inputElement?.setAttribute('data-terminal-input', '')
    inputElement?.addEventListener('dsh-terminal-select-all', selectAll)
    terminal.current = xterm
    fit.current = addon
    lastRevision.current = 0
    let gestureAt = Number.NEGATIVE_INFINITY
    const gesture = (): void => {
      gestureAt = performance.now()
    }
    for (const type of INPUT_GESTURES)
      node.addEventListener(type, gesture, { capture: true, passive: true })
    const input = xterm.onData((data) => {
      model.write(data, performance.now() - gestureAt < TYPED_INPUT_WINDOW_MS && !FOCUS_REPORTS.has(data))
    })
    const ime = observeImeCommits(xterm, node)
    const measure = (): void => {
      if (!current.current.visible || !current.current.state.writable || node.clientWidth === 0 || node.clientHeight === 0)
        return
      fitScreen(xterm, addon, current.current.state, model)
    }
    const observer = new ResizeObserver(measure)
    observer.observe(node)
    return () => {
      inputElement?.removeEventListener('dsh-terminal-select-all', selectAll)
      ime.dispose()
      observer.disconnect()
      for (const type of INPUT_GESTURES)
        node.removeEventListener(type, gesture, { capture: true })
      input.dispose()
      cursor.dispose()
      palette.dispose()
      ligatures.current?.dispose()
      ligatures.current = undefined
      xterm.dispose()
      terminal.current = undefined
      fit.current = undefined
    }
  }, [model])

  useLayoutEffect(() => {
    colors.current!.update(palette)
  }, [palette, model])

  useLayoutEffect(() => {
    const xterm = terminal.current!
    xterm.options.fontWeightBold = fontWeightBold
    xterm.options.drawBoldTextInBrightColors = appearance.drawBoldTextInBrightColors
    xterm.options.minimumContrastRatio = appearance.minimumContrastRatio
  }, [
    fontWeightBold,
    appearance.drawBoldTextInBrightColors,
    appearance.minimumContrastRatio,
    model,
  ])

  useLayoutEffect(() => {
    const xterm = terminal.current!
    if (xterm.options.fontFamily === fontFamily && xterm.options.fontSize === fontSize && xterm.options.fontWeight === fontWeight)
      return
    // xterm remeasures cells on option change; refit so the Host grid follows the new cell size.
    xterm.options.fontFamily = fontFamily
    xterm.options.fontSize = fontSize
    xterm.options.fontWeight = fontWeight
    const { state: live, visible: shown } = current.current
    if (shown && live.writable && element.current!.clientWidth && element.current!.clientHeight) {
      fitScreen(xterm, fit.current!, live, model)
    }
  }, [
    fontFamily,
    fontSize,
    fontWeight,
    model,
  ])

  useLayoutEffect(() => {
    const xterm = terminal.current!
    const enabled = typography.terminalFontLigatures
    if (enabled !== false) {
      const addon = new LigaturesAddon({
        fontFeatureSettings: typeof enabled === 'string'
          ? enabled
          : '"liga" on, "calt" on',
      })
      xterm.loadAddon(addon)
      ligatures.current = addon
    }
    element.current!.style.fontVariantLigatures = enabled === false
      ? 'none'
      : 'normal'
    if (xterm.rows > 0)
      xterm.refresh(0, xterm.rows - 1)
    return () => {
      ligatures.current?.dispose()
      ligatures.current = undefined
    }
  }, [typography.terminalFontLigatures, model])

  useLayoutEffect(() => {
    const xterm = terminal.current!
    const render = state.render
    if (render === undefined || render.revision <= lastRevision.current)
      return
    lastRevision.current = render.revision
    if (render.frame.type === 'snapshot') {
      xterm.reset()
      xterm.resize(render.frame.info.cols, render.frame.info.rows)
    }
    xterm.write(render.frame.type === 'snapshot'
      ? render.frame.screen
      : render.frame.data, () => {
      model.acknowledge(render.revision)
    })
  }, [state.render, model])

  useLayoutEffect(() => {
    const xterm = terminal.current!
    xterm.options.disableStdin = !state.writable
    if (visible && state.writable && element.current !== null && element.current.clientWidth > 0 && element.current.clientHeight > 0) {
      fitScreen(xterm, fit.current!, state, model)
    }
    else
      if (state.info !== undefined && !state.writable) {
        xterm.resize(state.info.cols, state.info.rows)
      }
  }, [
    visible,
    state.writable,
    state.info?.cols,
    state.info?.rows,
    model,
  ])
  useEffect(() => {
    terminal.current!.textarea?.setAttribute('aria-label', label)
  }, [label])
  useEffect(() => {
    if (visible && state.writable)
      terminal.current!.focus()
  }, [visible, state.writable])
  return <div className={css.screen} ref={element} style={{ backgroundColor: palette.background, color: palette.foreground }} />
}
/* oxlint-enable typescript/no-non-null-assertion */

/** Built-in terminal stack placed after the user's normalized list. */
const TERMINAL_FONT_STACK = 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace'

function terminalFontFamily(list: string): string {
  return list === ''
    ? TERMINAL_FONT_STACK
    : `${list}, ${TERMINAL_FONT_STACK}`
}

function fitScreen(xterm: Terminal, fit: FitAddon, state: TerminalViewState, model: TerminalView): void {
  const dimensions = fit.proposeDimensions()
  const environment = state.environment
  if (dimensions === undefined || environment === undefined)
    return
  const cols = Math.min(dimensions.cols, environment.maxCols)
  const rows = Math.min(dimensions.rows, environment.maxRows)
  if (cols < 2 || rows < 1)
    return
  xterm.resize(cols, rows)
  model.resize(cols, rows)
}
