import type { InputActions, InputState } from '@deepseek-ai/dsh-client-ui-conversation/client'
import type { InteractionRequest } from '../src/types.ts'
import { createSnapshotStore } from '@deepseek-ai/dsh-client-store'
import { bindSnapshotSelector, makeTranslate, sessionSnapshot } from '@deepseek-ai/dsh-client-test-runtime'
import { SessionId } from '@deepseek-ai/dsh-session'
import { RemoteError } from '@deepseek-ai/dsh-typert-protocol'
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { InteractionActions, PredictionControls } from '../src/client/index.tsx'
import { de, en, es, fr, ja, pt, ru, zh } from '../src/client/locales.ts'

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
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

function prediction(draft = '') {
  const store = createSnapshotStore<InputState>({
    draft,
    draftRev: 1,
    phase: 'plain',
    attachmentIds: [],
    occurrences: [],
    queue: [],
  })
  const session = createSnapshotStore(sessionSnapshot(sessionId))
  const completion = createSnapshotStore<number | null>(null)
  const useCompletion = bindSnapshotSelector(completion)
  const inputActions: InputActions = {
    captureInsertion: () => ({ start: store.getSnapshot().draft.length, end: store.getSnapshot().draft.length, draftRev: store.getSnapshot().draftRev }),
    insertText: vi.fn(() => true),
    insertQuote: () => true,
    setDraft: () => {},
    persistDraft: () => {},
    addAttachments: () => true,
    removeAttachment: () => {},
    pruneAttachments: () => {},
    submit: vi.fn(),
  }
  const reportError = vi.fn()
  const run = vi.fn(async (request: InteractionRequest, _signal: AbortSignal) => ({ sessionId: request.sessionId, revision: store.getSnapshot().draftRev, suggestion: 'Can you explain the result?' }))
  const props = {
    sessionId,
    t,
    inputActions,
    useInput: bindSnapshotSelector(store),
    useSession: bindSnapshotSelector(session),
    useProjection: () => useCompletion(value => value),
    delay: 800,
    locale: () => 'en' as const,
    run,
    reportError,
  }
  function Surface({ id = sessionId }: { id?: typeof sessionId }) {
    return (
      <div data-composer-card data-composer-session={id}>
        <div data-composer-overlay><PredictionControls {...props} sessionId={id} /></div>
        <div data-input-scroll><div contentEditable suppressContentEditableWarning role="textbox" tabIndex={0}>{draft}</div></div>
      </div>
    )
  }
  const view = render(<Surface />)
  const editor = screen.getByRole('textbox')
  const caret = () => act(() => {
    editor.focus()
    const range = document.createRange()
    range.selectNodeContents(editor)
    range.collapse(false)
    document.getSelection()!.removeAllRanges()
    document.getSelection()!.addRange(range)
    fireEvent(document, new Event('selectionchange'))
  })
  const edit = (text: string) => act(() => {
    editor.textContent = text
    store.set({
      ...store.getSnapshot(),
      draft: text,
      draftRev: store.getSnapshot().draftRev + 1,
    })
  })
  const suffix = () => view.container.querySelector('[data-input-suggestion]')
  return {
    props,
    store,
    session,
    completion,
    view,
    Surface,
    editor,
    caret,
    edit,
    suffix,
    run,
    reportError,
    inputActions,
  }
}

it('never predicts while typing, including the screenshot prefix, and waits for a new reply after clearing', async () => {
  vi.useFakeTimers()
  const f = prediction('为什么针对')
  act(() => f.completion.set(42))
  f.caret()
  await act(async () => vi.advanceTimersByTimeAsync(1600))
  expect(f.run).not.toHaveBeenCalled()
  f.edit('为什么针对不同目标')
  await act(async () => vi.advanceTimersByTimeAsync(1600))
  expect(f.run).not.toHaveBeenCalled()
  f.edit('')
  await act(async () => vi.advanceTimersByTimeAsync(1600))
  expect(f.run).not.toHaveBeenCalled()
  act(() => f.completion.set(43))
  await act(async () => vi.advanceTimersByTimeAsync(800))
  expect(f.run).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ draft: '', revision: 3, afterTurnSeq: 43 }), expect.any(AbortSignal))
  expect(f.suffix()?.textContent).toBe('Can you explain the result?')
  expect(f.editor.textContent).toBe('')
  expect(f.editor.contains(f.suffix())).toBe(false)
  expect(screen.queryByRole('region')).toBeNull()
  expect(screen.queryByRole('button')).toBeNull()
})

