import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it } from 'vitest'
import * as messages from '../src/client/error-locales.ts'
import { ErrorText, failureCopy } from '../src/client/failure.tsx'

const originalLanguage = document.documentElement.lang
afterEach(() => {
  cleanup()
  document.documentElement.lang = originalLanguage
})

it.each(Object.entries(messages))('renders %s guidance and keeps provider diagnostics behind an accessible disclosure', (language, dictionary) => {
  document.documentElement.lang = language
  const diagnostic = 'Upstream diagnostic: ECONNRESET <script>opaque</script>'
  render(<ErrorText error={new Error(diagnostic)} />)
  expect(screen.getByText(dictionary.failed)).toBeDefined()
  const details = screen.getByRole('button', { name: dictionary.diagnostic })
  expect(details.getAttribute('aria-expanded')).toBe('false')
  expect(screen.getByText(diagnostic).hidden).toBe(true)
  fireEvent.click(details)
  expect(screen.getByRole('button', { name: dictionary.hideDiagnostic }).getAttribute('aria-expanded')).toBe('true')
  expect(screen.getByText(diagnostic).hidden).toBe(false)
  expect(document.querySelector('script')).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: dictionary.hideDiagnostic }))
  expect(screen.getByText(diagnostic).hidden).toBe(true)
})

it('updates an existing expanded failure when the application language changes', () => {
  const error = { code: 'settings/conflict', message: 'Old English diagnostic' }
  document.documentElement.lang = 'en'
  const view = render(<ErrorText error={error} />)
  fireEvent.click(screen.getByRole('button', { name: messages.en.diagnostic }))
  for (const [language, dictionary] of Object.entries(messages)) {
    document.documentElement.lang = `${language}-XX`
    view.rerender(<ErrorText error={error} />)
    expect(screen.getByText(dictionary.conflict)).toBeDefined()
    expect(screen.getByRole('button', { name: dictionary.hideDiagnostic })).toBeDefined()
    expect(screen.getByText('settings/conflict: Old English diagnostic').hidden).toBe(false)
  }
})

it.each([
  ['remote-access/denied', 'denied'],
  ['settings/conflict', 'conflict'],
  ['settings/rejected', 'invalid'],
  ['gateway/invocation-unavailable', 'unavailable'],
  ['gateway/disconnected', 'disconnected'],
  ['gateway/unconfirmed', 'unconfirmed'],
] as const)('classifies %s independently of its English message', (code, key) => {
  for (const [language, dictionary] of Object.entries(messages)) {
    document.documentElement.lang = language
    expect(failureCopy({ code, message: 'Different host wording' }).summary).toBe(dictionary[key])
  }
})
