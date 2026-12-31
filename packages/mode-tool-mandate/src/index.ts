/**
 * Mode-owned guidance for relevant tools and reference evidence.
 * Applicability is decided at the source, before any text reaches the model.
 *
 * Every mandate is an ordinary system-prompt section that mounts nothing unless
 * its switch is on and the assembly belongs to the mode that owns the surface,
 * so a deployment with every switch off keeps exactly the prompt it already
 * had. The switches are volatile configuration fields: the mode settings pages
 * edit them live, and each assembly reads the current value without remounting
 * the plugin.
 *
 * The entry exports only what the Cordis Loader reads; the mandate texts, their
 * section names, and the preset gate live in `./mandates.ts`.
 *
 * @module @dsh-extensions/mode-tool-mandate
 */

import type { Context, Volatile } from '@deepseek-ai/cordis'
import type {} from '@deepseek-ai/dsh-agent-preset-registry'
import type {} from '@deepseek-ai/dsh-plan-mode'
import type { Session } from '@deepseek-ai/dsh-session'
import type {} from '@deepseek-ai/dsh-settings'
import type { AssembleContext } from '@deepseek-ai/dsh-system-prompt'
import type {} from '@deepseek-ai/dsh-tools'
import { isVolatile } from '@deepseek-ai/cosmokit'
import z from '@deepseek-ai/schemastery'
import { MANDATE_FIELDS, MANDATE_ORDER_OFFSET, MANDATE_ORDER_STEP, MANDATES, mandateText } from './mandates.ts'

export type { Mandate, MandateAssemblyContext, MandateField } from './mandates.ts'

/** Stable Cordis plugin name; the profile row's id is also its settings namespace. */
export const name = 'mode-tool-mandate'

/** The prompt registry this plugin contributes to. */
export const inject = ['systemPrompt']

/** Read one live boolean switch, whether the field is volatile or plain. */
function readLive(value: Volatile<boolean> | boolean | undefined): boolean {
  if (isVolatile(value))
    return value.get()
  return value === true
}

/** Validated runtime configuration delivered to {@link apply}, accepting plain or volatile fields. */
export interface ApplyConfig {
  /** Require relevant REA evidence for sample-specific reverse analysis; defaults to false. */
  reaTools?: Volatile<boolean> | boolean | undefined
  /** Consult Seep for relevant unanswered reverse questions; defaults to false. */
  seepKnowledge?: Volatile<boolean> | boolean | undefined
  /** Consult PayloadsAllTheThings for relevant unanswered security questions; defaults to false. */
  payloadsKnowledge?: Volatile<boolean> | boolean | undefined
}

/** Which mandates this deployment mounts; every switch defaults to off. */
export interface Config {
  /** Require relevant REA evidence for sample-specific reverse analysis; defaults to false. */
  reaTools?: boolean
  /** Consult Seep for relevant unanswered reverse questions; defaults to false. */
  seepKnowledge?: boolean
  /** Consult PayloadsAllTheThings for relevant unanswered security questions; defaults to false. */
  payloadsKnowledge?: boolean
}

/** Schema validating the live volatile mandate switches; all three default to off. */
// eslint-disable-next-line ts/no-redeclare -- Cordis requires a public Config schema alongside its TypeScript interface.
export const Config = z.object({
  reaTools: z.boolean().default(false).volatile(),
  seepKnowledge: z.boolean().default(false).volatile(),
  payloadsKnowledge: z.boolean().default(false).volatile(),
})

/**
 * Mount the three mandate sections over the prompt registry.
 * @param ctx - plugin context with the `systemPrompt` registry.
 * @param config - validated plugin configuration.
 */
export function apply(ctx: Context, config: ApplyConfig): void {
  // Fold restored state only once; subsequent plan changes arrive through the log.
  const planning = new WeakMap<Session, boolean>()
  ctx.on('session/event', (session, event) => {
    if (event.type === 'plan/mode')
      planning.set(session, event.data.active)
  })
  const inPlan = (session: Session): boolean => {
    if (!planning.has(session))
      planning.set(session, session.snapshotEvents().findLast(event => event.type === 'plan/mode')?.data.active ?? false)
    return planning.get(session) === true
  }
  ctx.inject(['settings'], (child) => {
    child.effect(() => child.settings.configure({ auto: false }, ctx.fiber))
  })
  const base = ctx.systemPrompt.getSectionOrder('DEPLOYMENT_PERSONA_SUFFIX') + MANDATE_ORDER_OFFSET
  MANDATE_FIELDS.forEach((id, index) => {
    const mandate = MANDATES[id]
    ctx.systemPrompt.section({
      name: mandate.section,
      order: base + index * MANDATE_ORDER_STEP,
      interpolate: false,
      text: (context: AssembleContext): string => {
        const text = mandateText(id, context, readLive(config[id]))
        if (!text)
          return ''
        const session = context.agent?.session ?? context.session
        const controller = context.agent === undefined
          ? undefined
          : ctx.get('agentPresets')?.serviceFor(context.agent, 'planMode') ?? context.agent.ctx.get('planMode')
        const selection = context.agent === undefined
          ? undefined
          : controller?.get(context.agent)
        const planActive = selection === undefined
          ? session !== undefined && inPlan(session)
          : selection.pending ?? selection.active
        if (session !== undefined && (planActive
          || (session.header.parentSession !== undefined && session.id.startsWith('session-btw-')))) {
          return ''
        }
        const tools = ctx.get('tools')
        if (tools === undefined)
          return ''
        const viewing = context.scope ?? context.agent
        const program = tools.get('run_code', viewing) !== undefined
        return mandate.tools.every(tool => (tools.get(tool, viewing) ?? (program
          ? tools.getRegistration(tool, viewing)
          : undefined)) !== undefined)
          ? text
          : ''
      },
    })
  })
}
