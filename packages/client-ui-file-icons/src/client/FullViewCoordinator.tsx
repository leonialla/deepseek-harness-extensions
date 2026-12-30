/** Adapt the original panel's presentation to the visible frame without replacing its content. */
import type { InjectFace, PropsRuntime } from '@deepseek-ai/dsh-client-ui-slots/client'
import type { ReactNode } from 'react'
import type { FullViewControls, FullViewSample } from '../types.ts'
import { useLayoutEffect, useRef } from 'react'
import { FullViewTrigger } from './full-view-trigger.ts'

/** Root-owned sidebar commands; the component only measures and decorates public frame markers. */
export type FullViewCoordinatorProps = PropsRuntime<'shell.overlay'> & InjectFace<{ readonly controls: FullViewControls }>

/** Preserve the sidebar width, animate presentation changes, and cancel detection on unmount. */
export function FullViewCoordinator({ controls }: FullViewCoordinatorProps): ReactNode {
  const anchor = useRef<HTMLSpanElement>(null)
  useLayoutEffect(() => {
    const frame = anchor.current?.closest('[data-shell-overlay]')?.parentElement
    const column = frame?.querySelector<HTMLElement>('[data-rightbar-col]')
    if (frame === undefined || frame === null || column === null || column === undefined)
      return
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
  return <span ref={anchor} hidden />
}
