/** Code and terminal weight, ligature and character-variant controls. */
import type { PropsLocale, PropsStore } from '@deepseek-ai/dsh-client-ui-slots/client'
import type { FontLigatures, FontWeight } from '../types.ts'
import type { createFontRowStore } from './settings-store.ts'
import { Input } from '@deepseek-ai/dsh-client-ui-primitives/client'
import { PreferenceControlRow } from '@dsh-extensions/ui-compat/client'
import { useId, useState } from 'react'
import { parseFontLigatures, parseFontWeight } from '../typography.ts'
import css from './FontFamilyRow.module.css'

/** Persisted typography writes owned by the theme service. */
export interface TypographyRowsInjected {
  setFontWeight: (role: 'code' | 'terminal', value: FontWeight) => void
  setFontLigatures: (role: 'code' | 'terminal', value: FontLigatures) => void
}

interface TypographyFieldProps {
  value: FontWeight | FontLigatures
  title: string
  description?: string
  error: string
  commit: (value: string) => boolean
}

/** Render a draft field without discarding invalid input or accepted external updates. */
function TypographyField({ value, title, description, error, commit }: TypographyFieldProps): import('react').ReactNode {
  const [validation, setValidation] = useState({ value, invalid: false })
  if (validation.value !== value)
    setValidation({ value, invalid: false })
  const invalid = validation.value === value && validation.invalid
  const errorId = useId()
  return (
    <PreferenceControlRow title={title} description={description} layout="responsive">
      <div className={css.field}>
        <Input
          key={String(value)}
          className={css.field as string}
          defaultValue={String(value)}
          aria-label={title}
          aria-invalid={invalid || undefined}
          aria-describedby={invalid ? errorId : undefined}
          spellCheck={false}
          autoComplete="off"
          onChange={() => { setValidation({ value, invalid: false }) }}
          onBlur={(event) => { setValidation({ value, invalid: !commit(event.currentTarget.value) }) }}
          onKeyDown={(event) => {
            if (event.nativeEvent.isComposing || event.nativeEvent.keyCode === 229)
              return
            if (event.key === 'Enter')
              event.currentTarget.blur()
          }}
        />
        <span id={errorId} className={css.error} role={invalid ? 'alert' : undefined}>{invalid ? error : null}</span>
      </div>
    </PreferenceControlRow>
  )
}

/** Render localized typography fields for one font role. */
export function TypographyRows({ t, role, useStore, setFontWeight, setFontLigatures, showWeight = false }:
  Pick<PropsStore<ReturnType<typeof createFontRowStore>>, 'useStore'> & PropsLocale<'extensions.theme'> & TypographyRowsInjected & { role: 'code' | 'terminal', showWeight?: boolean }): import('react').ReactNode {
  const weight = useStore(s => role === 'code'
    ? s.typography.codeFontWeight
    : s.typography.terminalFontWeight)
  const ligatures = useStore(s => role === 'code'
    ? s.typography.codeFontLigatures
    : s.typography.terminalFontLigatures)
  return (
    <>
      {showWeight && (
        <TypographyField
          value={weight}
          title={t(`fontWeight.${role}.title`)}
          error={t('fontWeight.invalid')}
          commit={(text) => {
            const parsed = parseFontWeight(text)
            if (parsed === undefined)
              return false
            setFontWeight(role, parsed)
            return true
          }}
        />
      )}
      <TypographyField
        value={ligatures}
        title={t(`fontLigatures.${role}.title`)}
        error={t('fontLigatures.invalid')}
        commit={(text) => {
          const parsed = parseFontLigatures(text)
          if (parsed === undefined)
            return false
          setFontLigatures(role, parsed)
          return true
        }}
      />
    </>
  )
}
