import type {} from '@deepseek-ai/dsh-client-ui-user-questions/src/client/index.ts'
import type { AskUserQuestionItem } from '@deepseek-ai/dsh-user-questions/types'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { makeTranslate, sessionSnapshot, SlotTestRuntime } from '@deepseek-ai/dsh-client-test-runtime'
import { PendingQuestion } from '@deepseek-ai/dsh-client-ui-user-questions/src/client/contract/slots.ts'
import { createQuestionDraftStore } from '@deepseek-ai/dsh-client-ui-user-questions/src/client/draft-store.ts'
import { en } from '@deepseek-ai/dsh-client-ui-user-questions/src/client/locales.ts'
import { QuestionComposer } from '@deepseek-ai/dsh-client-ui-user-questions/src/client/QuestionComposer.tsx'
import { SessionId } from '@deepseek-ai/dsh-session'
import { act, fireEvent, waitFor } from '@testing-library/react'
import { expect, it, onTestFinished, vi } from 'vitest'

const t = makeTranslate(en)
const composerPanels = readFileSync(resolve(import.meta.dirname, '../src/styles/composer-panels.css'), 'utf8')

/** Render the shipped host component through its real slot/store/selector contract. */
async function mountQuestions(questions: AskUserQuestionItem[]) {
  const runtime = await SlotTestRuntime.create()
  onTestFinished(async () => runtime.dispose())
  const sessionId = SessionId('theme-question')
  await runtime.sessions.add({ id: sessionId })
  const session = runtime.sessions.retainFor(runtime.ctx, sessionId)
  const pending = new PendingQuestion(sessionId, questions)
  const answer = vi.fn(async () => true)
  pending.attachRpc({ answer })
  pending.setState('continued')
  onTestFinished(() => pending.close())
  const style = document.createElement('style')
  style.textContent = `:root { --dsw-alias-state-business-primary: #508cff; }\n${composerPanels}`
  document.head.appendChild(style)
  onTestFinished(() => style.remove())
  await runtime.root.declare({
    'conversation.composer': { kind: 'chain', scope: 'session' },
  }, ({ renderSlotChain, SessionProvider }) => (
    <SessionProvider session={session}>
      {renderSlotChain('conversation.composer', {
        sessionId,
        session: sessionSnapshot(sessionId),
        pendingInteraction: pending,
      })}
    </SessionProvider>
  ))
  runtime.slots.register({
    name: 'conversation.composer',
    select: () => pending,
    store: createQuestionDraftStore(),
    children: {
      'conversation.plan-review.actions': { kind: 'list', scope: 'session' },
    },
    inject: () => ({
      t,
      keyedHooks: {
        questionCard: () => pending,
      },
      appendToDraft: vi.fn(),
    }),
  }, QuestionComposer)
  await runtime.flush()
  const view = runtime.renderRoot()
  return {
    surface: { view, container: view.container },
    answer,
  }
}

const choices = [
  { label: 'Disk space', description: 'Review usage and reclaimable space.' },
  { label: 'Memory usage', description: 'Review memory pressure and active applications.' },
]

