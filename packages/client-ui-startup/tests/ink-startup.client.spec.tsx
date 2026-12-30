import { BrandWordmark } from '@deepseek-ai/dsh-client-ui-primitives/client'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { InkStartup } from '../src/client/InkStartup.tsx'
import { en } from '../src/client/locales.ts'

beforeEach(() => {
  vi.useFakeTimers()
  vi.stubGlobal('matchMedia', () => ({
    matches: false,
    addEventListener() {},
    removeEventListener() {},
  }))
  const appRoot = document.createElement('div')
  appRoot.id = 'root'
  document.body.append(appRoot)
})

afterEach(() => {
  cleanup()
  document.body.replaceChildren()
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

function introduction(complete = vi.fn()) {
  return render(<InkStartup complete={complete} t={key => en[key]} />)
}

describe('ink introduction', () => {
  it('uses the default DSH wordmark and releases the application on entry', async () => {
    const complete = vi.fn()
    const appRoot = document.getElementById('root')!
    const view = introduction(complete)
    expect(screen.getByRole('dialog').getAttribute('aria-label')).toBe(en.title)
    expect(appRoot.inert).toBe(true)
    expect(document.querySelector('[data-default-wordmark]')?.shadowRoot?.querySelector('svg[viewBox="26 0 156 24"]')).not.toBeNull()
    expect(document.body.textContent).not.toMatch(/uncensored/iu)
    fireEvent.click(screen.getByRole('button', { name: en.start }))
    await act(() => vi.runAllTimers())
    expect(complete).toHaveBeenCalledOnce()
    view.unmount()
    expect(appRoot.inert).toBe(false)
  })

  it('keeps the sidebar and welcome wordmark SVG resources in different trees', () => {
    render(<BrandWordmark />)
    introduction()
    const shadow = document.querySelector('[data-default-wordmark]')!.shadowRoot!
    const ids = [
      ...shadow.querySelectorAll('[id]'),
    ].map(element => element.id)
    expect(ids.length).toBeGreaterThan(0)
    for (const id of ids) {
      expect(document.querySelectorAll(`[id="${id}"]`)).toHaveLength(1)
      expect(shadow.querySelectorAll(`[id="${id}"]`)).toHaveLength(1)
    }
  })

  it('lets Escape skip the introduction and cancels pending entry when unloaded', async () => {
    const complete = vi.fn()
    const appRoot = document.getElementById('root')!
    appRoot.inert = true
    const view = introduction(complete)
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(document.querySelector('[data-ink-startup]')?.hasAttribute('data-entering')).toBe(true)
    view.unmount()
    await act(() => vi.runAllTimers())
    expect(complete).not.toHaveBeenCalled()
    expect(appRoot.inert).toBe(true)
  })
})
