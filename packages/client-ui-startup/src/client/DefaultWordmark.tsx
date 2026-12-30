import type { ReactNode } from 'react'
import { BrandWordmark } from '@deepseek-ai/dsh-client-ui-primitives/client'
import { useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import css from './InkStartup.module.css'

/**
 * Isolate the SDK wordmark's SVG resource ids from the sidebar's identical artwork.
 * @returns The default DSH wordmark with inherited scene colors and responsive width.
 */
export function DefaultWordmark(): ReactNode {
  const host = useRef<HTMLDivElement>(null)
  const [target, setTarget] = useState<ShadowRoot | null>(null)
  useLayoutEffect(() => {
    if (host.current)
      setTarget(host.current.shadowRoot ?? host.current.attachShadow({ mode: 'open' }))
  }, [])
  return (
    <div ref={host} className={css.mark} aria-hidden="true" data-default-wordmark="">
      {target && createPortal(
        <>
          <style>{'svg { display: block; width: 100%; height: auto; overflow: hidden; } @media (forced-colors: active) { svg { color: CanvasText; --dsw-alias-label-primary-inverted: Canvas; } }'}</style>
          <BrandWordmark includeMark={false} />
        </>,
        target,
      )}
    </div>
  )
}
