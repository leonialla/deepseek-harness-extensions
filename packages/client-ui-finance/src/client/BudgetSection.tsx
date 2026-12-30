import type { SnapshotStore } from '@deepseek-ai/dsh-client-store'
import type {} from '@deepseek-ai/dsh-client-ui-settings-models/client'
import type { InjectFace, PropsLocale, PropsRenderSlots, PropsRuntime } from '@deepseek-ai/dsh-client-ui-slots/client'
/** Balance and spending limits grouped as one block at the end of the Models settings page. */
import { useEffect, useId, useRef } from 'react'
import css from './BudgetSection.module.css'

/** Navigation requests that bring this block into view. */
export interface BudgetSectionInjected {
  hooks: { budgetFocus: SnapshotStore<number> }
  /** @returns whether an unconsumed request exists; consuming it clears it. */
  takeBudgetFocus: () => boolean
}

/**
 * Keep balance and rolling limits together, with independent local drafts.
 * @param props - Settings close action, feature slots, focus requests and localized labels.
 * @returns One continuous budget block.
 */
export function BudgetSection(props: Pick<PropsRuntime<'settings.section'>, 'close'>
  & PropsRenderSlots<'settings.budget.item' | 'settings.budget.account'> & PropsLocale<'settings.finance'>
  & InjectFace<BudgetSectionInjected>): import('react').ReactNode {
  const { close, renderSlot, useBudgetFocus, takeBudgetFocus, t } = props

  const root = useRef<HTMLElement | null>(null)
  const titleId = useId()
  const requests = useBudgetFocus(value => value)
  useEffect(() => {
    // The section element is attached before effects run, so a consumed request always has its target.
    if (!takeBudgetFocus())
      return
    root.current?.scrollIntoView({
      block: 'start',
      behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches
        ? 'instant'
        : 'smooth',
    })
  }, [requests, takeBudgetFocus])
  return (
    <section ref={root} className={css.section} aria-labelledby={titleId}>
      <header className={css.heading}>
        <h3 id={titleId}>{t('budget.title')}</h3>
        {renderSlot('settings.budget.account', {})}
      </header>
      <div className={css.panel}>{renderSlot('settings.budget.item', { close }, { only: 'balance' })}</div>
      <div className={css.panel}>{renderSlot('settings.budget.item', { close }, { only: 'spending' })}</div>
    </section>
  )
}
