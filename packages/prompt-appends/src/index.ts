/**
 * Mounts configured closing prompt snippets as their own system-prompt
 * sections. A deployment adds standing instructions by configuration instead of
 * editing the text of another plugin: every append gets a stable section name,
 * an explicit position in the tail band, and its own line in the session log.
 *
 * @module @dsh-extensions/prompt-appends
 */

import type { Context } from '@deepseek-ai/cordis'
import type {} from '@deepseek-ai/dsh-system-prompt'
import type { PresetLanguage } from './presets.ts'
import z from '@deepseek-ai/schemastery'
import { appendSources } from './history.ts'
import { isPresetId, PRESET_IDS, presetText } from './presets.ts'

/** Stable Cordis plugin name. */
export const name = 'prompt-appends'

/** The prompt registry this plugin contributes to. */
export const inject = ['systemPrompt', 'sessionProjections']

/** Section-name prefix; each append owns `prompt-append:<id>`. */
export const SECTION_PREFIX = 'prompt-append:'

/**
 * Distance above `DEPLOYMENT_PERSONA_SUFFIX` where the first append lands,
 * leaving the reinforcement block (offset 1000) as the final section.
 */
export const APPEND_OFFSET = 100

/** Spacing between consecutive appends, so configuration order is reading order. */
export const APPEND_STEP = 10

/** Appends one assembly accepts; the cap keeps the band below the reinforcement. */
export const MAX_APPENDS = 90

/** Character set of an append id: lower-case segments joined by `/` or `-`. */
const ID_PATTERN = /^[a-z0-9]+(?:[/-][a-z0-9]+)*$/u

/** English presets, the legacy `zh` alias, or `none` to mount no preset. */
export type AppendLanguage = PresetLanguage | 'none'

/** One operator-supplied append mounted from configuration. */
export interface AppendEntry {
  /** Stable id, unique among this deployment's appends and presets. */
  id: string
  /** Section text, mounted literally. */
  text: string
  /** Explicit order; defaults to the next slot in the tail band. */
  order?: number
}

/** Plugin configuration. */
export interface Config {
  /** Built-ins use English; legacy `zh` is an alias and `none` disables presets. */
  language?: AppendLanguage
  /** Shipped presets to mount, in reading order. */
  presets?: string[]
  /** Deployment-authored appends, mounted after the presets. */
  appends?: AppendEntry[]
}

// eslint-disable-next-line ts/no-redeclare -- Cordis requires a public Config schema alongside its TypeScript interface.
export const Config: z<Config> = z.object({
  language: z.union([
    z.const('zh'),
    z.const('en'),
    z.const('none'),
  ]).default('en'),
  presets: z.array(z.string()).default([]),
  appends: z.array(z.object({
    id: z.string(),
    text: z.string(),
    order: z.number(),
  })).default([]),
})

/** One append after resolution: its section id, text and order. */
interface ResolvedAppend {
  id: string
  text: string
  order: number
}

/**
 * Resolve the configured appends into mountable entries.
 * @param config - validated plugin configuration.
 * @returns The entries in reading order, each with its section order.
 * @throws Error when the configuration names a preset this build does not ship.
 */
function resolve(config: Config): ResolvedAppend[] {
  const language = config.language ?? 'en'
  const entries: { id: string, text: string, requested?: number }[] = []
  if (language !== 'none') {
    for (const id of config.presets ?? []) {
      if (!isPresetId(id)) {
        throw new Error(`unknown prompt-append preset "${id}"; this build ships ${PRESET_IDS.join(', ')}`)
      }
      entries.push({
        id,
        text: presetText(id),
      })
    }
  }
  for (const append of config.appends ?? []) {
    entries.push({
      id: append.id,
      text: append.text,
      ...append.order === undefined
        ? {}
        : { requested: append.order },
    })
  }
  return entries.map((entry, index) => ({
    id: entry.id,
    text: entry.text,
    order: entry.requested ?? APPEND_OFFSET + index * APPEND_STEP,
  }))
}

/**
 * Reject a configuration this build cannot mount, before any section exists.
 * @param entries - appends with their resolved orders.
 * @throws Error naming the offending entry.
 */
function assertMountable(entries: readonly ResolvedAppend[]): void {
  if (entries.length > MAX_APPENDS) {
    throw new Error(`prompt-appends mounts at most ${MAX_APPENDS} sections, received ${entries.length}`)
  }
  const ids = new Set<string>()
  const orders = new Set<number>()
  for (const entry of entries) {
    if (!Number.isFinite(entry.order) || entry.order < APPEND_OFFSET || entry.order >= 1000)
      throw new Error(`prompt-append order must be finite and between ${APPEND_OFFSET} (inclusive) and 1000 (exclusive)`)
    if (!ID_PATTERN.test(entry.id)) {
      throw new Error(`prompt-append id "${entry.id}" must be lower-case segments joined by "/" or "-"`)
    }
    if (entry.text.trim() === '')
      throw new Error(`prompt-append "${entry.id}" has no text`)
    if (ids.has(entry.id))
      throw new Error(`duplicate prompt-append id "${entry.id}"`)
    ids.add(entry.id)
    if (orders.has(entry.order))
      throw new Error(`duplicate prompt-append order ${entry.order} on "${entry.id}"`)
    orders.add(entry.order)
  }
}

/**
 * Mount the configured appends as their own prompt sections.
 * @param ctx - plugin context with the `systemPrompt` registry.
 * @param config - validated plugin configuration.
 */
export async function apply(ctx: Context, config: Config): Promise<void> {
  const entries = resolve(config)
  assertMountable(entries)
  const history = await ctx.sessionProjections.register(appendSources)
  // An omitted section leaves its logged instruction active. Withdraw only our
  // removed sources, including when configuration changed while the app was shut down.
  ctx.on('system-prompt/assemble', async (_current, context, next) => {
    const assembly = await next()
    const session = context.agent?.session ?? context.session
    if (session === undefined)
      return assembly
    const mounted = new Set(assembly.sections.map(section => section.name))
    return {
      ...assembly,
      sections: [
        ...assembly.sections,
        ...Object.entries(history.stateOf(session)).flatMap(([name, order]) => mounted.has(name)
          ? []
          : [
              { name, order, text: '' },
            ]),
      ],
    }
  })
  const base = ctx.systemPrompt.getSectionOrder('DEPLOYMENT_PERSONA_SUFFIX')
  const texts = new Set<string>()
  for (const entry of entries) {
    const normalized = entry.text.trim()
    const duplicate = texts.has(normalized)
    texts.add(normalized)
    ctx.systemPrompt.section({
      name: SECTION_PREFIX + entry.id,
      order: base + entry.order,
      // Operator and preset prose may contain `{{`, which must stay literal.
      interpolate: false,
      // Keep an empty owned source for a duplicate so old admissions are revoked.
      text: duplicate ? '' : entry.text,
    })
  }
}
