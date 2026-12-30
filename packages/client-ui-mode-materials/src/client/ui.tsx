import type { DossierProblem } from '@dsh-extensions/api-mode-dossiers/types'
/** Small presentational pieces shared by the three mode-materials panels. */

import type { ReactNode } from 'react'
import type { MaterialsFailure } from './contract.ts'
import type { ModeMaterialsKey } from './locales.ts'
import { Button, Modal } from '@deepseek-ai/dsh-client-ui-primitives/client'
import { ErrorText } from '@dsh-extensions/ui-compat/client'
import css from './ModeMaterials.module.css'

/** Localized-text function these panels receive through the locale seat. */
export type Translate = (key: ModeMaterialsKey, vars?: Record<string, string | number>) => string

/** One labelled control in a panel or dialog. */
export function Field({ label, hint, children }: {
  readonly label: string
  readonly hint?: string | undefined
  readonly children: ReactNode
}): ReactNode {
  // The hint stays outside the label so it never joins the control's accessible name.
  return (
    <div className={css.field}>
      <label className={css.fieldRow}>
        <span className={css.fieldLabel}>{label}</span>
        {children}
      </label>
      {hint === undefined
        ? null
        : <span className={css.fieldHint}>{hint}</span>}
    </div>
  )
}

/** A reported storage condition, localized by its code. */
export function ProblemNote({ problem, t }: { readonly problem: DossierProblem, readonly t: Translate }): ReactNode {
  return (
    <p className={css.problem} role="alert">
      <ErrorText error={problem.detail} summary={t(`problem.${problem.code}`)} />
    </p>
  )
}

const failureKeys = {
  'mode-dossier/no-workspace': 'problem.no-workspace',
  'mode-dossier/workspace-missing': 'problem.workspace-missing',
  'mode-dossier/unreadable': 'problem.unreadable',
  'mode-dossier/corrupt': 'problem.corrupt',
  'mode-dossier/unsupported-version': 'problem.unsupported-version',
  'mode-dossier/already-exists': 'problem.already-exists',
  'mode-dossier/mismatch': 'problem.mismatch',
  'mode-dossier/referenced': 'problem.referenced',
} as const satisfies Record<string, ModeMaterialsKey>

function failureKey(code: string): ModeMaterialsKey | undefined {
  return Object.hasOwn(failureKeys, code)
    ? failureKeys[code as keyof typeof failureKeys]
    : undefined
}

/** A failed operation, with the conflict case called out as its own state. */
export function FailureNote({ failure, t, onRetry }: {
  readonly failure: MaterialsFailure
  readonly t: Translate
  readonly onRetry?: (() => void) | undefined
}): ReactNode {
  const conflict = failure.code === 'mode-dossier/conflict'
  return (
    <div className={conflict ? css.conflict : css.error} role="alert">
      <p className={css.failureHead}>
        {conflict
          ? t('conflict')
          : (
              <ErrorText
                error={failure}
                summary={failureKey(failure.code) === undefined
                  ? undefined
                  : t(failureKey(failure.code)!)}
              />
            )}
      </p>
      {conflict
        ? <p className={css.failureBody}>{t('conflictHint')}</p>
        : null}
      {onRetry === undefined
        ? null
        : <Button variant="outline" size="sm" onClick={onRetry}>{t('reload')}</Button>}
    </div>
  )
}

/** One modal frame with a Cancel/Confirm footer. */
export function FormModal({ open, title, children, confirmLabel, cancelLabel, busy, confirmDisabled, onConfirm, onClose, className }: {
  readonly open: boolean
  readonly title: string
  readonly children: ReactNode
  readonly confirmLabel: string
  readonly cancelLabel: string
  readonly busy: boolean
  readonly confirmDisabled: boolean
  readonly onConfirm: () => void
  readonly onClose: () => void
  /** Optional dialog width class; the default width fits a short form. */
  readonly className?: string | undefined
}): ReactNode {
  return (
    <Modal
      open={open}
      onClose={busy
        ? () => {}
        : onClose}
      closeLabel={cancelLabel}
      title={title}
      className={className === undefined
        ? css.dialog as string
        : `${css.dialog} ${className}`}
      footer={(
        <>
          <Button variant="outline" onClick={onClose} disabled={busy}>{cancelLabel}</Button>
          <Button variant="primary" onClick={onConfirm} disabled={busy || confirmDisabled}>
            {confirmLabel}
          </Button>
        </>
      )}
    >
      {children}
    </Modal>
  )
}
