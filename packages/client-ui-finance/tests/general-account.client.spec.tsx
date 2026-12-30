import { cleanup, render } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { AccountNavigationBridge } from '../src/client/GeneralAccount.tsx'

afterEach(cleanup)

it('redirects account deep links to General while leaving ordinary navigation untouched', () => {
  const openGeneral = vi.fn()
  const view = render(<AccountNavigationBridge active={false} openGeneral={openGeneral} />)
  expect(openGeneral).not.toHaveBeenCalled()
  expect(view.container.querySelector('[data-general-account-navigation]')).not.toBeNull()
  view.rerender(<AccountNavigationBridge active openGeneral={openGeneral} />)
  expect(openGeneral).toHaveBeenCalledOnce()
  view.rerender(<AccountNavigationBridge active={false} openGeneral={openGeneral} />)
  expect(openGeneral).toHaveBeenCalledOnce()
})
