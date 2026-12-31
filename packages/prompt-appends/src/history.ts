import type { ProjectionDefinition } from '@deepseek-ai/dsh-session-projection'
import { z } from 'zod'

/** Active sources owned by prompt-appends, reconstructed from authoritative system messages. */
export const appendSources: ProjectionDefinition<'promptAppendSources', Record<string, number>> = {
  key: 'promptAppendSources',
  stateSchema: z.record(z.string(), z.number()),
  stateVersion: 1,
  init: () => ({}),
  apply(state, event) {
    if (event.type !== 'system/message' || event.data.message.source.kind !== 'system-prompt')
      return state
    const { source, content } = event.data.message
    if (source.sections === undefined)
      return {}
    const active = source.reset
      ? {}
      : { ...state }
    for (const section of source.sections) {
      if (!section.name.startsWith('prompt-append:'))
        continue
      const block = section.state === 'active'
        ? content[section.contentIndex]
        : undefined
      if (section.state === 'active' && block?.type === 'text' && block.text.trim() !== '')
        active[section.name] = section.order
      else
        delete active[section.name]
    }
    return active
  },
}
