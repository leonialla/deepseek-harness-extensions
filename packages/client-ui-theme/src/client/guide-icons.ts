/** Reuse the SDK's outline artwork on the official sidebar guide's existing icon seats. */
import { ICON_SYMBOLS } from '@deepseek-ai/dsh-client-ui-primitives/client'

const GUIDE = '[data-sidebar-right-guide]'
const ICONS = [
  [`${GUIDE} [data-sidebar-right-guide-entry='terminal']`, 'dsw-icon-terminal-outline-regular'],
  [`${GUIDE} [data-sidebar-right-guide-entry='browser']`, 'dsw-icon-globe-outline-regular'],
  [`${GUIDE} button[aria-haspopup='menu']:not([data-sidebar-right-guide-entry] button)`, 'dsw-icon-apps-add-outline-regular'],
] as const

/** Scoped masks retain the original cards, labels, shell menu and keyboard behavior. */
export const GUIDE_ICONS_CSS = ICONS.map(([entry, symbol]) => {
  const seat = `${entry} > span:first-of-type`
  const artwork = encodeURIComponent(ICON_SYMBOLS[symbol])
  return `
${seat} { color: var(--dsw-alias-label-primary); }
${seat} > svg { display: none; }
${seat}::before {
  content: '';
  display: block;
  flex: none;
  width: 20px;
  height: 20px;
  background: currentColor;
  mask: url("data:image/svg+xml,${artwork}") center / contain no-repeat;
}`
}).join('\n')
