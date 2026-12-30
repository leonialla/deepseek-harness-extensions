// @vitest-environment jsdom
import type { SessionId } from '@deepseek-ai/dsh-session/types'
import { makeTranslate } from '@deepseek-ai/dsh-client-test-runtime'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { DirectoryChildren } from '../src/client/FileBreadcrumbs.tsx'
import { en } from '../src/client/navigation-locales.ts'

afterEach(cleanup)
const t = makeTranslate(en)
const base = {
  sessionId: 'navigation-test' as SessionId,
  hostId: undefined,
  path: '/workspace',
  current: '/workspace/src/a.ts',
  t,
}

it('expands directories on demand, opens a chosen file and cancels reads on dismissal', async () => {
  const requests: AbortSignal[] = []
  const list = vi.fn(async (_session: SessionId, location: { readonly path: string }, signal: AbortSignal) => {
    requests.push(signal)
    return {
      path: location.path,
      truncated: false,
      entries: location.path === '/workspace'
        ? [
            { name: 'src', type: 'directory' as const },
          ]
        : [
            { name: 'a.ts', type: 'file' as const },
          ],
    }
  })
  const open = vi.fn()
  const view = render(<DirectoryChildren {...base} list={list} onOpen={open} />)
  fireEvent.click(await screen.findByRole('menuitem', { name: 'src' }))
  fireEvent.click(await screen.findByRole('menuitem', { name: 'a.ts' }))
  expect(open).toHaveBeenCalledWith('/workspace/src/a.ts')
  expect(list.mock.calls.map(call => call[1].path)).toEqual(['/workspace', '/workspace/src'])
  view.unmount()
  expect(requests.every(signal => signal.aborted)).toBe(true)
})

it('shows a read failure and retries without replacing its directory', async () => {
  const list = vi.fn().mockRejectedValueOnce(new Error('not readable')).mockResolvedValue({ path: '', truncated: false, entries: [] })
  render(<DirectoryChildren {...base} list={list} onOpen={vi.fn()} />)
  await screen.findByRole('alert')
  fireEvent.click(screen.getByRole('button', { name: en.retry }))
  await screen.findByText(en.empty)
  expect(list).toHaveBeenCalledTimes(2)
})

it('ignores an older read after switching to another directory and explains truncated lists', async () => {
  let complete: (value: { path: string, truncated: boolean, entries: [] }) => void = () => {}
  const list = vi.fn(async (_session: SessionId, location: { readonly path: string }) => {
    if (location.path === '/workspace')
      return new Promise<{ path: string, truncated: boolean, entries: [] }>((resolve) => { complete = resolve })
    return {
      path: 'next',
      truncated: true,
      entries: [
        { name: 'new.ts', type: 'file' as const },
      ],
    }
  })
  const view = render(<DirectoryChildren {...base} list={list} onOpen={vi.fn()} />)
  view.rerender(<DirectoryChildren {...base} path="/next" list={list} onOpen={vi.fn()} />)
  await screen.findByText('new.ts')
  complete({ path: '', truncated: false, entries: [] })
  await waitFor(() => {
    expect(screen.queryByText(en.empty)).toBeNull()
  })
  expect(screen.getByText(en.truncated)).toBeTruthy()
})
