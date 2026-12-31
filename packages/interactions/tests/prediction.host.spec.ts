import type { GenerateOptions, StreamChunk } from '@deepseek-ai/dsh-llm'
import { readFile } from 'node:fs/promises'
import { Context } from '@deepseek-ai/cordis'
import { createUserMessage } from '@deepseek-ai/dsh-llm'
import { SessionId } from '@deepseek-ai/dsh-session'
import SessionStore from '@deepseek-ai/dsh-session-store'
import { afterEach, expect, it, vi } from 'vitest'
import { publishMemorySession } from '../../../tooling/test-support/memory-session.ts'
import { sideIdentity } from '../src/aside-context.ts'
import { interactionLocales, predictionLanguageInstruction, resolveInteractionLocale } from '../src/prediction-language.ts'
import { predictionContext, predictionInstruction, PredictionRequests, predictionSurface, requestPrediction } from '../src/prediction.ts'

const parent = SessionId('parent')
const side = sideIdentity(parent)
const contexts: Context[] = []
afterEach(async () => {
  for (const ctx of contexts.splice(0)) await ctx.fiber.dispose()
})

async function fixture() {
  const ctx = new Context()
  contexts.push(ctx)
  await ctx.plugin(SessionStore)
  const session = publishMemorySession(ctx, parent)
  session.append('turn/start', { turn: 1 })
  session.append('user/message', createUserMessage({
    source: { kind: 'user' },
    content: [
      { type: 'text', text: 'Main request' },
    ],
  }), { surfaceOp: 'append' })
  session.append('step/start', { turn: 1, step: 1 })
  return {
    session,
    surface: 'main' as const,
    draft: '',
    locale: 'en' as const,
    revision: 7,
    context: 'completed context',
    provider: 'fixture',
    model: 'fixture',
    signal: new AbortController().signal,
    maxTokens: 128,
    maxSuggestionBytes: 1024,
  }
}

it('uses a different instruction for the main composer, a side question, and a by-the-way question', () => {
  expect(predictionSurface(parent, undefined, '继续写')).toBe('main')
  expect(predictionSurface(side, parent, '这个结论')).toBe('side')
  expect(predictionSurface(parent, undefined, '/btw ')).toBe('btw')
  expect(predictionInstruction('btw')).toContain('How is it going?')
  expect(predictionInstruction('main')).not.toContain('How is it going?')
  expect(predictionSurface(parent, undefined, '/btwhatever')).toBe('main')
  expect(predictionContext('btw', [], 'running', 8192)).toBe('Interaction status: running')
  expect(predictionContext('side', [], 'idle', 8192)).not.toContain('Interaction status')
})

it('logs the exact request and the complete next message without submitting it', async () => {
  const input = await fixture()
  const requests: GenerateOptions[] = []
  const suggestion = await requestPrediction({
    ...input,
    async* stream(options) {
      requests.push(options)
      expect(input.session.snapshotEvents().at(-1)?.type).toBe('plugin:input/prediction')
      yield {
        type: 'text-delta',
        index: 0,
        text: JSON.stringify({ suggestion: 'Please continue.' }),
      }
      yield {
        type: 'usage',
        usage: { inputTokens: 5, outputTokens: 2 },
      }
      yield {
        type: 'finish',
        reason: { kind: 'stop' },
      }
    },
  })
  expect(suggestion).toBe('Please continue.')
  const records = input.session.snapshotEvents().filter(event => event.type === 'plugin:input/prediction').map(event => event.data)
  expect(records).toHaveLength(2)
  expect(records[0]?.request).toMatchObject({
    provider: 'fixture',
    model: 'fixture',
    maxTokens: 128,
    message: requests[0]?.messages[0],
  })
  expect(records[1]).toMatchObject({
    phase: 'result',
    outcome: 'completed',
    suggestion: 'Please continue.',
    requestId: records[0]?.requestId,
  })
  expect(input.session.snapshotEvents().filter(event => event.type === 'user/message')).toHaveLength(1)
  const normalized = input.session.snapshotEvents().filter(event => event.type === 'plugin:input/prediction').map(event => ({
    ...event,
    time: 0,
    data: {
      ...event.data,
      requestId: 'prediction-1',
      ...event.data.request === undefined
        ? {}
        : {
            request: {
              ...event.data.request,
              message: { ...event.data.request.message, id: 'prediction-message-1' },
            },
          },
    },
  }))
  const expected = JSON.parse(await readFile(new URL('./expected/input-prediction-projection.json', import.meta.url), 'utf8')) as { auditEvents: object[] }
  expect(normalized).toEqual(expected.auditEvents)
})

