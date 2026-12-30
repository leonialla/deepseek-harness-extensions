import type {} from '@deepseek-ai/dsh-client-ui-settings/client'
import type { PropsLocale, PropsStore } from '@deepseek-ai/dsh-client-ui-slots/client'
import type { FontRole } from '../theme-settings.ts'
import type { createFontRowStore } from './settings-store.ts'
/**
 * Font-family preference row rendered inside the font settings group, once
 * per font role: title + role description + a text field holding the
 * comma-separated family list. Blur or Enter normalizes and commits the list;
 * an empty field restores the built-in stack. The field shows the persisted
 * list and resets whenever that list changes.
 */
import { Input } from '@deepseek-ai/dsh-client-ui-primitives/client'
import { PreferenceControlRow } from '@dsh-extensions/ui-compat/client'
import { normalizeFontFamily } from '../theme-settings.ts'
import css from './FontFamilyRow.module.css'

/** Injected business face: the row's font role and its write. */
export interface FontFamilyRowInjected {
  /** Font role this row edits. */
  role: FontRole
  /** Change this role's font list (normalized by the theme service). */
  setFontFamily: (value: string) => void
}

/** Full component props: runtime share + store share + locale seat + injected face. */
export type FontFamilyRowComponentProps
  = Pick<PropsStore<ReturnType<typeof createFontRowStore>>, 'useStore'>
    & PropsLocale<'extensions.theme'> & FontFamilyRowInjected

/**
 * Render one font-family row.
 * @param props - composed slot props.
 * @returns the row element tree.
 */
export function FontFamilyRow(props: FontFamilyRowComponentProps): import('react').ReactNode {
  const { t, role, setFontFamily, useStore } = props

  const value = useStore(s => s.fontFamilies[role])
  const title = t(`fontFamily.${role}.title`)
  const commit = (input: HTMLInputElement): void => {
    input.value = normalizeFontFamily(input.value)
    setFontFamily(input.value)
  }
  return (
    <PreferenceControlRow title={title} layout="responsive">
      <Input
        key={value}
        className={css.field as string}
        defaultValue={value}
        placeholder={t('fontFamily.placeholder')}
        aria-label={title}
        spellCheck={false}
        autoComplete="off"
        onBlur={(event) => {
          commit(event.currentTarget)
        }}
        maxLength={200}
        onKeyDown={(event) => {
          // oxlint-disable-next-line typescript/no-deprecated -- Some IMEs report composition only through keyCode 229.
          if (event.nativeEvent.isComposing || event.nativeEvent.keyCode === 229)
            return
          if (event.key === 'Enter')
            event.currentTarget.blur()
        }}
      />
    </PreferenceControlRow>
  )
}
