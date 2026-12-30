import { makeTranslate } from '@deepseek-ai/dsh-client-test-runtime'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it } from 'vitest'
import * as dictionaries from '../src/client/locales.ts'
import { FailureNote } from '../src/client/ui.tsx'

const originalLanguage = document.documentElement.lang
afterEach(() => {
  cleanup()
  document.documentElement.lang = originalLanguage
})
it.each([
  'en',
  'zh',
  'ja',
  'es',
  'fr',
  'de',
  'ru',
  'pt',
] as const)('reports the %s workspace refusal separately from its original diagnostic', (language) => {
  document.documentElement.lang = language
  const t = makeTranslate(dictionaries[language])
  render(<FailureNote failure={{ code: 'mode-dossier/workspace-missing', message: 'Folder does not exist' }} t={t} />)
  expect(screen.getByText(t('problem.workspace-missing'))).toBeDefined()
  const diagnostic = screen.getByText('mode-dossier/workspace-missing: Folder does not exist')
  expect(diagnostic.hidden).toBe(true)
  fireEvent.click(screen.getByRole('button'))
  expect(diagnostic.hidden).toBe(false)
})
