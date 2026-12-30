import type { ReactNode } from 'react'
import type { InkStartupProps } from '../types.ts'
import { FISH_LOGO_PATH, Modal } from '@deepseek-ai/dsh-client-ui-primitives/client'
import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { DefaultWordmark } from './DefaultWordmark.tsx'
import { playInk } from './ink-flow.ts'
import css from './InkStartup.module.css'

/**
 * Present the original ink film without the fork's custom wordmark or account flow.
 * @param props Ordered onboarding completion and localized copy.
 * @param props.complete Hand the viewport back to the original onboarding coordinator.
 * @param props.t Localized introduction copy.
 * @returns The full-window introduction, or nothing after dismissal.
 */
export function InkStartup({ complete, t }: InkStartupProps): ReactNode {
  const canvas = useRef<HTMLCanvasElement>(null)
  const tile = useRef<HTMLDivElement>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const [ready, setReady] = useState(false)
  const [entering, setEntering] = useState(false)
  const emblemId = useId()

  useEffect(() => {
    const appRoot = document.getElementById('root')
    const previous = appRoot?.inert
    if (appRoot)
      appRoot.inert = true
    return () => {
      if (appRoot)
        appRoot.inert = previous ?? false
      clearTimeout(timer.current)
    }
  }, [])

  useLayoutEffect(() => {
    if (canvas.current && tile.current)
      return playInk(canvas.current, tile.current, () => setReady(true))
  }, [])

  const enter = (): void => {
    if (entering)
      return
    setEntering(true)
    const motion = window.matchMedia('(prefers-reduced-motion: no-preference) and (forced-colors: none)').matches
    timer.current = setTimeout(complete, motion ? 360 : 0)
  }

  return (
    <Modal open headless title={t('title')} onClose={enter} className={css.scene!}>
      <div className={css.stage} data-ink-startup="" data-entering={entering ? '' : undefined}>
        <h1 className={css.title} tabIndex={-1} data-modal-autofocus="">{t('title')}</h1>
        <div className={css.identity}>
          <div ref={tile} className={css.emblem} aria-hidden="true">
            <svg viewBox="31 31 962 962" fill="none">
              <defs>
                <linearGradient id={emblemId} x1="32" y1="32" x2="992" y2="992" gradientUnits="userSpaceOnUse">
                  <stop stopColor="#1c202b" />
                  <stop offset="1" stopColor="#080a0f" />
                </linearGradient>
              </defs>
              <rect x="32" y="32" width="960" height="960" rx="224" fill={`url(#${emblemId})`} stroke="#303644" strokeWidth="2" />
              <path d={FISH_LOGO_PATH} transform="translate(157 261) scale(32.5)" fill="white" />
            </svg>
          </div>
          <DefaultWordmark />
          <p className={css.motto}>{t('motto')}</p>
        </div>
        <canvas ref={canvas} className={css.stream} aria-hidden="true" />
        <button type="button" className={css.enter} disabled={!ready || entering} onClick={enter}>{t('start')}</button>
      </div>
    </Modal>
  )
}