it('accepts the whole message with Tab, keeps Shift+Tab navigation and dismisses with Escape', async () => {
  vi.useFakeTimers()
  const f = prediction()
  act(() => f.completion.set(42))
  f.caret()
  await act(async () => vi.advanceTimersByTimeAsync(800))
  fireEvent.keyDown(f.editor, { key: 'Tab', shiftKey: true })
  expect(f.suffix()).not.toBeNull()
  // eslint-disable-next-line ts/unbound-method -- standalone fixture mock
  expect(f.inputActions.insertText).not.toHaveBeenCalled()
  expect(fireEvent.keyDown(f.editor, { key: 'Tab' })).toBe(false)
  // eslint-disable-next-line ts/unbound-method -- standalone fixture mock
  expect(f.inputActions.insertText).toHaveBeenCalledExactlyOnceWith('Can you explain the result?', { start: 0, end: 0, draftRev: 1 })
  expect(f.suffix()).toBeNull()
  act(() => f.completion.set(43))
  await act(async () => vi.advanceTimersByTimeAsync(800))
  expect(fireEvent.keyDown(f.editor, { key: 'Escape' })).toBe(false)
  expect(f.suffix()).toBeNull()
})

it.each([
  'Escape',
  'Tab',
  'typing',
  'composition',
  'session',
  'unmount',
] as const)('reserves wrapped suggestion height, remeasures it and restores sizing on %s', async (dismiss) => {
  vi.useFakeTimers()
  let height = 76.25
  const observers: { target?: Element, resize: () => void, disconnect: ReturnType<typeof vi.fn<() => void>> }[] = []
  vi.stubGlobal('ResizeObserver', class {
    entry: typeof observers[number]
    constructor(resize: () => void) {
      this.entry = {
        resize,
        disconnect: vi.fn(),
      }
      observers.push(this.entry)
    }

    observe(target: Element): void { this.entry.target = target }
    disconnect(): void { this.entry.disconnect() }
  })
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
    return {
      x: 0,
      y: 0,
      left: 0,
      top: 0,
      right: 320,
      bottom: height,
      width: 320,
      height: this.lastElementChild?.matches('[data-input-suggestion]')
        ? height
        : 36,
      toJSON: () => ({}),
    }
  })
  const f = prediction()
  const card = f.editor.closest<HTMLElement>('[data-composer-card]')!
  act(() => f.completion.set(42))
  f.caret()
  await act(async () => vi.advanceTimersByTimeAsync(800))
  const text = f.suffix()!.parentElement!
  const observer = observers.find(entry => entry.target === text)!
  expect(observer).toBeDefined()
  expect(card.style.getPropertyValue('--dsh-input-suggestion-height')).toBe('77px')
  expect(f.editor.textContent).toBe('')
  height = 148
  act(() => observer.resize())
  await act(async () => vi.advanceTimersByTimeAsync(20))
  expect(card.style.getPropertyValue('--dsh-input-suggestion-height')).toBe('148px')
  if (dismiss === 'typing')
    f.edit('Hello')
  else if (dismiss === 'composition')
    fireEvent.compositionStart(f.editor)
  else if (dismiss === 'session')
    f.view.rerender(<f.Surface id={SessionId('other')} />)
  else if (dismiss === 'unmount')
    f.view.unmount()
  else
    fireEvent.keyDown(f.editor, { key: dismiss })
  expect(f.suffix()).toBeNull()
  expect(card.style.getPropertyValue('--dsh-input-suggestion-height')).toBe('')
  expect(observer.disconnect).toHaveBeenCalledOnce()
})

it('dismisses at IME start and never generates completions for committed Chinese or pinyin', async () => {
  vi.useFakeTimers()
  const f = prediction()
  act(() => f.completion.set(42))
  f.caret()
  await act(async () => vi.advanceTimersByTimeAsync(800))
  expect(f.suffix()).not.toBeNull()
  fireEvent.compositionStart(f.editor)
  expect(f.suffix()).toBeNull()
  f.edit('wei')
  f.caret()
  await act(async () => vi.advanceTimersByTimeAsync(1600))
  expect(f.run).toHaveBeenCalledTimes(1)
  f.edit('为什么针对')
  fireEvent.compositionEnd(f.editor)
  await act(async () => vi.advanceTimersByTimeAsync(1600))
  expect(f.run).toHaveBeenCalledTimes(1)
  fireEvent.keyDown(f.editor, { key: 'Tab', isComposing: true })
  // eslint-disable-next-line ts/unbound-method -- standalone fixture mock
  expect(f.inputActions.insertText).not.toHaveBeenCalled()
})

