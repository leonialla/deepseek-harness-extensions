import type { SessionSearchFrame, SessionSearchStreamRequest } from '@deepseek-ai/dsh-api-session-controller/client'
import type { SessionId } from '@deepseek-ai/dsh-session/types'
import type { PaletteProps } from '../src/types.ts'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { CommandPalette } from '../src/client/CommandPalette.tsx'
import { en, zh } from '../src/client/locales.ts'

function fixture(overrides: Partial<PaletteProps> = {}): PaletteProps {
  return {
    request: 0,
    rows: [
      {
        id: 'chat:1',
        kind: 'chats',
        title: 'Simplify imports',
        detail: 'extensions',
        run: vi.fn(),
      },
      {
        id: 'chat:2',
        kind: 'chats',
        title: 'Review settings',
        detail: 'portal',
        run: vi.fn(),
      },
      {
        id: 'new',
        kind: 'actions',
        title: 'New chat',
        detail: '',
        run: vi.fn(),
      },
      {
        id: 'project',
        kind: 'projects',
        title: 'extensions',
        detail: '/project',
        run: vi.fn(),
      },
    ],
    search: vi.fn(async function* () {
      yield {
        type: 'done',
        hasMore: false,
        available: true,
        complete: true,
      } as const
    }),
    openSession: vi.fn(),
    projectName: () => 'extensions',
    t: key => en[key],
    ...overrides,
  }
}
function open(props: PaletteProps) {
  const view = render(<CommandPalette {...props} />)
  expect(screen.queryByRole('dialog')).toBeNull()
  view.rerender(<CommandPalette {...props} request={1} />)
  return view
}
afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

it('opens on a new request, groups recent chats and filters without changing navigation', () => {
  const props = fixture()
  open(props)
  expect(screen.getByRole('dialog', { name: 'Search and commands' })).toBeTruthy()
  expect(screen.getByText('Recent chats')).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'Projects' }))
  expect(screen.getAllByRole('option')).toHaveLength(1)
  expect(props.rows[0]!.run).not.toHaveBeenCalled()
  fireEvent.click(screen.getByRole('button', { name: 'All' }))
  fireEvent.change(screen.getByRole('combobox'), {
    target: { value: 'simplify' },
  })
  expect(screen.getAllByRole('option')).toHaveLength(1)
  expect(screen.getByText('Simplify', { selector: 'mark' })).toBeTruthy()
})

it('wraps arrow navigation, opens with Enter and ignores IME confirmation', () => {
  const props = fixture()
  open(props)
  const input = screen.getByRole('combobox')
  fireEvent.keyDown(input, { key: 'Enter', isComposing: true, keyCode: 229 })
  expect(props.rows[0]!.run).not.toHaveBeenCalled()
  fireEvent.keyDown(input, { key: 'ArrowDown' })
  expect(screen.getAllByRole('option')[1]!.getAttribute('aria-selected')).toBe('true')
  fireEvent.keyDown(input, { key: 'Enter' })
  expect(props.rows[1]!.run).toHaveBeenCalledOnce()
  expect(screen.queryByRole('dialog')).toBeNull()
})

it('supports numbered shortcuts and resets query and scope on reopening', () => {
  const props = fixture()
  const view = open(props)
  fireEvent.keyDown(screen.getByRole('combobox'), { key: '3', ctrlKey: true })
  expect(props.rows[2]!.run).toHaveBeenCalledOnce()
  view.rerender(<CommandPalette {...props} request={2} />)
  fireEvent.change(screen.getByRole('combobox'), {
    target: { value: 'old' },
  })
  fireEvent.click(screen.getByRole('button', { name: 'Text' }))
  fireEvent.click(screen.getByRole('button', { name: 'Close' }))
  view.rerender(<CommandPalette {...props} request={3} />)
  expect(screen.getByRole<HTMLInputElement>('combobox').value).toBe('')
  expect(screen.getByRole('button', { name: 'All' }).getAttribute('aria-pressed')).toBe('true')
})

