/** App-wide accent of the main view's conversation mode. */
import type { ObservableSnapshot } from '@deepseek-ai/dsh-client-store'
import type { CurrentModeState } from './AgentPresetSection.tsx'

/** Modes with their own accent; any other preset keeps the platform accent. */
export const ACCENT_MODES = [
  'standard',
  'security',
  'reverse',
  'writing',
  'chat',
  'ptc',
  'minimal',
  'cordis',
] as const

/** One mode with its own accent. */
export type AccentMode = typeof ACCENT_MODES[number]

/**
 * Narrow a preset identity to an accented mode.
 * @param id - Main-view preset identity, absent before a roster resolves.
 * @returns the accented mode, or undefined for a hidden, custom, or unknown preset.
 */
export function accentMode(id: string | undefined): AccentMode | undefined {
  return ACCENT_MODES.find(mode => mode === id)
}

/** Theme-owned, registered colors inherited by the mode's accent controls. */
const ACCENT_PROPERTIES = [
  '--dsh-mode-accent',
  '--dsh-mode-fill',
  '--dsh-mode-fill-hover',
  '--dsh-mode-marker',
  '--dsh-mode-marker-ink',
] as const

function colors(): Record<string, string> {
  const style = getComputedStyle(document.body)
  return Object.fromEntries(ACCENT_PROPERTIES.map(property => [
    property,
    style.getPropertyValue(property),
  ]))
}

/**
 * Mirror the main view's mode onto `body[data-dsh-mode]` for the lifetime of the returned disposer.
 * Changes within a conversation tween only its accent colors. Repeated changes continue from the
 * displayed colors; another conversation, reduced motion, or missing Web Animations updates directly.
 * @param currentMode - Main-view selection, including a pick staged on a new conversation.
 * @returns Disposer that cancels animation and removes the owned attributes and subscription.
 */
export function installModeAccent(currentMode: ObservableSnapshot<CurrentModeState>): () => void {
  if (typeof document === 'undefined')
    return () => {}
  const body = document.body
  let shown: { sessionId: string | undefined, mode: AccentMode | undefined } | undefined
  let animation: Animation | undefined
  const sync = (): void => {
    const state = currentMode.getSnapshot()
    const mode = accentMode(state.id)
    const previous = shown
    shown = { sessionId: state.sessionId, mode }
    if (previous !== undefined && previous.mode === mode && previous.sessionId === state.sessionId)
      return
    const fade = previous?.mode !== undefined && mode !== undefined && previous.mode !== mode
      && previous.sessionId === state.sessionId
      && typeof body.animate === 'function'
      && !window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const from = fade
      ? colors()
      : undefined
    // Suppress CSS transitions before cancelling so the next target can be measured immediately.
    body.dataset.dshModeAnimating = ''
    animation?.cancel()
    animation = undefined
    if (mode === undefined)
      delete body.dataset.dshMode
    else body.dataset.dshMode = mode
    const to = colors()
    if (from === undefined) {
      delete body.dataset.dshModeAnimating
      return
    }
    try {
      const active = body.animate([from, to], { duration: 240, easing: 'ease-out' })
      animation = active
      void active.finished.catch((_cancelledAnimation: unknown) => undefined).finally(() => {
        if (animation !== active)
          return
        animation = undefined
        delete body.dataset.dshModeAnimating
      })
    }
    catch (error) {
      delete body.dataset.dshModeAnimating
      console.warn('Could not animate the conversation mode accent:', error)
    }
  }
  const stop = currentMode.subscribe(sync)
  sync()
  return () => {
    stop()
    animation?.cancel()
    animation = undefined
    delete body.dataset.dshModeAnimating
    delete body.dataset.dshMode
  }
}
