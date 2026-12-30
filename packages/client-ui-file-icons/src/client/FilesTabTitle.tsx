import type {} from '@deepseek-ai/dsh-client-ui-sidebar-right/client'
/** A Catppuccin folder glyph in the official files title slot. */
import type { PropsRuntime } from '@deepseek-ai/dsh-client-ui-slots/client'
import type { ReactNode } from 'react'

/**
 * @param props - The original tab's live title hook, shared by docked and floating headers.
 * @returns The shared folder artwork and the unchanged live title.
 */
export function FilesTabTitle(props: PropsRuntime<'sidebar.right.pane.tab.title'>): ReactNode {
  const { tab } = props.useTabInfo()
  return (
    <>
      <span data-catppuccin-folder-icon aria-hidden="true" />
      {tab.title}
    </>
  )
}
