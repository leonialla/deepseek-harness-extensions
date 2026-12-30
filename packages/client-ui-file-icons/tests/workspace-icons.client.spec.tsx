import { readFileSync } from 'node:fs'
import { IconFolderCloseRegular, IconFolderOpenRegular, IconTriangleRightFillRegular } from '@deepseek-ai/dsh-client-ui-primitives/client'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'

const layout = readFileSync('packages/client-ui-file-icons/src/client/layout.css', 'utf8')

afterEach(() => {
  cleanup()
  document.head.querySelector('[data-icon-test]')?.remove()
})

function styles(): void {
  const style = document.createElement('style')
  style.dataset.iconTest = ''
  style.textContent = layout
  document.head.appendChild(style)
}

it.each([false, true])('replaces workspace artwork without depending on the first child, expanded=%s', (expanded) => {
  styles()
  const toggle = vi.fn()
  const view = render(
    <div role="treeitem" data-row-key="workspace:test" aria-expanded={expanded} onClick={toggle}>
      <span aria-hidden="true" />
      <span>
        {expanded
          ? <IconFolderOpenRegular />
          : <IconFolderCloseRegular />}
      </span>
      <span><IconTriangleRightFillRegular /></span>
      <span>Workspace</span>
    </div>,
  )
  const folder = view.container.querySelector('svg[data-icon^="dsw-icon-folder-"]')!
  expect(getComputedStyle(folder.querySelector('use')!).display).toBe('none')
  expect(getComputedStyle(folder.parentElement!).display).toBe('inline-flex')
  expect(getComputedStyle(view.container.querySelector('svg[data-icon^="dsw-icon-triangle-right-"]')!.parentElement!).display).toBe('none')
  fireEvent.click(screen.getByRole('treeitem'))
  expect(toggle).toHaveBeenCalledOnce()
  expect(screen.getByRole('treeitem').getAttribute('aria-expanded')).toBe(String(expanded))
})

it('replaces the composer workspace folder while retaining its menu and unrelated icons', () => {
  styles()
  const open = vi.fn()
  const view = render(
    <>
      <div data-composer-seat>
        <button type="button" aria-haspopup="menu" aria-expanded="false" onClick={open}>
          <span>Mark</span>
          <IconFolderOpenRegular />
          <span>Choose workspace</span>
        </button>
      </div>
      <button type="button">
        <IconFolderCloseRegular />
        Other control
      </button>
    </>,
  )
  const folder = view.container.querySelector('[data-composer-seat] svg')!
  expect(getComputedStyle(folder.querySelector('use')!).display).toBe('none')
  expect(getComputedStyle(folder).backgroundSize).toBe('contain')
  expect(getComputedStyle(screen.getByRole('button', { name: 'Other control' }).querySelector('use')!).display).not.toBe('none')
  fireEvent.click(screen.getByRole('button', { name: 'MarkChoose workspace' }))
  expect(open).toHaveBeenCalledOnce()
})
