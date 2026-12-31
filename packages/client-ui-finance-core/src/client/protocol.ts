import type {} from '@deepseek-ai/dsh-client-ui-slots/client'
import type { AccountKey } from './locales.ts'

declare module '@deepseek-ai/dsh-client-ui-slots/client' {
  interface LocaleNamespaceMap { 'settings.finance': AccountKey }
  interface SlotMap {
    'settings.budget.item': { kind: 'list', scope: 'root', owner: { close: () => void } }
    'settings.budget.account': { kind: 'single', scope: 'root', owner: Record<never, never> }
    'sidebar.footer.budget': { kind: 'list', scope: 'root', owner: { wide: boolean } }
  }
}
