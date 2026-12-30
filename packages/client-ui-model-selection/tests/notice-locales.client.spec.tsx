import { makeTranslate } from '@deepseek-ai/dsh-client-test-runtime'
import { NoticeDialog } from '@dsh-extensions/ui-compat/client'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import * as dictionaries from '../src/client/locales.ts'
import { fenceNoticeCopy } from '../src/client/source-notice.ts'

afterEach(cleanup)
it.each([
  'en',
  'zh',
  'ja',
  'es',
  'fr',
  'de',
  'ru',
  'pt',
] as const)('localizes the %s confirmation dialog and emphasis, without accepting on cancel', (language) => {
  const dictionary = dictionaries[language]
  const copy = fenceNoticeCopy(makeTranslate(dictionary))
  for (const phrase of copy.emphasis) expect(copy.description).toContain(phrase)
  const cancel = vi.fn()
  const confirm = vi.fn()
  const view = render(<NoticeDialog open copy={copy} targetName="GPT" onCancel={cancel} onConfirm={confirm} />)
  expect(screen.getByRole('dialog', { name: copy.title })).toBeDefined()
  expect([
    ...view.baseElement.querySelectorAll('p strong'),
  ].map(node => node.textContent)).toEqual(copy.emphasis)
  fireEvent.click(screen.getByRole('button', { name: copy.cancelLabel }))
  expect(cancel).toHaveBeenCalledOnce()
  expect(confirm).not.toHaveBeenCalled()
})
