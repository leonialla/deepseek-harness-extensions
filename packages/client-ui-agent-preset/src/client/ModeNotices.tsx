import type { ReactNode } from 'react'
import type { ModeNoticesProps } from './types.ts'

/**
 * Render mode notices in the public composer dock for the main conversation only.
 * @param props Session identity, mode observation and registered notice renderer.
 * @returns The selected mode's notices; nothing while unresolved or in a side conversation.
 */
export function ModeNotices(props: ModeNoticesProps): ReactNode {
  const mode = props.useActiveMode(value => value)
  if (mode.id === undefined || mode.sessionId !== props.sessionId)
    return null
  return props.renderSlot('conversation.mode.notice', { modeId: mode.id })
}
