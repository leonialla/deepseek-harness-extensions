import type { PresetDisplaySource } from '@deepseek-ai/dsh-agent-preset-registry/types'
import type { ObservableSnapshot, SnapshotStore } from '@deepseek-ai/dsh-client-store'
// Type-only: pulls the ui-conversation SlotMap merge (the header actions).
import type {} from '@deepseek-ai/dsh-client-ui-conversation/client'
import type { InjectFace, PropsLocale, PropsRuntime } from '@deepseek-ai/dsh-client-ui-slots/client'
/**
 * Shows the recorded preset after the Host locks selection. Hide this label while the composer still
 * offers the choice.
 */

import type { SessionId } from '@deepseek-ai/dsh-session/types'
import type { AgentPresetSeatState } from './seat-store.ts'
import type { AgentPresetSettingsState } from './settings-store.ts'
import { useEffect, useState } from 'react'
import css from './AgentPresetLabel.module.css'
import { presetDisplayText } from './locales.ts'

import { modeTone } from './mode-tone.ts'
import modeCard from './ModeCard.module.css'
import { PresetPicker } from './PresetPicker.tsx'
import { modeSelectionError } from './selection-error.ts'

/** Registration-side business face for the header label. */
export interface AgentPresetLabelInjected {
  hooks: {
    /** Roster snapshot bound by the renderer as useAgentPresets. */
    agentPresets: SnapshotStore<AgentPresetSettingsState>
    developerTools: ObservableSnapshot<boolean>
  }
  /** Read the roster, so the label can show a name rather than an id. */
  load: () => Promise<void>
  selectPreset: (sessionId: SessionId, id: string) => Promise<void>
  /** Read display metadata for one Session's recorded preset. */
  readLabel: (sessionId: SessionId) => Promise<PresetDisplaySource | null>
}

/** Full component props. */
export type AgentPresetLabelProps
  = PropsRuntime<'conversation.session.header.actions'>
    & PropsLocale<'extensions.agentPreset'>
    & InjectFace<AgentPresetLabelInjected>

/**
 * Render this session's agent-preset name beside its title.
 * @param props - composed slot props.
 * @returns the label, or null when the session records no preset or its composer still offers the choice.
 */
export function AgentPresetLabel(props: AgentPresetLabelProps): import('react').ReactNode {
  const {
    sessionId,
    useSessions,
    useAgentPresets,
    load,
    readLabel,
    t,
  } = props

  const preset = useSessions((state) => {
    const values = state.byId[sessionId]?.projectionValues
    if (typeof values?.agentPreset !== 'string')
      return undefined
    // The composer chip names a started Session's preset while it can still change.
    return values.sessionListMetadata?.blank === false && values.agentPresetSelectable === true
      ? undefined
      : values.agentPreset
  })
  const options = useAgentPresets(state => state.options)
  const rosterFailed = useAgentPresets(state => state.status === 'error')
  const [sessionLabel, setSessionLabel] = useState<{ preset: string, source: PresetDisplaySource | null }>()

  useEffect(() => {
    // Deployments that compose no presets never label anything, so the roster
    // is only worth a request once a session reports one.
    if (preset !== undefined)
      void load()
  }, [preset, load])

  useEffect(() => {
    if (preset === undefined || !rosterFailed)
      return
    let active = true
    void readLabel(sessionId).then((source) => {
      if (active)
        setSessionLabel({ preset, source })
    }, () => {
      // A failed label read keeps the recorded id.
    })
    return () => {
      active = false
    }
  }, [
    preset,
    readLabel,
    rosterFailed,
    sessionId,
  ])

  const [busy, setBusy] = useState(false)
  const [selectionError, setSelectionError] = useState<AgentPresetSeatState['error']>(null)
  const developerTools = props.useDeveloperTools(value => value)
  const running = props.useSession(value => value.running)
  const option = options.find(entry => entry.id === preset)
  let text: ReturnType<typeof presetDisplayText> | undefined
  if (option !== undefined) {
    text = presetDisplayText(option, t)
  }
  else if (rosterFailed && sessionLabel !== undefined && sessionLabel.preset === preset && sessionLabel.source !== null) {
    text = presetDisplayText(sessionLabel.source, t)
  }
  if (preset === undefined)
    return null
  return (
    <PresetPicker
      t={t}
      state={{
        options,
        current: preset,
        busy: busy || running,
        error: selectionError,
        introduce: false,
      }}
      developerTools={developerTools}
      hint={text?.description ?? t('headerHint')}
      side="bottom"
      classes={{
        trigger: [modeCard.card, modeCard[modeTone(preset)]].join(' '),
        icon: css.icon,
        label: css.name,
        chevron: css.chevron,
      }}
      label={text?.name ?? preset}
      dismissRefusal={() => setSelectionError(null)}
      select={async (id) => {
        setBusy(true)
        setSelectionError(null)
        try {
          await props.selectPreset(sessionId, id)
          return undefined
        }
        catch (error: unknown) {
          const reason = modeSelectionError(error, t)
          const target = options.find(row => row.id === id)
          setSelectionError(target === undefined
            ? reason
            : { preset: target, reason, failure: error })
          return reason
        }
        finally {
          setBusy(false)
        }
      }}
    />
  )
}
