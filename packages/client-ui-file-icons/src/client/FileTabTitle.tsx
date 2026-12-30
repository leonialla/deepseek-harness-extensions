/** A document title using the same filename associations as its tree row. */
import type { PropsRuntime } from '@deepseek-ai/dsh-client-ui-slots/client'
import type { ReactNode } from 'react'

/** Retain the tab's live title in docked strips and floating headers. */
export function FileTabTitle({ useTabInfo }: PropsRuntime<'sidebar.right.pane.tab.title'>): ReactNode {
  const { tab } = useTabInfo()
  return (
    <>
      <span data-catppuccin-file-path={tab.title} aria-hidden="true" />
      {tab.title}
    </>
  )
}
