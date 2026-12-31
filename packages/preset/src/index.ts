/** Extend the configured preset through its public provider without replacing its configuration. @module */
import type { Context } from '@deepseek-ai/cordis'
import type { PresetDefinition } from '@deepseek-ai/dsh-agent-preset-registry'
import AgentPreset from '@deepseek-ai/dsh-agent-preset'

const replacements: Readonly<Record<string, string>> = {
  '@deepseek-ai/dsh-tool-subagent': '@dsh-extensions/tool-subagent',
  '@deepseek-ai/dsh-tool-agent-team': '@dsh-extensions/tool-subagent/team',
  '@deepseek-ai/dsh-tool-subagent-control': '@dsh-extensions/tool-subagent/control',
  '@deepseek-ai/dsh-tool-bash': '@dsh-extensions/tool-bash',
  '@deepseek-ai/dsh-tool-pwsh': '@dsh-extensions/tool-pwsh',
  '@deepseek-ai/dsh-tool-web': '@dsh-extensions/tool-web',
  '@deepseek-ai/dsh-terminal-bash': '@dsh-extensions/terminal-bash',
}
/** @param definition - User's current original preset. @returns Detached plugin rows with extension consumers. */
export function extendPreset(definition: PresetDefinition): PresetDefinition {
  function rows(plugins: PresetDefinition['plugins']): PresetDefinition['plugins'] {
    return plugins.map((row) => {
      if (row.group === true && Array.isArray(row.config)) {
        return {
          ...row,
          config: rows(row.config),
        }
      }
      return { ...row, name: replacements[row.name] ?? row.name }
    })
  }
  const plugins = [
    ...rows(definition.plugins),
  ]
  const hasMemory = (entries: PresetDefinition['plugins']): boolean => entries.some(row =>
    row.name === '@dsh-extensions/memory/agent'
    || (row.group === true && Array.isArray(row.config) && hasMemory(row.config)))
  if (!hasMemory(plugins)) {
    plugins.push({
      id: 'extension-memory-agent',
      name: '@dsh-extensions/memory/agent',
      config: { mode: definition.id },
    })
  }
  return { ...definition, plugins }
}
/** Registers an independent preset revision; existing Agents retain their original revision until released. */
export default class ExtensionPreset extends AgentPreset {
  /** @param ctx - Preset owner. @param config - Loader-validated original declaration. */
  constructor(ctx: Context, config: PresetDefinition) {
    super(ctx, extendPreset(config))
  }
}
