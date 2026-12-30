/** Lightweight row colors derived from the existing catalog, without opening or retaining Sessions. */
import type { SessionListState } from '@deepseek-ai/dsh-api-session-controller/client'
import type { InjectFace, PropsLocale, PropsRuntime } from '@deepseek-ai/dsh-client-ui-slots/client'
import type {} from '@deepseek-ai/dsh-client-ui-workspace/client'
import type { SessionId } from '@deepseek-ai/dsh-session/types'
import type { ReactNode } from 'react'
import type {} from '../types.ts'
import type { AgentPresetSettingsKey } from './locales.ts'
import { useEffect } from 'react'
import css from './SessionModeColor.module.css'

const LABELS = {
  standard: 'presetStandardName',
  security: 'presetSecurityName',
  reverse: 'presetReverseName',
  writing: 'presetWritingName',
} as const satisfies Record<string, AgentPresetSettingsKey>

/** Modes carried by the original DSHU session color stripe. */
export type SessionColorMode = keyof typeof LABELS

/**
 * Resolve only readable, non-failed catalog metadata.
 * @param list - Existing catalog and projection summaries.
 * @param id - Row's Session identity.
 * @returns Its supported mode, or undefined for a blank, failed, unknown or unreadable Session.
 */
export function sessionColorMode(list: SessionListState, id: SessionId): SessionColorMode | undefined {
  const summary = list.byId[id]
  const projection = list.projectionsBySession[id]
  const values = projection?.values ?? summary?.projectionValues
  if (summary === undefined || summary.blank || projection?.state === 'error' || projection?.state === 'migration-required' || values?.extensionModeFailure === true)
    return undefined
  const mode = values?.agentPreset
  return mode === 'standard' || mode === 'security' || mode === 'reverse' || mode === 'writing'
    ? mode
    : undefined
}

/** Cold projection reads use the public cache API without creating a Session binding. */
export interface SessionModeColorInjected {
  /** Read metadata once for a visible row; errors remain in the shared projection snapshot. */
  refreshMode: (id: SessionId) => Promise<void>
}

/** Catalog identity, a bounded metadata read and the locale for a row. */
export type SessionModeColorProps = Pick<PropsRuntime<'sidebar.session.row.trailing'>, 'sessionId' | 'useSessions'> & PropsLocale<'extensions.agentPreset'> & InjectFace<SessionModeColorInjected>

/** Informational mode label; its ancestor row draws the stripe alongside existing status indicators. */
export function SessionModeColor({ sessionId, useSessions, refreshMode, t }: SessionModeColorProps): ReactNode {
  const mode = useSessions(list => sessionColorMode(list, sessionId))
  const needsRead = useSessions((list) => {
    const row = list.byId[sessionId]
    const projection = list.projectionsBySession[sessionId]
    return row !== undefined && !row.blank && (projection?.state ?? 'idle') === 'idle'
      && (row.projectionValues?.agentPreset === undefined || row.projectionValues.extensionModeFailure === undefined)
  })
  useEffect(() => {
    if (needsRead)
      void refreshMode(sessionId)
  }, [needsRead, refreshMode, sessionId])
  return mode === undefined
    ? null
    : <span className={css.label} data-session-mode-color={mode} role="img" aria-label={t(LABELS[mode])} />
}
