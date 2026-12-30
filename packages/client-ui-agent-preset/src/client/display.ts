/** Extend public display resolution while preserving user-authored metadata. @module */
import type { BuiltInPresetCopyKey, PresetDisplaySource, PresetDisplayText } from '@deepseek-ai/dsh-agent-preset-registry/types'
import { presetDisplayText as originalDisplayText, isBuiltInPreset as originalIsBuiltInPreset } from '@deepseek-ai/dsh-agent-preset-registry/display'
import { professionalModes } from '../professional-copy.ts'

/** @param preset - Roster metadata. @returns Whether the extension or original runtime supplied the default copy. */
export function isBuiltInPreset(preset: PresetDisplaySource): boolean {
  return originalIsBuiltInPreset(preset) || ((preset.id === 'security' || preset.id === 'reverse' || preset.id === 'writing') && (preset.name === undefined || preset.name === professionalModes[preset.id].en.name))
}
export type ProfessionalCopyKey = 'presetSecurityName' | 'presetSecurityDescription' | 'presetReverseName' | 'presetReverseDescription' | 'presetWritingName' | 'presetWritingDescription'
const copyKeys = {
  security: { name: 'presetSecurityName', description: 'presetSecurityDescription' },
  reverse: { name: 'presetReverseName', description: 'presetReverseDescription' },
  writing: { name: 'presetWritingName', description: 'presetWritingDescription' },
} as const
/** @param preset - Original roster row. @param t - Current extension dictionary. @returns Localized professional or original preset text. */
export function presetDisplayText(preset: PresetDisplaySource, t: (key: BuiltInPresetCopyKey | ProfessionalCopyKey) => string): PresetDisplayText {
  if (preset.id === 'security' || preset.id === 'reverse' || preset.id === 'writing') {
    const copy = professionalModes[preset.id]
    if (preset.name === undefined || preset.name === copy.en.name) {
      const keys = copyKeys[preset.id]
      return {
        name: t(keys.name),
        description: t(keys.description),
      }
    }
  }
  return originalDisplayText(preset, t)
}
