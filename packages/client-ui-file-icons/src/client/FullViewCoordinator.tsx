/** Adapt the original panel's presentation to the visible frame without replacing its content. */
import type { InjectFace, PropsLocale, PropsRuntime } from '@deepseek-ai/dsh-client-ui-slots/client'
import type { ReactNode } from 'react'
import type { FullViewControls, FullViewSample, FullViewTabState } from '../types.ts'
import { useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { FullViewTabs } from './full-view-tabs.ts'
import { FullViewTrigger } from './full-view-trigger.ts'

/** Root-owned sidebar commands; the component only measures and decorates public frame markers. */
export type FullViewCoordinatorProps = PropsRuntime<'shell.overlay'> & PropsLocale<'extensions.fileNavigation'> & InjectFace<{ readonly controls: FullViewControls }>

/** Preserve the sidebar width, animate presentation changes, and cancel detection on unmount. */
export function FullViewCoordinator({ controls, t }: FullViewCoordinatorProps): ReactNode {
  const anchor = useRef<HTMLSpanElement>(null)
  const tabs = useRef<FullViewTabs | undefined>(undefined)
  const [view, setView] = useState<FullViewTabState | null>(null)
  const [bounds, setBounds] = useState({ left: 0, width: 0 })
  const [portal, setPortal] = useState<HTMLElement | null>(null)
  useLayoutEffect(() => {
    const frame = anchor.current?.closest('[data-shell-overlay]')?.parentElement
    const column = frame?.querySelector<HTMLElement>('[data-rightbar-col]')
    if (frame === undefined || frame === null || column === null || column === undefined)
      return
    setPortal(frame)
    const main = frame.querySelector('[data-slot="main"]')?.parentElement
    const navigation = new FullViewTabs(controls.tabs, (state) => {
      setView(state)
      if (state === null) {
        frame.removeAttribute('data-extension-full-view')
        main?.removeAttribute('data-extension-full-view-main')
      }
      else {
        frame.setAttribute('data-extension-full-view', state.active)
        main?.setAttribute('data-extension-full-view-main', '')
      }
    })
    tabs.current = navigation
    let scheduled: number | undefined
    let resizeFrame: number | undefined
    const read = (): FullViewSample | undefined => {
      const panel = [
        ...column.querySelectorAll<HTMLElement>('[data-sidebar-right-panel][data-sidebar-right-open]'),
      ].find(node => node.closest('[hidden]') === null)
      if (panel === undefined)
        return undefined
      const { target, options } = controls.read()
      const sidebar = Number.parseFloat(getComputedStyle(frame).gridTemplateColumns) || 0
      const width = panel.getBoundingClientRect().width
      // The inline maximum retains pointer intent when the center's minmax clamps the rendered track.
      const requested = /minmax\(0px,\s*([\d.]+)px\)\s*$/u.exec(frame.style.gridTemplateColumns)
      return {
        target: panel.querySelector('[data-dockkit-host="dock"] [data-dockkit-content][data-dockkit-pane-active]') === null
          ? undefined
          : target,
        width,
        requestedWidth: requested === null
          ? width
          : Number(requested[1]),
        availableWidth: Math.max(0, frame.getBoundingClientRect().width - sidebar),
        open: true,
        fullscreen: panel.dataset.sidebarRightPanel === 'fullscreen',
        dragging: frame.hasAttribute('data-dragging'),
        options,
      }
    }
    const trigger = new FullViewTrigger(read, controls.enter)
    const measure = (): void => {
      scheduled = undefined
      const { options } = controls.read()
      const sidebar = Number.parseFloat(getComputedStyle(frame).gridTemplateColumns) || 0
      const available = Math.max(0, frame.getBoundingClientRect().width - sidebar)
      const left = Math.max(sidebar, Number.parseFloat(getComputedStyle(frame).getPropertyValue('--dsh-frame-leading-clearance')) || 0)
      const tabWidth = Math.max(0, frame.getBoundingClientRect().width - left)
      setBounds(previous => previous.left === left && previous.width === tabWidth
        ? previous
        : { left, width: tabWidth })
      navigation.sync()
      column.style.setProperty('--dsh-extension-full-view-width', `${available}px`)
      column.style.setProperty('--dsh-extension-full-view-duration', `${options.fullViewTransitionMs}ms`)
      for (const panel of column.querySelectorAll<HTMLElement>('[data-sidebar-right-panel]')) {
        panel.toggleAttribute('data-extension-retains-sidebar', sidebar > 0)
      }
      trigger.sample()
    }
    const schedule = (): void => {
      if (scheduled === undefined)
        scheduled = requestAnimationFrame(measure)
    }
    const presentation = new MutationObserver(schedule)
    presentation.observe(column, {
      subtree: true,
      attributes: true,
      attributeFilter: ['data-sidebar-right-panel', 'data-sidebar-right-open'],
      childList: true,
    })
    const layout = new MutationObserver(schedule)
    layout.observe(frame, {
      attributes: true,
      attributeFilter: [
        'style',
        'data-dragging',
        'data-sidebar-collapsed',
        'data-sidebar-drawer',
      ],
    })
    const resize = new ResizeObserver(schedule)
    resize.observe(column)
    const frameResize = new ResizeObserver(() => {
      frame.setAttribute('data-extension-frame-resizing', '')
      schedule()
      if (resizeFrame !== undefined)
        cancelAnimationFrame(resizeFrame)
      resizeFrame = requestAnimationFrame(() => {
        resizeFrame = requestAnimationFrame(() => {
          frame.removeAttribute('data-extension-frame-resizing')
          resizeFrame = undefined
        })
      })
    })
    frameResize.observe(frame)
    const sidebarColumn = frame.querySelector('[data-slot="sidebar"]')?.parentElement
    if (sidebarColumn !== null && sidebarColumn !== undefined)
      frameResize.observe(sidebarColumn)
    measure()
    return () => {
      trigger.dispose()
      tabs.current = undefined
      frame.removeAttribute('data-extension-full-view')
      main?.removeAttribute('data-extension-full-view-main')
      presentation.disconnect()
      layout.disconnect()
      resize.disconnect()
      frameResize.disconnect()
      if (resizeFrame !== undefined)
        cancelAnimationFrame(resizeFrame)
      frame.removeAttribute('data-extension-frame-resizing')
      if (scheduled !== undefined)
        cancelAnimationFrame(scheduled)
      for (const panel of column.querySelectorAll('[data-extension-retains-sidebar]'))
        panel.removeAttribute('data-extension-retains-sidebar')
      column.style.removeProperty('--dsh-extension-full-view-width')
      column.style.removeProperty('--dsh-extension-full-view-duration')
    }
  }, [controls])
  return (
    <>
      <span ref={anchor} hidden />
      {view !== null && portal !== null && createPortal(
        <div data-extension-full-view-tabs style={{ left: bounds.left, width: bounds.width }}>
          <div role="tablist" aria-label={t('fullView')}>
            {(['conversation', 'workspace'] as const).map(active => (
              <button
                key={active}
                type="button"
                role="tab"
                aria-selected={view.active === active}
                tabIndex={view.active === active
                  ? 0
                  : -1}
                onClick={() => { tabs.current?.select(active) }}
                onKeyDown={(event) => {
                  if (![
                    'ArrowLeft',
                    'ArrowRight',
                    'Home',
                    'End',
                  ].includes(event.key)) {
                    return
                  }
                  event.preventDefault()
                  const next = event.key === 'Home'
                    ? 'conversation'
                    : event.key === 'End'
                      ? 'workspace'
                      : active === 'conversation'
                        ? 'workspace'
                        : 'conversation'
                  tabs.current?.select(next)
                  event.currentTarget.parentElement?.querySelector<HTMLButtonElement>(`[data-full-view-tab="${next}"]`)?.focus()
                }}
                data-full-view-tab={active}
              >
                {t(active === 'conversation'
                  ? 'conversationTab'
                  : 'workspaceTab')}
              </button>
            ))}
          </div>
          <button type="button" onClick={() => { tabs.current?.exit() }}>{t('exitFullView')}</button>
        </div>,
        portal,
      )}
    </>
  )
}
