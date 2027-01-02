import type { PaletteKey, PaletteProps } from '../src/types.ts'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it } from 'vitest'
import { CommandPalette } from '../src/client/CommandPalette.tsx'
import { dictionaries, en, zh } from '../src/client/locales.ts'

afterEach(cleanup)

it('provides every message in all eight supported languages', () => {
  expect(Object.keys(dictionaries).sort()).toEqual([
    'de',
    'en',
    'es',
    'fr',
    'ja',
    'pt',
    'ru',
    'zh',
  ])
  for (const messages of Object.values(dictionaries)) {
    expect(Object.keys(messages).sort()).toEqual(Object.keys(en).sort())
    expect(Object.values(messages).every(value => value.trim().length > 0)).toBe(true)
  }
})

for (const [language, messages] of Object.entries(dictionaries)) {
  it(`renders localized controls and empty results in ${language}`, () => {
    const props: PaletteProps = {
      request: 0,
      rows: [],
      async* search() {
        yield {
          type: 'done',
          available: true,
          complete: true,
          hasMore: false,
        }
      },
      openSession: () => {},
      projectName: () => '',
      t: key => messages[key],
    }
    const view = render(<CommandPalette {...props} />)
    view.rerender(<CommandPalette {...props} request={1} />)
    expect(screen.getByRole('dialog', { name: messages.title })).toBeTruthy()
    expect(screen.getByRole('combobox', { name: messages.searchLabel }).getAttribute('placeholder')).toBe(messages.placeholder)
    expect(screen.getByRole('button', { name: messages.text })).toBeTruthy()
    expect(screen.getByRole('button', { name: messages.close })).toBeTruthy()
    expect(screen.getByText(messages.noResults)).toBeTruthy()
    expect(screen.getByText(messages.select)).toBeTruthy()
  })
}

it('updates an already open palette when the native language changes', () => {
  const props: PaletteProps = {
    request: 0,
    rows: [],
    async* search() {
      yield {
        type: 'done',
        available: true,
        complete: true,
        hasMore: false,
      }
    },
    openSession: () => {},
    projectName: () => '',
    t: (key: PaletteKey) => en[key],
  }
  const view = render(<CommandPalette {...props} />)
  view.rerender(<CommandPalette {...props} request={1} />)
  fireEvent.click(screen.getByRole('button', { name: en.text }))
  view.rerender(<CommandPalette {...props} request={1} t={key => zh[key]} />)
  expect(screen.getByRole('dialog', { name: zh.title })).toBeTruthy()
  expect(screen.getByRole('button', { name: zh.text }).getAttribute('aria-pressed')).toBe('true')
  expect(screen.queryByRole('dialog', { name: en.title })).toBeNull()
})
