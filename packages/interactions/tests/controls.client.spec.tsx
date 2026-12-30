import type { InputActions, InputState } from '@deepseek-ai/dsh-client-ui-conversation/client'
import type { ComponentProps } from 'react'
import type { InteractionRequest } from '../src/types.ts'
import { createSnapshotStore } from '@deepseek-ai/dsh-client-store'
import { bindSnapshotSelector, makeTranslate } from '@deepseek-ai/dsh-client-test-runtime'
import { SessionId } from '@deepseek-ai/dsh-session'
import { RemoteError } from '@deepseek-ai/dsh-typert-protocol'
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { InteractionActions, PredictionControls } from '../src/client/index.tsx'
import { de, en, es, fr, ja, pt, ru, zh } from '../src/client/locales.ts'

afterEach(() => {
  cleanup()
  vi.useRealTimers()
})
const sessionId = SessionId('main')
const t = makeTranslate(en)

it('opens a side conversation from one title-bar icon without adding composer buttons', async () => {
  const open = vi.fn(async () => {})
  const view = render(<InteractionActions sessionId={sessionId} t={t} open={open} notify={vi.fn()} />)
  expect(view.container.querySelectorAll('button')).toHaveLength(1)
  fireEvent.click(screen.getByRole('button', { name: en.side }))
  await waitFor(() => expect(open).toHaveBeenCalledWith({ kind: 'side', sessionId }))
  expect(screen.queryByRole('menu')).toBeNull()
})

it('uses the agreed Chinese question names while keeping the side request type', async () => {
  const open = vi.fn(async () => {})
  render(<InteractionActions sessionId={sessionId} t={makeTranslate(zh)} open={open} notify={vi.fn()} />)
  fireEvent.click(screen.getByRole('button', { name: '支线对话' }))
  await waitFor(() => expect(open).toHaveBeenCalledWith({ kind: 'side', sessionId }))
  expect(zh.btw).toBe('临时提问')
  expect(screen.queryByRole('button', { name: '旁问' })).toBeNull()
})

it('prevents duplicate opens while pending and reports failures through the input notification owner', async () => {
  const pending = Promise.withResolvers<void>()
  const notify = vi.fn()
  render(<InteractionActions sessionId={sessionId} t={t} open={async () => pending.promise} notify={notify} />)
  fireEvent.click(screen.getByRole('button', { name: en.side }))
  expect(screen.getByRole('button', { name: en.side }).hasAttribute('disabled')).toBe(true)
  await act(async () => {
    pending.reject(new Error('offline'))
  })
  expect(notify).toHaveBeenCalledWith(`${en.failed}: ${'The operation failed. Retry, or inspect the diagnostic details.'}`)
  expect(screen.getByRole('button', { name: en.side }).hasAttribute('disabled')).toBe(false)
})

it('does not nest a new side launcher inside a side conversation', () => {
  render(<InteractionActions sessionId={SessionId('session-side-fixture')} t={t} open={vi.fn(async () => {})} notify={vi.fn()} />)
  expect(screen.queryByRole('button')).toBeNull()
})

function prediction(draft = ''): ComponentProps<typeof PredictionControls> {
  const store = createSnapshotStore<InputState>({
    draft,
    draftRev: 1,
    phase: 'plain',
    attachmentIds: [],
    occurrences: [],
    queue: [],
  })
  const actions: InputActions = {
    captureInsertion: () => ({ start: draft.length, end: draft.length, draftRev: 1 }),
    insertText: vi.fn(() => true),
    insertQuote: () => true,
    setDraft: () => {},
    persistDraft: () => {},
    addAttachments: () => true,
    removeAttachment: () => {},
    pruneAttachments: () => {},
    submit: () => {},
  }
  return {
    sessionId,
    t,
    inputActions: actions,
    useInput: bindSnapshotSelector(store),
    delay: 1,
    locale: () => 'en',
    run: vi.fn(async (request: InteractionRequest) => ({ sessionId: request.sessionId, revision: 1, suggestion: ' continued' })),
  }
}

