/** Shared UI controls; each consuming feature owns its dictionaries and slot declarations. */
export function apply(): void {}
export { ErrorText, failureCopy } from './failure.tsx'
export { decimalSeparator, displayLocale, formatDecimal } from './locale.ts'
export { NoticeDialog } from './NoticeDialog.tsx'
export type { NoticeDialogCopy } from './NoticeDialog.tsx'
export { PreferenceControlRow } from './PreferenceControlRow.tsx'
export { Select } from './Select.tsx'
export { StatPopover } from './StatPopover.tsx'
export { Switch } from './Switch.tsx'
export { useMobileSheet, useSheetSwipeDismiss } from './useMobileSheet.ts'
