/** Shared finance presentation API; the finance plugin owns composition. */
import './protocol.ts'

export function apply(): void {}
export { ExpenseIcon, LimitIcon } from './BudgetIcons.tsx'
export { costsDe, costsEn, costsEs, costsFr, costsJa, costsPt, costsRu, costsZh } from './cost-locales.ts'
export { de, en, es, fr, ja, pt, ru, zh } from './locales.ts'
export { type RangeWindow, shiftRangeWindow } from './range-window.ts'
export { default as rangeStyles } from './Range.module.css'