it('cancels on beforeinput, drops late responses, and does not splice a question into typed text', async () => {
  vi.useFakeTimers()
  const f = prediction()
  const pending: { signal: AbortSignal, resolve: (value: { sessionId: typeof sessionId, revision: number, suggestion: string }) => void }[] = []
  f.run.mockImplementation(async (_request, signal: AbortSignal) => new Promise((resolve) => {
    pending.push({ signal, resolve })
  }))
  act(() => f.completion.set(42))
  f.caret()
  await act(async () => vi.advanceTimersByTimeAsync(800))
  fireEvent(f.editor, new InputEvent('beforeinput', { bubbles: true, inputType: 'insertText', data: '为' }))
  expect(pending[0]!.signal.aborted).toBe(true)
  f.edit('为什么针对')
  await act(async () => pending[0]!.resolve({ sessionId, revision: 1, suggestion: 'stale question?' }))
  expect(f.suffix()).toBeNull()
  await act(async () => vi.advanceTimersByTimeAsync(1600))
  expect(f.run).toHaveBeenCalledTimes(1)
  f.edit('')
  act(() => f.completion.set(43))
  await act(async () => vi.advanceTimersByTimeAsync(800))
  await act(async () => pending[1]!.resolve({ sessionId, revision: 3, suggestion: 'A fresh question?' }))
  expect(f.suffix()?.textContent).toBe('A fresh question?')
  f.view.rerender(<f.Surface id={SessionId('other')} />)
  expect(f.suffix()).toBeNull()
  f.view.unmount()
  expect(pending[1]!.signal.aborted).toBe(true)
})

it('keeps an empty-editor suggestion on blur but hides it for user text and commands', async () => {
  vi.useFakeTimers()
  const f = prediction()
  act(() => f.completion.set(42))
  f.caret()
  await act(async () => vi.advanceTimersByTimeAsync(800))
  act(() => f.editor.blur())
  expect(f.suffix()).not.toBeNull()
  for (const draft of ['My question', '/side question', '']) {
    f.edit(draft)
    f.caret()
    await act(async () => vi.advanceTimersByTimeAsync(800))
    expect(f.suffix()).toBeNull()
    expect(f.run).toHaveBeenCalledTimes(1)
  }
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
] as const)('keeps %s request language and reports failures without a composer error card', async (locale, dictionary) => {
  vi.useFakeTimers()
  const f = prediction('')
  const error = new RemoteError('extension-interactions/refused', 'diagnostic', { reason: 'model-required' })
  f.run.mockRejectedValue(error)
  f.view.rerender(
    <div data-composer-card>
      <PredictionControls {...f.props} t={makeTranslate(dictionary)} locale={() => locale} />
      <div data-input-scroll><div contentEditable suppressContentEditableWarning role="textbox" tabIndex={0}></div></div>
    </div>,
  )
  act(() => f.completion.set(42))
  const field = screen.getByRole('textbox')
  act(() => {
    field.focus()
    const range = document.createRange()
    range.selectNodeContents(field)
    range.collapse(false)
    document.getSelection()!.removeAllRanges()
    document.getSelection()!.addRange(range)
    fireEvent(document, new Event('selectionchange'))
  })
  await act(async () => vi.advanceTimersByTimeAsync(800))
  expect(f.run).toHaveBeenCalledWith(expect.objectContaining({ locale }), expect.any(AbortSignal))
  expect(f.reportError).toHaveBeenCalledWith(error)
  expect(screen.queryByRole('alert')).toBeNull()
})

it('automatically predicts after a completed reply with an empty unfocused editor, and Tab only inserts the question', async () => {
  vi.useFakeTimers()
  const f = prediction('')
  await act(async () => vi.advanceTimersByTimeAsync(1600))
  expect(f.run).not.toHaveBeenCalled()
  act(() => {
    f.session.set({
      ...f.session.getSnapshot(),
      running: true,
    })
    f.completion.set(42)
  })
  await act(async () => vi.advanceTimersByTimeAsync(1600))
  expect(f.run).not.toHaveBeenCalled()
  act(() => f.session.set({
    ...f.session.getSnapshot(),
    running: false,
  }))
  await act(async () => vi.advanceTimersByTimeAsync(800))
  expect(f.run).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ draft: '', revision: 1, afterTurnSeq: 42 }), expect.any(AbortSignal))
  expect(f.suffix()?.textContent).toBe('Can you explain the result?')
  expect(f.editor.textContent).toBe('')
  f.caret()
  expect(fireEvent.keyDown(f.editor, { key: 'Tab' })).toBe(false)
  // eslint-disable-next-line ts/unbound-method -- standalone fixture mocks
  expect(f.inputActions.insertText).toHaveBeenCalledExactlyOnceWith('Can you explain the result?', { start: 0, end: 0, draftRev: 1 })
  // eslint-disable-next-line ts/unbound-method -- standalone fixture mocks
  expect(f.inputActions.submit).not.toHaveBeenCalled()
  expect(f.suffix()).toBeNull()
})