it('renders no prediction dock while idle', () => {
  const view = render(<PredictionControls {...prediction()} />)
  expect(view.container.innerHTML).toBe('')
})

it('renders a named suggestion dock and accepts the suffix through guarded public editor actions', async () => {
  const props = prediction('Please')
  render(<PredictionControls {...props} />)
  const accept = await screen.findByRole('button', { name: en.complete })
  expect(screen.getByRole('region', { name: en.prediction })).toBeTruthy()
  expect(accept.textContent).toBe(' continued')
  fireEvent.click(accept)
  // eslint-disable-next-line ts/unbound-method -- This editor action is a standalone vi.fn supplied by the fixture.
  expect(props.inputActions.insertText).toHaveBeenCalledWith(' continued', { start: 6, end: 6, draftRev: 1 })
  expect(screen.queryByRole('region')).toBeNull()
})

it('keeps a failed prediction visible in its own dock', async () => {
  render(
    <PredictionControls
      {...prediction('Please')}
      run={async () => {
        throw new Error('offline')
      }}
    />,
  )
  expect((await screen.findByRole('alert')).textContent).toContain('The operation failed. Retry, or inspect the diagnostic details.')
  const diagnostic = screen.getByText('offline')
  expect(diagnostic.hidden).toBe(true)
  fireEvent.click(screen.getByRole('button', { name: 'Diagnostic details' }))
  expect(diagnostic.hidden).toBe(false)
})

it.each([
  ['en', en],
  ['zh', zh],
  ['ja', ja],
  ['es', es],
  ['fr', fr],
  ['de', de],
  ['ru', ru],
  ['pt', pt],
] as const)('uses application language %s for the request and known failure guidance', async (locale, dictionary) => {
  const requests: InteractionRequest[] = []
  render(
    <PredictionControls
      {...prediction('…')}
      t={makeTranslate(dictionary)}
      locale={() => locale}
      run={async (request) => {
        requests.push(request)
        throw new RemoteError('extension-interactions/refused', 'Untranslated diagnostic changed', { reason: 'model-required' })
      }}
    />,
  )
  expect((await screen.findByRole('alert')).textContent).toContain(dictionary.errorModelRequired)
  expect(requests[0]).toMatchObject({ kind: 'predict', locale })
})

function editablePrediction() {
  const props = prediction('分析工程')
  const store = createSnapshotStore<InputState>({
    draft: '分析工程',
    draftRev: 1,
    phase: 'plain',
    attachmentIds: [],
    occurrences: [],
    queue: [],
  })
  return {
    props: {
      ...props,
      delay: 800,
      useInput: bindSnapshotSelector(store),
    },
    store,
  }
}

it('waits for the last keystroke before requesting and never mounts a loading-only dock', async () => {
  vi.useFakeTimers()
  const { props, store } = editablePrediction()
  let finish!: (result: { sessionId: typeof sessionId, revision: number, suggestion: string }) => void
  const run = vi.fn(async () => new Promise<{ sessionId: typeof sessionId, revision: number, suggestion: string }>((resolve) => {
    finish = resolve
  }))
  render(<PredictionControls {...props} run={run} />)
  await act(async () => vi.advanceTimersByTimeAsync(799))
  expect(run).not.toHaveBeenCalled()
  act(() => store.set({
    ...store.getSnapshot(),
    draft: '分析当前工程',
    draftRev: 2,
  }))
  await act(async () => vi.advanceTimersByTimeAsync(799))
  expect(run).not.toHaveBeenCalled()
  await act(async () => vi.advanceTimersByTimeAsync(1))
  expect(run).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ draft: '分析当前工程', revision: 2 }), expect.any(AbortSignal))
  expect(screen.queryByRole('region')).toBeNull()
  await act(async () => finish({ sessionId, revision: 2, suggestion: '的模块' }))
  expect(screen.getByRole('button', { name: en.complete }).textContent).toBe('的模块')
})

