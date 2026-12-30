import type { PropsLocale } from '@deepseek-ai/dsh-client-ui-slots/client'
import type { RangeWindow } from '@dsh-extensions/client-ui-finance-core/client'
import type { PointerEvent } from 'react'
import { rangeStyles as css, shiftRangeWindow } from '@dsh-extensions/client-ui-finance-core/client'
/** Range selection over a time axis, with the two-handle treatment used by balance history in Settings. */
import { useRef, useState } from 'react'

/** Handle positions are whole percentages of the visible time span. */
const LAST = 100

/** The whole time span. */
export const fullRange: RangeWindow = { start: 0, end: LAST }

interface CostRangeInput {
  range: RangeWindow
  label: (position: number) => string
  change: (range: RangeWindow) => void
  t: PropsLocale<'settings.finance'>['t']
}

/**
 * Move either handle by pointer or keyboard, or drag the selection to shift both.
 * @param props - Selected percentages, a formatter for the time at a percentage, and the change callback.
 * @returns Two labelled sliders that always select at least one percent of the span.
 */
export function CostRange(props: CostRangeInput): import('react').ReactNode {
  const { range, label, change, t } = props

  const track = useRef<HTMLDivElement>(null)
  const grab = useRef<{ pointer: number, x: number, width: number, range: RangeWindow }>(undefined)
  const [dragging, setDragging] = useState(false)
  const release = (event: PointerEvent): void => {
    if (grab.current?.pointer !== event.pointerId)
      return
    grab.current = undefined
    setDragging(false)
  }
  return (
    <div className={css.rangeTrack} ref={track}>
      <span
        className={css.rangeSelection}
        aria-hidden="true"
        data-dragging={dragging}
        style={{ left: `${range.start}%`, right: `${LAST - range.end}%` }}
        onPointerDown={(event) => {
          const width = track.current?.getBoundingClientRect().width ?? 0
          if (event.button !== 0 || width === 0)
            return
          grab.current = {
            pointer: event.pointerId,
            x: event.clientX,
            width,
            range,
          }
          setDragging(true)
          event.currentTarget.setPointerCapture(event.pointerId)
        }}
        onPointerMove={(event) => {
          const from = grab.current
          if (from?.pointer === event.pointerId)
            change(shiftRangeWindow(from.range, LAST, (event.clientX - from.x) / from.width * LAST))
        }}
        onPointerUp={release}
        onPointerCancel={release}
        onLostPointerCapture={release}
      />
      <input
        type="range"
        aria-label={t('balance.start')}
        min={0}
        max={LAST}
        value={range.start}
        aria-valuetext={label(range.start)}
        onChange={(event) => {
          change({
            start: Math.min(event.currentTarget.valueAsNumber, range.end - 1),
            end: range.end,
          })
        }}
      />
      <input
        type="range"
        aria-label={t('balance.end')}
        min={0}
        max={LAST}
        value={range.end}
        aria-valuetext={label(range.end)}
        onChange={(event) => {
          change({
            start: range.start,
            end: Math.max(event.currentTarget.valueAsNumber, range.start + 1),
          })
        }}
      />
    </div>
  )
}
