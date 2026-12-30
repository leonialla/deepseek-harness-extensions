/** Compact font and weight selectors with opt-in OpenType controls. */
import type { PropsLocale } from '@deepseek-ai/dsh-client-ui-slots/client'
import type { FontFamilyRowComponentProps } from './FontFamilyRow.tsx'
import type { TypographyRowsInjected } from './TypographyRows.tsx'
import { IconChevronDownOutlineRegular } from '@deepseek-ai/dsh-client-ui-primitives/client'
import { PreferenceControlRow, Select } from '@dsh-extensions/ui-compat/client'
import { useId, useState } from 'react'
import { normalizeFontFamily } from '../theme-settings.ts'
import { FontFamilyRow } from './FontFamilyRow.tsx'
import css from './FontOptionsRow.module.css'
import { TypographyRows } from './TypographyRows.tsx'

type FontOptionsProps = Pick<FontFamilyRowComponentProps, 'useStore' | 'role' | 't'> & PropsLocale<'extensions.theme'> & TypographyRowsInjected & {
  role: 'code' | 'terminal'
  setFontFamily: (value: string) => void
}

const WEIGHTS = [
  100,
  200,
  300,
  400,
  500,
  600,
  700,
  800,
  900,
] as const

/** Render the family and weight together; advanced controls stay collapsed until requested. */
export function FontOptionsRow(props: FontOptionsProps): import('react').ReactNode {
  const { t, role, useStore, setFontFamily, setFontWeight } = props
  const family = useStore(s => s.fontFamilies[role])
  const families = useStore(s => s.fontFamilyOptions)
  const weight = useStore(s => role === 'code'
    ? s.typography.codeFontWeight
    : s.typography.terminalFontWeight)
  const [open, setOpen] = useState(false)
  const [customFamily, setCustomFamily] = useState(false)
  const [customWeight, setCustomWeight] = useState(false)
  const id = useId()
  const numericWeight = weight === 'normal'
    ? 400
    : weight === 'bold'
      ? 700
      : weight
  const familyOptions = [
    {
      value: '',
      label: t('fontFamily.placeholder'),
    },
    ...families.map(name => ({
      value: normalizeFontFamily(name),
      label: name,
    })),
  ]
  if (family !== '' && !familyOptions.some(option => option.value === family)) {
    familyOptions.push({
      value: family,
      label: family.replaceAll('"', ''),
    })
  }
  familyOptions.push({
    value: ':custom:',
    label: t('font.custom'),
  })
  const weights = WEIGHTS.map(value => ({
    value: String(value),
    label: t(`font.weight.${value}`),
  }))
  if (!weights.some(option => option.value === String(numericWeight))) {
    weights.push({
      value: String(numericWeight),
      label: String(numericWeight),
    })
  }
  weights.push({
    value: ':custom:',
    label: t('font.custom'),
  })
  return (
    <>
      <PreferenceControlRow title={t(`fontFamily.${role}.title`)} layout="responsive">
        <div className={css.controls}>
          <Select
            className={css.family}
            label={t(`fontFamily.${role}.title`)}
            value={family}
            options={familyOptions}
            onChange={(value) => {
              if (value === ':custom:') {
                setCustomFamily(true)
                setOpen(true)
              }
              else {
                setFontFamily(value)
              }
            }}
          />
          <Select
            className={css.weight}
            label={t(`fontWeight.${role}.title`)}
            value={String(numericWeight)}
            options={weights}
            onChange={(value) => {
              if (value === ':custom:') {
                setCustomWeight(true)
                setOpen(true)
              }
              else {
                setFontWeight(role, Number(value))
              }
            }}
          />
          <button className={css.expander} type="button" aria-label={t(`fontLigatures.${role}.title`)} title={t(`fontLigatures.${role}.title`)} aria-expanded={open} aria-controls={id} onClick={() => { setOpen(value => !value) }}>
            <IconChevronDownOutlineRegular size={12} />
          </button>
        </div>
      </PreferenceControlRow>
      {open && (
        <div id={id} className={css.advanced}>
          {customFamily && <FontFamilyRow {...props} />}
          <TypographyRows {...props} showWeight={customWeight} />
        </div>
      )}
    </>
  )
}
