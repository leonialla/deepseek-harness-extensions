/** Public catalog facts plus the extension's endpoint classification. */
import type { ModelCatalog as NativeCatalog, ModelProviderGroup as NativeGroup } from '@deepseek-ai/dsh-api-settings-controller/types'

export interface ModelProviderGroup extends NativeGroup { readonly customEndpoint?: true }
export type ModelCatalog = Omit<NativeCatalog, 'groups'> & { readonly groups: readonly ModelProviderGroup[] }
