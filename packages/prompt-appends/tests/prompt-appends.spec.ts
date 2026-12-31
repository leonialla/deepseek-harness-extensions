import type { Config as AppendsConfig } from '../src/index.ts'
import { Context } from '@deepseek-ai/cordis'
import { MemorySessionDataService } from '@deepseek-ai/dsh-agent-loop-testkit'
import { createMessage } from '@deepseek-ai/dsh-llm'
import { SessionId } from '@deepseek-ai/dsh-session'
import SessionProjectionRegistry from '@deepseek-ai/dsh-session-projection'
import SessionStore from '@deepseek-ai/dsh-session-store'
import SystemPrompt from '@deepseek-ai/dsh-system-prompt'
import { describe, expect, it } from 'vitest'
import { publishMemorySession } from '../../../tooling/test-support/memory-session.ts'
import { apply, Config, inject, MAX_APPENDS, name, SECTION_PREFIX } from '../src/index.ts'
import { PRESET_IDS } from '../src/presets.ts'
import { DESTRUCTIVE_OPERATIONS_EN } from '../src/text/destructive-operations.en.ts'

/** Mount the plugin over a real prompt registry and return the assembled sections. */
async function assemble(config: AppendsConfig, prepare?: (ctx: Context) => void) {
  const ctx = new Context()
  try {
    if (!ctx.get('sessionData'))
      await ctx.plugin(MemorySessionDataService)
    await ctx.plugin(SessionProjectionRegistry)
    await ctx.plugin(SystemPrompt)
    prepare?.(ctx)
    // Registering through Cordis is what resolves the `systemPrompt` injection;
    // calling `apply` on a bare context leaves the service unbound.
    await ctx.plugin({ name, inject, apply, Config }, config)
    const registry = ctx.get('systemPrompt')
    if (registry === undefined)
      throw new Error('systemPrompt service is not mounted')
    const assembly = await registry.assemble()
    return assembly.sections.map(section => ({ name: section.name, text: section.text }))
  }
  finally {
    await ctx.fiber.dispose()
  }
}

const PRESET_SECTION = `${SECTION_PREFIX}safety/destructive-operations`

