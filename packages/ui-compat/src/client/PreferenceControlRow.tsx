/** Shared settings rows with localized copy and a supplied control or choice menu. */
import type { ReactNode } from 'react'
import css from './PreferenceRow.module.css'

/** Full row props for a row whose control the caller supplies. */
export interface PreferenceControlRowProps {
  /** Row title. */
  title: string
  /** Supporting copy under the title. */
  description?: string | undefined
  /** Text announced under the description as an error or status line. */
  feedback?: string | undefined
  /** Announces the description itself as an error. */
  descriptionRole?: 'alert' | undefined
  /** Wrap controls as needed, keep them inline, or stack them below copy on narrow viewports. */
  layout?: 'wrap' | 'inline' | 'responsive' | undefined
  /** The control rendered beside or below the row copy. */
  children: ReactNode
}

/**
 * Render the shared Settings label, control, and separator in the selected layout.
 * @param props - row copy and the control.
 * @returns the settings row.
 */
export function PreferenceControlRow(props: PreferenceControlRowProps): import('react').ReactNode {
  const { title, description, feedback, descriptionRole, layout = 'wrap', children } = props

  return (
    <div className={css.row} data-preference-layout={layout}>
      <div className={css.rowText}>
        <div className={css.title}>{title}</div>
        {description === undefined
          ? null
          : <div className={css.desc} role={descriptionRole}>{description}</div>}
        {feedback === undefined
          ? null
          : <div role="alert" className={css.feedback}>{feedback}</div>}
      </div>
      <div className={css.control}>{children}</div>
    </div>
  )
}
