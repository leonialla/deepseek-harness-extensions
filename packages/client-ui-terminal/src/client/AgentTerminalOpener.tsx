import type {} from '@deepseek-ai/dsh-client-ui-conversation/client'
import type { PropsRuntime } from '@deepseek-ai/dsh-client-ui-slots/client'
import type { ReactNode } from 'react'
/** A displayed Session's header watches its terminals and opens the ones its Agent starts. */
import { useEffect } from 'react'

/** The plugin owns tab placement; the component only ties the watch to the displayed Session. */
export interface AgentTerminalOpenerInjected {
  /** @returns the release of this Session's terminal watch. */
  readonly watchAgentTerminals: () => () => void
}

/**
 * Watch Agent terminals while the Session header is displayed, so its sidebar store accepts new tabs.
 * @returns nothing; the effect is the whole component.
 */
export function AgentTerminalOpener({ watchAgentTerminals }: PropsRuntime<'conversation.session.header.actions'> & AgentTerminalOpenerInjected): ReactNode {
  useEffect(() => watchAgentTerminals(), [watchAgentTerminals])
  return null
}
