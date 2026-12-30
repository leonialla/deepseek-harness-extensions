/** Wide document workspace retaining the SDK modal's focus, Escape and platform clearance. */
import type { ReactNode } from 'react'
import type { Translate } from './ui.tsx'
import { Button, IconCloseOutlineRegular, Modal } from '@deepseek-ai/dsh-client-ui-primitives/client'
import { useState } from 'react'
import css from './DocumentModal.module.css'

/** A document editor or reader with fixed actions and an explicit dirty-close decision. */
export function DocumentModal({ open, title, children, t, busy = false, dirty = false, confirmLabel, confirmDisabled, onConfirm, onClose }: {
  readonly open: boolean
  readonly title: string
  readonly children: ReactNode
  readonly t: Translate
  readonly busy?: boolean
  readonly dirty?: boolean
  readonly confirmLabel?: string
  readonly confirmDisabled?: boolean
  readonly onConfirm?: () => void
  readonly onClose: () => void
}): ReactNode {
  const [discarding, setDiscarding] = useState(false)
  const requestClose = (): void => {
    if (busy)
      return
    if (dirty)
      setDiscarding(true)
    else
      onClose()
  }
  return (
    <>
      <Modal open={open} onClose={requestClose} title={title} headless className={css.dialog as string}>
        <header className={css.header}>
          <h2 className={css.title}>{title}</h2>
          <button type="button" className={css.close} aria-label={t('close')} disabled={busy} onClick={requestClose}>
            <IconCloseOutlineRegular size={16} />
          </button>
        </header>
        <div className={css.content}>{children}</div>
        <footer className={css.footer}>
          <Button variant="outline" disabled={busy} onClick={requestClose}>
            {t(onConfirm === undefined
              ? 'close'
              : 'cancel')}
          </Button>
          {onConfirm === undefined
            ? null
            : <Button variant="primary" disabled={busy || confirmDisabled} onClick={onConfirm}>{confirmLabel}</Button>}
        </footer>
      </Modal>
      <Modal
        open={open && discarding}
        title={t('writing.discardTitle')}
        closeLabel={t('close')}
        onClose={() => { setDiscarding(false) }}
        footer={(
          <>
            <Button variant="outline" onClick={() => { setDiscarding(false) }}>{t('writing.keepEditing')}</Button>
            <Button
              variant="primary"
              onClick={() => {
                setDiscarding(false)
                onClose()
              }}
            >
              {t('writing.discard')}
            </Button>
          </>
        )}
      >
        {t('writing.discardHint')}
      </Modal>
    </>
  )
}