it('does not repeat a dismissed question on refocus, status updates, or clearing a draft, but predicts again after the next reply', async () => {
  vi.useFakeTimers()
  const f = prediction('')
  act(() => f.completion.set(42))
  await act(async () => vi.advanceTimersByTimeAsync(800))
  f.caret()
  fireEvent.keyDown(f.editor, { key: 'Escape' })
  act(() => f.editor.blur())
  f.caret()
  f.edit('hello')
  f.edit('')
  act(() => f.session.set({
    ...f.session.getSnapshot(),
    openState: 'loading',
  }))
  act(() => f.session.set({
    ...f.session.getSnapshot(),
    openState: 'open',
  }))
  await act(async () => vi.advanceTimersByTimeAsync(1600))
  expect(f.run).toHaveBeenCalledTimes(1)
  expect(f.suffix()).toBeNull()
  act(() => f.completion.set(null))
  act(() => f.completion.set(77))
  await act(async () => vi.advanceTimersByTimeAsync(800))
  expect(f.run).toHaveBeenCalledTimes(2)
  expect(f.run).toHaveBeenLastCalledWith(expect.objectContaining({ afterTurnSeq: 77 }), expect.any(AbortSignal))
})

it('cancels a follow-up when another turn starts and rejects its late response even when the draft revision is unchanged', async () => {
  vi.useFakeTimers()
  const f = prediction('')
  const pending = Promise.withResolvers<{ sessionId: typeof sessionId, revision: number, suggestion: string }>()
  f.run.mockImplementation(async () => pending.promise)
  act(() => f.completion.set(42))
  await act(async () => vi.advanceTimersByTimeAsync(800))
  const signal = f.run.mock.calls[0]![1]
  act(() => f.completion.set(null))
  expect(signal.aborted).toBe(true)
  await act(async () => pending.resolve({ sessionId, revision: 1, suggestion: 'stale question' }))
  expect(f.suffix()).toBeNull()
  f.caret()
  fireEvent.keyDown(f.editor, { key: 'Tab' })
  // eslint-disable-next-line ts/unbound-method -- standalone fixture mock
  expect(f.inputActions.insertText).not.toHaveBeenCalled()
})

it('does not replace user text with a pending next-question suggestion', async () => {
  vi.useFakeTimers()
  const f = prediction('')
  const pending = Promise.withResolvers<{ sessionId: typeof sessionId, revision: number, suggestion: string }>()
  f.run.mockImplementation(async () => pending.promise)
  act(() => f.completion.set(42))
  await act(async () => vi.advanceTimersByTimeAsync(800))
  f.edit('My own question')
  f.caret()
  expect(f.run.mock.calls[0]![1].aborted).toBe(true)
  await act(async () => pending.resolve({ sessionId, revision: 1, suggestion: 'different question' }))
  expect(f.suffix()).toBeNull()
  expect(f.editor.textContent).toBe('My own question')
})

it('does not retry a failed automatic prediction until a new reply completes', async () => {
  vi.useFakeTimers()
  const f = prediction('')
  f.run.mockRejectedValue(new Error('offline'))
  act(() => f.completion.set(42))
  await act(async () => vi.advanceTimersByTimeAsync(800))
  f.caret()
  act(() => f.editor.blur())
  f.caret()
  await act(async () => vi.advanceTimersByTimeAsync(1600))
  expect(f.run).toHaveBeenCalledTimes(1)
  expect(f.reportError).toHaveBeenCalledTimes(1)
  expect(f.suffix()).toBeNull()
})

it('waits for attachments to be removed before predicting an empty next question', async () => {
  vi.useFakeTimers()
  const f = prediction('')
  act(() => {
    f.store.set({
      ...f.store.getSnapshot(),
      attachmentIds: ['fixture' as InputState['attachmentIds'][number]],
    })
    f.completion.set(42)
  })
  await act(async () => vi.advanceTimersByTimeAsync(1600))
  expect(f.run).not.toHaveBeenCalled()
  act(() => f.store.set({
    ...f.store.getSnapshot(),
    attachmentIds: [],
  }))
  await act(async () => vi.advanceTimersByTimeAsync(800))
  expect(f.run).toHaveBeenCalledTimes(1)
})
