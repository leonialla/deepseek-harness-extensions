/** Reversible RTK output policy adapted to the current public tool and spill services. */
import type { Context } from '@deepseek-ai/cordis'
import type {} from '@deepseek-ai/dsh-agent'
import type { RtkConfig } from './types.ts'
import { defineTool } from '@deepseek-ai/dsh-tools'
import z from '@deepseek-ai/schemastery'
import { createHook } from './core.ts'

export const name = 'rtk-hooks'
export const inject = ['tools']
/** Validated per-deployment helper path, size, saving, concurrency and timeout limits. */
export const Config: z<Partial<RtkConfig>, RtkConfig> = z.object({
  minChars: z.natural().min(1).default(1200),
  minSavingChars: z.natural().min(1).default(160),
  minSavingRatio: z.number().min(0.001).max(0.999).default(0.1),
  maxInputBytes: z.natural().min(1).default(1048576),
  filterTimeoutMs: z.natural().min(1).default(1500),
  maxConcurrent: z.natural().min(1).max(64).default(2),
  rtkPath: z.string().default('rtk'),
})
/** @param ctx - Owning plugin scope. @param config - Validated deployment limits. @returns Completion of registration. */
export function apply(ctx: Context, config: RtkConfig): void {
  const optimizer = createHook(ctx, config)
  ctx.on('tools/post-execute', async (exec, result, next) => optimizer.hook(exec, result, next))
  ctx.on('agent/disposed', ({ agent }) => {
    optimizer.forget(agent.id)
  })
  ctx.effect(() => async () => optimizer.dispose())
  ctx.effect(() => ctx.tools.register(defineTool({
    name: 'rtk_control',
    description: 'Inspect RTK output-compression character counters, or bypass the next root Bash/grep/glob call in this Session. Use read on an original-output locator for the exact output. Commands, permissions, structured values and exit status are retained.',
    parameters: {
      action: {
        type: 'string',
        enum: ['status', 'bypass_next'],
        required: true,
      },
      tool: {
        type: 'string',
        enum: ['all', 'bash', 'grep', 'glob'],
      },
    },
    isConcurrencySafe: () => false,
    output: {
      schema: {
        type: 'object',
        additionalProperties: false,
        properties: {
          report: { type: 'string', required: true },
        },
      },
      render: (_args, value) => [
        { type: 'text', text: value.report },
      ],
    },
    async execute(args, exec) {
      if (args.action === 'bypass_next') {
        if (exec.agent === undefined)
          throw new Error('A Session is required')
        optimizer.bypassNext(exec.agent.id, args.tool ?? 'all')
        return { report: `Compression bypass armed for next ${args.tool ?? 'bash/grep/glob'} root call in this Session.` }
      }
      return {
        report: JSON.stringify({
          plugin: '@local/dsh-rtk-hooks',
          version: '0.2.0',
          scope: 'process-local character counts',
          rtkPath: config.rtkPath,
          stats: optimizer.stats,
        }),
      }
    },
  })))
}
