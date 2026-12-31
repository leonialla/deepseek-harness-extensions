/**
 * Shipped preset texts. A preset is a named snippet a deployment mounts by id,
 * so the text lives here instead of inside the plugin that happens to compose
 * it first.
 *
 * @module @dsh-extensions/prompt-appends/presets
 */

import { DESTRUCTIVE_OPERATIONS_EN } from './text/destructive-operations.en.ts'

/** Accepted configuration values; legacy `zh` also selects English built-in text. */
export type PresetLanguage = 'zh' | 'en'

/** Ids of the presets this build ships. */
export const PRESET_IDS = ['safety/destructive-operations'] as const

/** One shipped preset id. */
export type PresetId = (typeof PRESET_IDS)[number]

/** Built-in model instructions are independent of the interface language. */
const PRESET_TEXT: Record<PresetId, string> = {
  'safety/destructive-operations': DESTRUCTIVE_OPERATIONS_EN,
}

/**
 * Resolve one preset's text.
 * @param id - preset id from configuration.
 * @returns The English preset text.
 */
export function presetText(id: PresetId): string {
  return PRESET_TEXT[id]
}

/**
 * Test whether a configured id names a shipped preset.
 * @param id - id from configuration.
 * @returns Whether this build ships the id.
 */
export function isPresetId(id: string): id is PresetId {
  return (PRESET_IDS as readonly string[]).includes(id)
}