it('debounces streaming search, aborts obsolete queries and shows partial index and result bounds', async () => {
  vi.useFakeTimers()
  const signals: AbortSignal[] = []
  const props = fixture({
    search: vi.fn(async function* (request: SessionSearchStreamRequest, signal: AbortSignal) {
      signals.push(signal)
      yield {
        type: 'matches',
        items: [
          {
            sessionId: 'remote' as SessionId,
            field: 'response',
            title: 'Remote chat',
            snippet: `<script>${request.query}</script>`,
            highlights: [],
          },
        ],
      } satisfies SessionSearchFrame
      yield {
        type: 'done',
        hasMore: true,
        available: true,
        complete: false,
      } as const
    }),
  })
  open(props)
  const input = screen.getByRole('combobox')
  fireEvent.change(input, {
    target: { value: 'needle' },
  })
  expect(props.search).not.toHaveBeenCalled()
  await act(async () => {
    await vi.advanceTimersByTimeAsync(180)
  })
  expect(screen.getByText('Remote chat')).toBeTruthy()
  expect(screen.getByRole('status').textContent).toContain('Index updating')
  expect(screen.getByText('More results available. Refine your search.')).toBeTruthy()
  expect(screen.getByRole('dialog').querySelector('script')).toBeNull()
  fireEvent.change(input, {
    target: { value: 'replacement' },
  })
  expect(signals[0]!.aborted).toBe(true)
  fireEvent.click(screen.getByRole('button', { name: 'Close' }))
  await act(async () => {
    await vi.advanceTimersByTimeAsync(1000)
  })
  expect(props.search).toHaveBeenCalledOnce()
})

it('keeps local title search usable when full-text search fails or is unavailable', async () => {
  vi.useFakeTimers()
  const props = fixture({
    search: vi.fn(async function* () {
      yield {
        type: 'done',
        hasMore: false,
        available: false,
        complete: false,
      } as const
    }),
  })
  const view = open(props)
  fireEvent.change(screen.getByRole('combobox'), {
    target: { value: 'simplify' },
  })
  await act(async () => {
    await vi.advanceTimersByTimeAsync(180)
  })
  expect(screen.getAllByRole('option')).toHaveLength(1)
  expect(screen.getByRole('status').textContent).toContain('Text index unavailable')
  view.rerender(
    <CommandPalette
      {...props}
      search={async function* () {
        throw new Error('offline')
      }}
      request={2}
    />,
  )
  fireEvent.change(screen.getByRole('combobox'), {
    target: { value: 'review' },
  })
  await act(async () => {
    await vi.advanceTimersByTimeAsync(180)
  })
  expect(screen.getByRole('status').textContent).toContain('Search failed')
  expect(screen.getAllByRole('option')).toHaveLength(1)
})

it('opens streamed text results through the original session owner', async () => {
  vi.useFakeTimers()
  const props = fixture({
    t: key => zh[key],
    async* search() {
      yield {
        type: 'matches',
        items: [
          {
            sessionId: 'remote' as SessionId,
            field: 'response',
            title: '历史会话',
            snippet: '搜索正文',
            highlights: [],
          },
        ],
      } satisfies SessionSearchFrame
      yield {
        type: 'done',
        hasMore: false,
        available: true,
        complete: true,
      } as const
    },
  })
  open(props)
  fireEvent.change(screen.getByRole('combobox'), {
    target: { value: '正文' },
  })
  await act(async () => {
    await vi.advanceTimersByTimeAsync(180)
  })
  fireEvent.click(screen.getByRole('option'))
  expect(props.openSession).toHaveBeenCalledWith('remote')
})

it('does not close a reopened palette when an earlier workspace navigation finishes', async () => {
  let finish = (): void => {}
  const pending = new Promise<void>((resolve) => {
    finish = resolve
  })
  const props = fixture({
    rows: [
      {
        id: 'slow-project',
        kind: 'projects',
        title: 'Slow project',
        detail: '',
        run: async () => pending,
      },
    ],
  })
  const view = open(props)
  fireEvent.click(screen.getByRole('option'))
  fireEvent.click(screen.getByRole('button', { name: 'Close' }))
  view.rerender(<CommandPalette {...props} request={2} />)
  fireEvent.change(screen.getByRole('combobox'), {
    target: { value: 'new query' },
  })
  await act(async () => {
    finish()
  })
  expect(screen.getByRole('dialog')).toBeTruthy()
  expect(screen.getByRole<HTMLInputElement>('combobox').value).toBe('new query')
})

it('focuses the palette input on opening and repeated search requests', () => {
  const props = fixture()
  const view = open(props)
  const input = screen.getByRole('combobox')
  expect(input.ownerDocument.activeElement).toBe(input)
  screen.getByRole<HTMLButtonElement>('button', { name: 'Close' }).focus()
  expect(input.ownerDocument.activeElement).not.toBe(input)
  view.rerender(<CommandPalette {...props} request={2} />)
  expect(input.ownerDocument.activeElement).toBe(input)
})
