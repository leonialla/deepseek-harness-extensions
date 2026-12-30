import type { ObservableSnapshot } from '@deepseek-ai/dsh-client-store'
import type {} from '@deepseek-ai/dsh-client-ui-conversation/client'
import type { InjectFace, PropsRenderSlots, PropsRuntime } from '@deepseek-ai/dsh-client-ui-slots/client'
import type { CurrentModeState } from './AgentPresetSection.tsx'
import type {} from './slots.ts'

/** Main-view mode observed by the conversation notice owner. */
export interface ModeNoticesInjected {
  hooks: { activeMode: ObservableSnapshot<CurrentModeState> }
}

/** Session identity, observed mode and rendering capability needed by mode notices. */
export type ModeNoticesProps = Pick<PropsRuntime<'conversation.input.dock'>, 'sessionId'>
  & PropsRenderSlots<'conversation.mode.notice'> & InjectFace<ModeNoticesInjected>