it('stacks native option copy, keeps single selection and preserves a custom answer across collapse', async () => {
  const { surface, answer } = await mountQuestions([
    {
      id: 'system',
      header: 'System',
      question: 'What should we inspect?',
      options: choices,
    },
  ])
  const first = surface.view.getByRole('radio', { name: 'Disk space' })
  const second = surface.view.getByRole('radio', { name: 'Memory usage' })
  const copy = first.querySelector('[data-option-line]')?.parentElement
  expect(copy).not.toBeNull()
  expect(getComputedStyle(copy!).flexDirection).toBe('column')
  expect(getComputedStyle(first.querySelector('[data-option-description]')!).fontSize).toBe('12px')
  fireEvent.click(first)
  expect(first.getAttribute('aria-checked')).toBe('true')
  fireEvent.click(second)
  expect(first.getAttribute('aria-checked')).toBe('false')
  expect(second.getAttribute('aria-checked')).toBe('true')
  fireEvent.change(surface.view.getByRole('textbox'), {
    target: { value: 'Inspect both carefully' },
  })
  expect(second.getAttribute('aria-checked')).toBe('false')
  fireEvent.click(surface.view.getByRole('button', { name: en['nav.minimize'] }))
  expect(surface.view.queryByRole('textbox')).toBeNull()
  fireEvent.click(surface.view.getByRole('button', { name: en['nav.maximize'] }))
  expect(surface.view.getByRole('textbox')).toHaveProperty('value', 'Inspect both carefully')
  fireEvent.click(surface.view.getByRole('button', {
    name: t('submit'),
  }))
  await waitFor(() => expect(answer).toHaveBeenCalledWith({
    answers: [
      { id: 'system', selected: [], custom: 'Inspect both carefully' },
    ],
  }))
})

it('preserves multi-select drafts across paging and submits the complete batch', async () => {
  const { surface, answer } = await mountQuestions([
    {
      id: 'checks',
      question: 'Choose checks',
      multiSelect: true,
      options: choices,
    },
    {
      id: 'priority',
      question: 'Which priority?',
      options: [
        { label: 'High' },
        { label: 'Normal' },
      ],
    },
  ])
  fireEvent.click(surface.view.getByRole('checkbox', { name: 'Disk space' }))
  fireEvent.click(surface.view.getByRole('checkbox', { name: 'Memory usage' }))
  fireEvent.click(surface.view.getByRole('button', { name: en['action.next'] }))
  fireEvent.click(surface.view.getByRole('radio', { name: 'High' }))
  fireEvent.click(surface.view.getByRole('button', { name: en['nav.prev'] }))
  expect(surface.view.getByRole('checkbox', { name: 'Disk space' }).getAttribute('aria-checked')).toBe('true')
  expect(surface.view.getByRole('checkbox', { name: 'Memory usage' }).getAttribute('aria-checked')).toBe('true')
  fireEvent.click(surface.view.getByRole('button', { name: en['action.next'] }))
  fireEvent.click(surface.view.getByRole('button', {
    name: t('submit'),
  }))
  await waitFor(() => expect(answer).toHaveBeenCalledWith({
    answers: [
      {
        id: 'checks',
        selected: ['Disk space', 'Memory usage'],
      },
      {
        id: 'priority',
        selected: ['High'],
      },
    ],
  }))
})

it('styles optionless questions without changing the host text-field sizing mirror', async () => {
  const { surface } = await mountQuestions([
    { id: 'notes', question: 'Add context' },
  ])
  const field = surface.view.getByRole('textbox')
  const mirror = field.parentElement?.querySelector('[aria-hidden]')
  expect(mirror).not.toBeNull()
  expect(getComputedStyle(field).fontSize).toBe('13px')
  expect(getComputedStyle(field).lineHeight).toBe('20px')
  expect(getComputedStyle(mirror!).lineHeight).toBe('20px')
  expect(getComputedStyle(mirror!).maxHeight).toBe('120px')
})

it.each([false, true])('keeps one outer focus border for an answer field (options: %s)', async (withOptions) => {
  const { surface } = await mountQuestions([
    {
      id: 'focus',
      question: 'Add context',
      ...(withOptions
        ? { options: choices }
        : {}),
    },
  ])
  const field = surface.view.getByRole('textbox')
  await act(async () => field.focus())
  const frame = field.closest('[role] > div:has(textarea)')
  expect(document.activeElement).toBe(field)
  expect(frame?.matches(':focus-within')).toBe(true)
  expect(getComputedStyle(field).outlineStyle).toBe('none')
  expect(getComputedStyle(field).boxShadow).toBe('none')
  expect(getComputedStyle(field.parentElement!).outlineStyle).toBe('none')
  expect(getComputedStyle(frame!).borderColor).toBe('rgb(80, 140, 255)')
})