it('keeps the same dock while editing, clears stale content and ignores an aborted response', async () => {
  vi.useFakeTimers()
  const { props, store } = editablePrediction()
  const pending: { signal: AbortSignal, finish: (result: { sessionId: typeof sessionId, revision: number, suggestion: string }) => void }[] = []
  const run = vi.fn(async (_request: InteractionRequest, signal: AbortSignal) => new Promise<{ sessionId: typeof sessionId, revision: number, suggestion: string }>((finish) => {
    pending.push({ signal, finish })
  }))
  render(<PredictionControls {...props} run={run} />)
  await act(async () => vi.advanceTimersByTimeAsync(800))
  await act(async () => pending[0]!.finish({ sessionId, revision: 1, suggestion: '的结构' }))
  const dock = screen.getByRole('region', { name: en.prediction })
  act(() => store.set({
    ...store.getSnapshot(),
    draft: '分析新的工程',
    draftRev: 2,
  }))
  expect(screen.getByRole('region', { name: en.prediction })).toBe(dock)
  expect(screen.queryByRole('button', { name: en.complete })).toBeNull()
  expect(dock.textContent).not.toContain('的结构')
  expect(dock.getAttribute('aria-busy')).toBe('true')
  await act(async () => vi.advanceTimersByTimeAsync(800))
  act(() => store.set({
    ...store.getSnapshot(),
    draft: '分析最终工程',
    draftRev: 3,
  }))
  expect(pending[1]!.signal.aborted).toBe(true)
  await act(async () => pending[1]!.finish({ sessionId, revision: 2, suggestion: '过期结果' }))
  expect(dock.textContent).not.toContain('过期结果')
  await act(async () => vi.advanceTimersByTimeAsync(800))
  await act(async () => pending[2]!.finish({ sessionId, revision: 3, suggestion: '的新模块' }))
  expect(screen.getByRole('region', { name: en.prediction })).toBe(dock)
  expect(screen.getByRole('button', { name: en.complete }).textContent).toBe('的新模块')
  expect(dock.getAttribute('aria-busy')).toBe('false')
  act(() => store.set({
    ...store.getSnapshot(),
    draft: '',
    draftRev: 4,
  }))
  expect(screen.queryByRole('region')).toBeNull()
})

it('does not carry a suggestion into a different Session or an ineligible editor', async () => {
  vi.useFakeTimers()
  const { props, store } = editablePrediction()
  const view = render(<PredictionControls {...props} />)
  await act(async () => vi.advanceTimersByTimeAsync(800))
  expect(screen.getByRole('button', { name: en.complete })).toBeTruthy()
  view.rerender(<PredictionControls {...props} sessionId={SessionId('other')} />)
  expect(screen.queryByRole('region')).toBeNull()
  act(() => store.set({
    ...store.getSnapshot(),
    draft: '/side question',
    draftRev: 2,
  }))
  await act(async () => vi.advanceTimersByTimeAsync(800))
  expect(screen.queryByRole('region')).toBeNull()
})

it('cancels a replacement during the debounce interval without starting another request', async () => {
  vi.useFakeTimers()
  const { props, store } = editablePrediction()
  const view = render(<PredictionControls {...props} />)
  await act(async () => vi.advanceTimersByTimeAsync(800))
  act(() => store.set({
    ...store.getSnapshot(),
    draft: '分析别的工程',
    draftRev: 2,
  }))
  fireEvent.click(screen.getByRole('button', { name: en.cancel }))
  await act(async () => vi.advanceTimersByTimeAsync(1600))
  expect(props.run).toHaveBeenCalledTimes(1)
  expect(screen.queryByRole('region')).toBeNull()
  view.unmount()
})
