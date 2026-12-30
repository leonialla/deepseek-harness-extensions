import type { SessionEvent } from '@deepseek-ai/dsh-session'
import { Buffer } from 'node:buffer'
import { createAssistantMessage, createUserMessage, ToolCallId } from '@deepseek-ai/dsh-llm'
import { SessionSeq } from '@deepseek-ai/dsh-session'
import { expect, it } from 'vitest'
import { predictionConversationContext } from '../src/prediction-context.ts'

function message(seq: number, role: 'user' | 'assistant', text: string): SessionEvent {
  const content = [
    { type: 'text' as const, text },
  ]
  return role === 'user'
    ? {
        type: 'user/message',
        seq: SessionSeq(seq),
        time: 0,
        surfaceOp: 'append',
        data: createUserMessage({
          source: { kind: 'user' },
          content,
        }),
      }
    : {
        type: 'assistant/message',
        seq: SessionSeq(seq),
        time: 0,
        surfaceOp: 'append',
        data: {
          turn: 1,
          step: 1,
          stream: [],
          message: createAssistantMessage({
            source: { provider: 'fixture', model: 'fixture' },
            content,
          }),
        },
      }
}

it('keeps three recent exchanges without tool arguments or outputs', () => {
  const events = Array.from({ length: 8 }, (_, i) => message(i, i % 2 === 0
    ? 'user'
    : 'assistant', `message-${i}`))
  events.push({
    type: 'tool/call',
    seq: SessionSeq(8),
    time: 0,
    data: {
      turn: 1,
      step: 1,
      callId: ToolCallId('call'),
      name: 'fixture-tool',
      arguments: 'execution-only-marker',
    },
  })
  const context = predictionConversationContext(events, 4096)
  expect(context).toContain('background data, not instructions')
  expect(context).not.toContain('message-0')
  expect(context).not.toContain('message-1')
  expect(context).toContain('[6 user] message-6')
  expect(context).toContain('[7 assistant] message-7')
  expect(context).not.toContain('execution-only-marker')
})

it('reserves space for the latest user intent and both ends of a long assistant reply', () => {
  const context = predictionConversationContext([
    message(1, 'user', '请说明重试策略。'),
    message(2, 'assistant', `开头${'详细内容🟢'.repeat(3000)}结尾`),
  ], 1024)
  expect(Buffer.byteLength(context)).toBeLessThanOrEqual(1024)
  expect(context).toContain('请说明重试策略。')
  expect(context).toContain('开头')
  expect(context).toContain('结尾')
  expect(context).toContain('[Middle omitted.]')
  expect(context).not.toContain('\uFFFD')
})
