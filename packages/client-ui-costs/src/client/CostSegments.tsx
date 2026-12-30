/** Wrapping button group for cost periods, grouping modes, and origin filters. */
import css from './Costs.module.css'

/** One option in a {@link CostSegments} group. */
export interface CostSegmentOption<Value extends string> {
  value: Value
  label: string
}

interface CostSegmentsInput<Value extends string> {
  value: Value
  options: readonly CostSegmentOption<Value>[]
  onChange: (next: Value) => void
  label: string
  className?: string | undefined
}

/**
 * Render mutually exclusive buttons that wrap as their labels require.
 * @param props - Controlled value, display options, accessible group label, and change handler.
 * @returns A `role="group"` switcher matching the toolbar button height.
 */
export function CostSegments<Value extends string>(props: CostSegmentsInput<Value>): import('react').ReactNode {
  const { value, options, onChange, label, className } = props

  return (
    <div className={[css.segment, className].filter(Boolean).join(' ')} role="group" aria-label={label}>
      {options.map((option) => {
        const active = option.value === value
        return (
          <button
            type="button"
            key={option.value}
            className={css.segmentButton}
            aria-pressed={active}
            onClick={() => {
              onChange(option.value)
            }}
          >
            {option.label}
          </button>
        )
      })}
    </div>
  )
}
