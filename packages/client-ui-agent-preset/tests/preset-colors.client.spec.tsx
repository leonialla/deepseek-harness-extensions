import { makeTranslate } from '@deepseek-ai/dsh-client-test-runtime'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { en } from '../src/client/locales.ts'
import { PresetPicker } from '../src/client/PresetPicker.tsx'

afterEach(cleanup)

it('shows a color stripe for each built-in mode and a neutral stripe for custom modes', () => {
  const ids = [
    'standard',
    'chat',
    'security',
    'ptc',
    'reverse',
    'minimal',
    'writing',
    'cordis',
    'custom',
  ]
  render(
    <PresetPicker
      state={{
        options: ids.map(id => ({ id, isDefault: id === 'standard' })),
        current: 'standard',
        error: null,
        busy: false,
        introduce: false,
      }}
      developerTools
      select={vi.fn(async () => undefined)}
      dismissRefusal={vi.fn()}
      hint="Choose mode"
      classes={{
        trigger: '',
        icon: '',
        label: '',
        chevron: '',
      }}
      label="Choose mode"
      t={makeTranslate(en)}
    />,
  )
  fireEvent.click(screen.getByRole('button', { name: 'Choose mode' }))
  expect(Array.from(screen.getByRole('menu').querySelectorAll('[data-mode-tone]')).map(row => row.getAttribute('data-mode-tone'))).toEqual([
    ...ids.slice(0, -1),
    'neutral',
  ])
  for (const row of screen.getByRole('menu').querySelectorAll('[data-mode-tone]')) {
    expect(row.querySelector('[aria-hidden="true"]')).not.toBeNull()
    expect(row.textContent?.trim()).not.toBe('')
  }
})