describe('prompt appends', () => {
  it.each([
    {
      before: {
        appends: [
          { id: 'deployment/removed', text: 'Removed operator instruction.' },
        ],
      },
      after: {},
    },
    {
      before: {
        presets: ['safety/destructive-operations'],
      },
      after: { presets: [] },
    },
    {
      before: {
        presets: ['safety/destructive-operations'],
      },
      after: { language: 'none' as const },
    },
  ])('withdraws removed own sources after restart without touching other plugins: $after', async ({ before, after }) => {
    const first = new Context()
    const restored = new Context()
    try {
      for (const ctx of [first, restored]) {
        await ctx.plugin(SessionStore)
        await ctx.plugin(MemorySessionDataService)
        await ctx.plugin(SessionProjectionRegistry)
        await ctx.plugin(SystemPrompt)
      }
      await first.plugin({ name, inject, apply, Config }, before)
      const session = publishMemorySession(first, SessionId('append-restart'))
      session.append('system/message', {
        turn: 1,
        step: 1,
        message: createMessage({
          role: 'system',
          source: {
            kind: 'system-prompt',
            sections: [
              {
                name: 'third-party:instructions',
                order: 123,
                state: 'active',
                contentIndex: 0,
              },
            ],
          },
          content: [
            { type: 'text', text: 'Third-party instruction.' },
          ],
        }),
      }, { surfaceOp: 'append' })
      for (const update of (await first.systemPrompt.assemble({ session })).systemUpdates(false))
        session.append('system/message', { turn: 1, step: 1, message: update.message }, update.intent)
      const replay = publishMemorySession(restored, session.id, {
        meta: session.header,
        seed: session.snapshotEvents(),
      })
      await restored.plugin({ name, inject, apply, Config }, after)
      const updates = (await restored.systemPrompt.assemble({ session: replay })).systemUpdates(false)
      const text = updates.flatMap(update => update.message.content).flatMap(block => block.type === 'text'
        ? [block.text]
        : []).join('\n')
      expect(text).toContain('The earlier instructions from prompt-append:')
      expect(text).not.toContain('third-party')
      for (const update of updates)
        replay.append('system/message', { turn: 1, step: 1, message: update.message }, update.intent)
      expect((await restored.systemPrompt.assemble({ session: replay })).systemUpdates(false)).toEqual([])
      // Reintroducing the same ID restores its current instruction normally.
      await restored.plugin({ name, inject, apply, Config }, before)
      const resumed = await restored.systemPrompt.assemble({ session: replay })
      expect(resumed.sections.some(section => section.name.startsWith(SECTION_PREFIX) && section.text !== '')).toBe(true)
      expect(resumed.systemUpdates(false).length).toBeGreaterThan(0)
    }
    finally {
      await first.fiber.dispose()
      await restored.fiber.dispose()
    }
  })

  it('mounts nothing without configuration', async () => {
    const sections = await assemble({})
    expect(sections.some(section => section.name.startsWith(SECTION_PREFIX))).toBe(false)
  })

  it('mounts the destructive-operation preset when configured', async () => {
    const sections = await assemble({
      presets: ['safety/destructive-operations'],
    })
    const append = sections.find(section => section.name === PRESET_SECTION)
    expect(append?.text).toBe(DESTRUCTIVE_OPERATIONS_EN)
  })

  it('removes its sections when the plugin fiber is disposed', async () => {
    const ctx = new Context()
    try {
      if (!ctx.get('sessionData'))
        await ctx.plugin(MemorySessionDataService)
      await ctx.plugin(SessionProjectionRegistry)
      await ctx.plugin(SystemPrompt)
      const fiber = await ctx.plugin({ name, inject, apply, Config }, {
        presets: ['safety/destructive-operations'],
      })
      const registry = ctx.get('systemPrompt')
      if (registry === undefined)
        throw new Error('systemPrompt service is not mounted')
      expect((await registry.assemble()).sections.some(section => section.name === PRESET_SECTION)).toBe(true)
      await fiber.dispose()
      expect((await registry.assemble()).sections.some(section => section.name === PRESET_SECTION)).toBe(false)
    }
    finally {
      await ctx.fiber.dispose()
    }
  })

  it.each(['en', 'zh'] as const)('mounts English built-ins with the %s configuration', async (language) => {
    const sections = await assemble({
      language,
      presets: ['safety/destructive-operations'],
    })
    expect(sections.find(section => section.name === PRESET_SECTION)?.text).toBe(DESTRUCTIVE_OPERATIONS_EN)
  })

  it('replaces a logged Chinese preset once when restoring a legacy zh configuration', async () => {
    const ctx = new Context()
    try {
      await ctx.plugin(SessionStore)
      await ctx.plugin(MemorySessionDataService)
      await ctx.plugin(SessionProjectionRegistry)
      await ctx.plugin(SystemPrompt)
      const session = publishMemorySession(ctx, SessionId('append-language-upgrade'))
      const order = ctx.systemPrompt.getSectionOrder('DEPLOYMENT_PERSONA_SUFFIX') + 100
      session.append('system/message', {
        turn: 1,
        step: 1,
        message: createMessage({
          role: 'system',
          source: {
            kind: 'system-prompt',
            sections: [
              {
                name: PRESET_SECTION,
                order,
                state: 'active',
                contentIndex: 0,
              },
            ],
          },
          content: [
            { type: 'text', text: '旧版工作区保护规则。' },
          ],
        }),
      }, { surfaceOp: 'append' })
      await ctx.plugin({ name, inject, apply, Config }, {
        language: 'zh',
        presets: ['safety/destructive-operations'],
      })
      const assembly = await ctx.systemPrompt.assemble({ session })
      const updates = assembly.systemUpdates(false)
      expect(assembly.sections.find(section => section.name === PRESET_SECTION)?.text).toBe(DESTRUCTIVE_OPERATIONS_EN)
      expect(updates.flatMap(update => update.message.content).some(block => block.type === 'text' && block.text.includes(DESTRUCTIVE_OPERATIONS_EN))).toBe(true)
      for (const update of updates)
        session.append('system/message', { turn: 1, step: 1, message: update.message }, update.intent)
      expect((await ctx.systemPrompt.assemble({ session })).systemUpdates(false)).toEqual([])
    }
    finally {
      await ctx.fiber.dispose()
    }
  })

  it('mounts no preset when the language is none but keeps configured appends', async () => {
    const sections = await assemble({
      language: 'none',
      presets: ['safety/destructive-operations'],
      appends: [
        { id: 'deployment/notes', text: 'keep this' },
      ],
    })
    expect(sections.some(section => section.name === PRESET_SECTION)).toBe(false)
    expect(sections.find(section => section.name === `${SECTION_PREFIX}deployment/notes`)?.text).toBe('keep this')
  })

  it('keeps configuration order and lands after the deployment persona suffix', async () => {
    const sections = await assemble({
      presets: ['safety/destructive-operations'],
      appends: [
        { id: 'deployment/last-word', text: 'last word' },
      ],
    })
    const names = sections.map(section => section.name)
    expect(names.indexOf(PRESET_SECTION)).toBeGreaterThan(names.indexOf('deployment:persona-suffix'))
    expect(names.indexOf(`${SECTION_PREFIX}deployment/last-word`)).toBeGreaterThan(names.indexOf(PRESET_SECTION))
  })

  it('mounts operator text literally, including template braces', async () => {
    const sections = await assemble({
      appends: [
        { id: 'deployment/braces', text: '保留 {{this}} 原文' },
      ],
    })
    expect(sections.find(section => section.name === `${SECTION_PREFIX}deployment/braces`)?.text).toBe('保留 {{this}} 原文')
  })

  it('does not generate repeated append text and keeps its source available for revocation', async () => {
    const sections = await assemble({
      appends: [
        { id: 'deployment/first', text: 'Use the current brief.' },
        { id: 'deployment/repeated', text: '  Use the current brief.  ' },
      ],
    })
    expect(sections.find(section => section.name === `${SECTION_PREFIX}deployment/first`)?.text).toBe('Use the current brief.')
    expect(sections.find(section => section.name === `${SECTION_PREFIX}deployment/repeated`)?.text).toBe('')
  })

  it('honours an explicit order', async () => {
    const sections = await assemble({
      appends: [
        { id: 'deployment/second', text: 'second', order: 200 },
        { id: 'deployment/first', text: 'first', order: 150 },
      ],
    })
    const names = sections.map(section => section.name)
    expect(names.indexOf(`${SECTION_PREFIX}deployment/first`)).toBeLessThan(names.indexOf(`${SECTION_PREFIX}deployment/second`))
  })

  it('rejects a preset this build does not ship', async () => {
    await expect(assemble({
      presets: ['safety/unknown'],
    })).rejects.toThrow(/unknown prompt-append preset/u)
  })

  it('rejects a duplicated id', async () => {
    await expect(assemble({
      appends: [
        { id: 'deployment/notes', text: 'a' },
        { id: 'deployment/notes', text: 'b' },
      ],
    })).rejects.toThrow(/duplicate prompt-append id/u)
  })

  it('rejects an id outside the section-name alphabet', async () => {
    await expect(assemble({
      appends: [
        { id: 'Deployment Notes', text: 'a' },
      ],
    })).rejects.toThrow(/must be lower-case segments/u)
  })

  it('rejects empty text', async () => {
    await expect(assemble({
      appends: [
        { id: 'deployment/notes', text: '   ' },
      ],
    })).rejects.toThrow(/has no text/u)
  })

  it('rejects more appends than the tail band holds', async () => {
    const appends = Array.from({ length: MAX_APPENDS + 1 }, (_, index) => ({ id: `deployment/n${index}`, text: `t${index}` }))
    await expect(assemble({ appends })).rejects.toThrow(/mounts at most/u)
  })

  it('rejects a duplicated explicit order', async () => {
    await expect(assemble({
      appends: [
        { id: 'deployment/a', text: 'a', order: 150 },
        { id: 'deployment/b', text: 'b', order: 150 },
      ],
    })).rejects.toThrow(/duplicate prompt-append order/u)
  })

  it.each([99, 1000, -1000])('rejects order %s outside the reserved append band', async (order) => {
    await expect(assemble({
      appends: [
        { id: 'deployment/outside', text: 'outside', order },
      ],
    })).rejects.toThrow(/between 100.*1000/u)
  })

  it('stays last when another plugin owns an earlier section', async () => {
    const sections = await assemble({
      presets: ['safety/destructive-operations'],
    }, (ctx) => {
      const registry = ctx.get('systemPrompt')
      // The armor occupies this position; an append must sort after it.
      registry?.section({
        name: 'uncensored:armor',
        order: registry.getSectionOrder('HARNESS_IDENTITY') - 1000,
        interpolate: false,
        text: 'armor',
      })
    })
    const names = sections.map(section => section.name)
    expect(names.indexOf('uncensored:armor')).toBe(0)
    expect(names.at(-1)).toBe(PRESET_SECTION)
  })

  it('ships exactly one preset this build can mount', () => {
    expect(PRESET_IDS).toEqual(['safety/destructive-operations'])
  })
})