it.each(['为什么针对', 'Please', '/btw '])('never calls the model while the user is typing %s', async (draft) => {
  const input = await fixture()
  const stream = vi.fn(async function* (): AsyncGenerator<StreamChunk> {
    yield { type: 'text-delta', index: 0, text: '{"suggestion":"Ignored."}' }
  })
  await expect(requestPrediction({ ...input, draft, stream })).resolves.toBe('')
  expect(stream).not.toHaveBeenCalled()
  expect(input.session.snapshotEvents().filter(event => event.type === 'plugin:input/prediction')).toHaveLength(0)
})

it('keeps malformed output in the audit and silently suppresses it rather than splicing or truncating it', async () => {
  const input = await fixture()
  const response = JSON.stringify({ suggestion: '为什么针对不同的' })
  await expect(requestPrediction({
    ...input,
    async* stream() {
      yield { type: 'text-delta', index: 0, text: response }
      yield {
        type: 'finish',
        reason: { kind: 'stop' },
      }
    },
  })).resolves.toBe('')
  expect(input.session.snapshotEvents().at(-1)?.data).toMatchObject({
    response,
    outcome: 'suppressed',
    suppression: 'unfinished',
    suggestion: '',
    mode: 'next-message',
  })
})

it.each(['error', 'missing-finish', 'oversized'] as const)('logs and rejects %s prediction output without keeping partial suggestions', async (failure) => {
  const input = await fixture()
  const stream = async function* (): AsyncGenerator<StreamChunk> {
    yield {
      type: 'text-delta',
      index: 0,
      text: failure === 'oversized'
        ? 'x'.repeat(2048)
        : ' partial',
    }
    if (failure === 'error') {
      yield {
        type: 'finish',
        reason: {
          kind: 'error',
          failure: { code: 'OFFLINE', message: 'offline' },
        },
      }
    }
  }
  await expect(requestPrediction({ ...input, stream })).rejects.toThrow()
  expect(input.session.snapshotEvents().at(-1)?.data).toMatchObject({
    phase: 'result',
    outcome: 'failed',
    suggestion: '',
    failure: {
      code: failure === 'error'
        ? 'OFFLINE'
        : failure === 'oversized'
          ? 'PREDICTION_OUTPUT_LIMIT'
          : 'PREDICTION_INCOMPLETE',
      message: failure === 'error'
        ? 'offline'
        : failure === 'oversized'
          ? 'Input suggestion exceeded its size limit.'
          : 'Input suggestion ended without a completion record.',
    },
  })
})

it('cancels and drains a background request before its Session can be removed', async () => {
  const input = await fixture()
  const requests = new PredictionRequests()
  const entered = Promise.withResolvers<undefined>()
  let started = false
  const operation = requests.run(parent, input.signal, async signal => requestPrediction({
    ...input,
    signal,
    async* stream() {
      started = true
      entered.resolve(undefined)
      await new Promise<void>((_resolve, reject) => {
        signal.addEventListener('abort', () => {
          reject(new DOMException('Prediction cancelled', 'AbortError'))
        }, { once: true })
      })
      yield {
        type: 'finish',
        reason: { kind: 'stop' },
      }
    },
  }))
  const rejected = expect(operation).rejects.toThrow()
  try {
    await vi.waitFor(() => {
      expect(started).toBe(true)
    })
    await entered.promise
    await requests.stop(parent)
    await rejected
    expect(input.session.snapshotEvents().at(-1)?.data).toMatchObject({ phase: 'result', outcome: 'cancelled', suggestion: '' })
    await requests.close()
    await expect(requests.run(parent, input.signal, async () => '')).rejects.toThrow('stopping')
  }
  finally {
    await requests.close()
  }
})

