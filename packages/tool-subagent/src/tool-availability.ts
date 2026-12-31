import type { Context } from '@deepseek-ai/cordis'
import type { AssembleContext } from '@deepseek-ai/dsh-system-prompt'
import type { ToolDefinition } from '@deepseek-ai/dsh-tools'

/** Resolve a native entry or a visible binding of the selected PTC program root. */
export function offeredTool(ctx: Context, name: string, scope?: AssembleContext['scope']): ToolDefinition | undefined {
  const direct = ctx.tools.get(name, scope)
  if (direct !== undefined)
    return direct
  return ctx.tools.get('run_code', scope) === undefined
    ? undefined
    : ctx.tools.getRegistration(name, scope)
}
