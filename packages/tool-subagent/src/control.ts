import type { Context } from '@deepseek-ai/cordis'
/**
 * Shared messaging, inbox waiting, interruption, and child discovery tools.
 * They perform no lifecycle routing of their own —
 * residency, cold resume, and interrupt authorization belong to the subagent
 * service — and they live apart from the provider-bound
 * `@deepseek-ai/dsh-tool-subagent` instances so multiple delegation tools share
 * one control API.
 * Adapted from DeepSeek Harness's MIT-licensed tool-subagent-control.
 * @module @dsh-extensions/tool-subagent/control
 */

import type {} from '@deepseek-ai/dsh-agent-team'
import type { ContentBlock } from '@deepseek-ai/dsh-llm'
import type {} from '@deepseek-ai/dsh-system-prompt'
import { ROOT_AGENT_NAME } from '@deepseek-ai/dsh-subagent'
import { Config } from '@deepseek-ai/dsh-tool-subagent-control'
import { defineTool, ToolContextUnavailableError } from '@deepseek-ai/dsh-tools'
import { registerListAgents } from './collaboration/list-agents.ts'
import { registerWaitAgent } from './collaboration/wait-agent.ts'
import { offeredTool } from './tool-availability.ts'

export { Config }

export const name = 'extension-subagent-control'
export const inject = [
  'tools',
  'subagents',
  'agents',
  'systemPrompt',
]

/**
 * Register the shared subagent control and discovery tools.
 * @param ctx - context carrying tools, subagents, live Agents, and prompt assembly.
 * @param config - optional tool registration settings.
 */
export function apply(ctx: Context, config: Config = {}): void {
  const interrupt = config.interrupt !== false
  const listAgents = registerListAgents(ctx)
  registerWaitAgent(ctx)
  const sendMessage = defineTool({
    name: 'send_message',
    host: 'independent',
    description:
      'Send a message to an agent. A working agent receives it at its next step; an idle agent starts a new turn with it. '
      + 'Returns delivery confirmation.',
    parameters: {
      agent: {
        type: 'string',
        required: true,
        description: 'The name of another agent in your subagent tree, as shown by list_agents.',
      },
      message: {
        type: 'string',
        required: true,
        description: 'The message to deliver to the agent.',
      },
    },
    output: {
      schema: {
        type: 'object',
        additionalProperties: false,
        properties: {
          messageId: { type: 'string', required: true },
        },
      },
      render: (args, _value) => [
        {
          type: 'text',
          text: `message delivered to agent ${args.agent}`,
        },
      ],
    },
    async execute(args, exec) {
      const sender = exec.agent
      if (!sender) {
        throw new ToolContextUnavailableError('send_message requires a calling agent (exec.agent was undefined)')
      }
      const message: ContentBlock[] = [
        { type: 'text', text: args.message },
      ]
      const targetId = await ctx.subagents.resolveName(sender, args.agent, exec.signal)
      const messageId = await ctx.subagents.sendMessage(sender, targetId, message, { signal: exec.signal })
      return { messageId }
    },
  })
  ctx.tools.register(sendMessage)
  ctx.systemPrompt.context({
    name: 'subagent:identity',
    order: ctx.systemPrompt.getContextOrder('SUBAGENT_DELEGATION'),
    required: true,
    interpolate: false,
    text: ({ agent, scope }) => {
      if (agent === undefined)
        return ''
      const viewing = scope ?? agent
      const canMessage = offeredTool(ctx, 'send_message', viewing) === sendMessage
      const canDiscover = offeredTool(ctx, 'list_agents', viewing) === listAgents
      if (!canMessage && !canDiscover)
        return ''
      try {
        const names = ctx.subagents.namesOf(agent)
        // A root's collaboration identity is relevant only after Team mode is selected.
        // An actual delegated child still needs its creator and result-delivery context.
        const teamEnabled = ctx.get('agentTeams')?.isEnabled(agent) === true
        if (names.parent === undefined && !teamEnabled)
          return ''
        let identity = names.parent === undefined
          ? `You are the root agent. Your name is ${JSON.stringify(names.self)}.`
          : `You are a subagent delegated by agent ${JSON.stringify(names.parent)}.\n`
            + `Your name is ${JSON.stringify(names.self)}.\n`
            + `The root agent of your collaboration tree is ${JSON.stringify(ROOT_AGENT_NAME)}.`
        const guidance: string[] = []
        if (canMessage)
          guidance.push('Use the send_message capability through the active tool interface to message another agent by name.')
        // Team mode coordinates results through shared tasks, so only plain delegation asks for a report.
        if (names.parent !== undefined && !teamEnabled && canMessage) {
          guidance.push('When you finish, use send_message to send a self-contained result to the agent that delegated you. '
            + 'Message any agent as soon as a finding changes what it should do next; sending a message does not end your turn.')
        }
        if (canDiscover)
          guidance.push('Use the list_agents capability through the active tool interface to find collaborators and their names.')
        identity += `\n\n${guidance.join('\n')}`
        return identity
      }
      catch (error: unknown) {
        const rootUnavailable = typeof error === 'object' && error !== null
          && 'name' in error && error.name === 'SubagentError'
          && 'code' in error && error.code === 'UNAUTHORIZED'
        if (!rootUnavailable)
          throw error
        // No active collaboration can supply or use a tree identity.
        return ''
      }
    },
  })
  if (!interrupt)
    return
  ctx.tools.register(defineTool({
    name: 'interrupt_agent',
    host: 'independent',
    description:
      'Ask a subagent to stop its current work. This call returns without waiting for it to stop. '
      + 'You can continue a local subagent\'s conversation later with send_message. '
      + 'External executions stop permanently and cannot receive follow-ups. Subagents it started will keep running.',
    parameters: {
      agent: {
        type: 'string',
        required: true,
        description: 'The name of an agent created under you: your direct child or a deeper descendant.',
      },
    },
    output: {
      schema: {
        type: 'object',
        additionalProperties: false,
        properties: {
          accepted: { type: 'boolean', required: true },
        },
      },
      render: (args, _value) => [
        {
          type: 'text',
          text: `interrupt requested for agent ${args.agent}`,
        },
      ],
    },
    async execute(args, exec) {
      const caller = exec.agent
      if (!caller) {
        // Ancestor authority requires an exact live calling agent.
        throw new ToolContextUnavailableError('interrupt_agent requires a calling agent (exec.agent was undefined)')
      }
      const targetId = await ctx.subagents.resolveName(caller, args.agent, exec.signal)
      // The service authorizes the exact live caller against the target's
      // recorded lineage; the tool adds no authority of its own.
      ctx.subagents.interrupt(targetId, { kind: 'ancestor', agent: caller })
      return { accepted: true }
    },
  }))
}