it.each(interactionLocales)('persists the exact %s language guidance before generating a suggestion', async (locale) => {
  const input = await fixture()
  const instruction = predictionLanguageInstruction('…', locale)
  await requestPrediction({
    ...input,
    locale,
    draft: '',
    async* stream(options) {
      expect(options.messages[0]?.content.some(block => block.type === 'text' && block.text.includes(instruction))).toBe(true)
      const logged = input.session.snapshotEvents().filter(event => event.type === 'plugin:input/prediction')
      expect(logged[0]?.data.instruction).toContain(instruction)
      yield {
        type: 'text-delta',
        index: 0,
        text: JSON.stringify({ suggestion: null }),
      }
      yield {
        type: 'finish',
        reason: { kind: 'stop' },
      }
    },
  })
})
it('resolves regional application languages and recognizes Japanese and Russian drafts', () => {
  expect(resolveInteractionLocale('pt-BR')).toBe('pt')
  expect(resolveInteractionLocale('de-DE')).toBe('de')
  expect(resolveInteractionLocale('custom')).toBe('en')
  expect(predictionLanguageInstruction('これは', 'en')).toContain('Japanese')
  expect(predictionLanguageInstruction('Что', 'en')).toContain('Russian')
  expect(predictionLanguageInstruction('Comment', 'fr')).toContain('French')
})

it('selects a prediction effort independently of a model defaulting to high reasoning', async () => {
  const { predictionReasoningEffort } = await import('../src/prediction.ts')
  const { ReasoningEffortId } = await import('@deepseek-ai/dsh-llm')
  const reasoning = {
    defaultEffort: ReasoningEffortId('high'),
    efforts: ['off', 'low', 'high'].map(id => ({
      id: ReasoningEffortId(id),
      name: id,
    })),
  }
  expect(predictionReasoningEffort(reasoning, 'off')).toBe('off')
  expect(predictionReasoningEffort({
    ...reasoning,
    efforts: reasoning.efforts.slice(1),
  }, 'off')).toBe('low')
  expect(predictionReasoningEffort(undefined, 'off')).toBeUndefined()
})

it('preserves the provider failure rather than replacing it with a generic incomplete error', async () => {
  const input = await fixture()
  await expect(requestPrediction({
    ...input,
    async* stream() {
      yield {
        type: 'finish',
        reason: {
          kind: 'error',
          failure: { code: 'MODEL_OFFLINE', message: 'Provider is unavailable' },
        },
      }
    },
  })).rejects.toMatchObject({ code: 'MODEL_OFFLINE', message: 'Provider is unavailable' })
})

it('records token exhaustion as a failure with the original usage and an actionable diagnostic', async () => {
  const input = await fixture()
  await expect(requestPrediction({
    ...input,
    async* stream() {
      yield { type: 'reasoning-delta', index: 0, text: 'Hidden reasoning consumes the cap' }
      yield {
        type: 'usage',
        usage: { inputTokens: 92, outputTokens: 512 },
      }
      yield {
        type: 'finish',
        reason: { kind: 'max-tokens' },
      }
    },
  })).rejects.toMatchObject({ code: 'PREDICTION_INCOMPLETE' })
  expect(input.session.snapshotEvents().at(-1)?.data).toMatchObject({
    outcome: 'failed',
    suggestion: '',
    usage: { outputTokens: 512 },
    failure: {
      code: 'PREDICTION_INCOMPLETE',
      message: 'Input suggestion reached its output limit before completion.',
    },
  })
})

it('logs the empty-draft follow-up instruction, completed boundary and full question without submitting it', async () => {
  const input = await fixture()
  const before = input.session.snapshotEvents().filter(event => event.type === 'user/message').length
  const suggestion = await requestPrediction({
    ...input,
    draft: '',
    locale: 'zh',
    afterTurnSeq: 42,
    context: '[41 assistant] 修复已验证，尚未提交。',
    async* stream(options) {
      expect(options.messages[0]?.content.flatMap(block => block.type === 'text'
        ? [block.text]
        : []).join('\n')).toContain('Suggest one short follow-up question')
      yield {
        type: 'text-delta',
        index: 0,
        text: JSON.stringify({ suggestion: ' 可以列一下这次修改的文件吗？' }),
      }
      yield {
        type: 'finish',
        reason: { kind: 'stop' },
      }
    },
  })
  expect(suggestion).toBe('可以列一下这次修改的文件吗？')
  const records = input.session.snapshotEvents().filter(event => event.type === 'plugin:input/prediction')
  expect(records[0]?.data).toMatchObject({ afterTurnSeq: 42, draft: '', context: '[41 assistant] 修复已验证，尚未提交。' })
  expect(records[0]?.data.instruction).toContain('Write the suggestion in Simplified Chinese.')
  expect(records[1]?.data).toMatchObject({ afterTurnSeq: 42, outcome: 'completed', suggestion })
  expect(input.session.snapshotEvents().filter(event => event.type === 'user/message')).toHaveLength(before)
})
