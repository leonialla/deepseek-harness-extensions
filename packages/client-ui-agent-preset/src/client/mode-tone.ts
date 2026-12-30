/** Mode identity tones: the built-in presets own a color, everything else stays neutral. */

/** Card tone for one preset id. */
export type ModeTone = 'standard' | 'security' | 'reverse' | 'writing' | 'chat' | 'ptc' | 'minimal' | 'cordis' | 'neutral'

const MODE_TONES: Readonly<Record<string, ModeTone>> = {
  standard: 'standard',
  security: 'security',
  reverse: 'reverse',
  writing: 'writing',
  chat: 'chat',
  ptc: 'ptc',
  minimal: 'minimal',
  cordis: 'cordis',
}

/**
 * Read the color identity of a preset.
 * @param id - preset id recorded by a Session, or absent while unknown.
 * @returns the built-in card tone, or neutral for custom and unknown presets.
 */
export function modeTone(id: string | null | undefined): ModeTone {
  return (typeof id === 'string'
    ? MODE_TONES[id]
    : undefined) ?? 'neutral'
}
