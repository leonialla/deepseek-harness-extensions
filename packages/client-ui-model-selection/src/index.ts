/** Independent model-source facts over original settings and launch environment. */
import type { Context } from '@deepseek-ai/cordis'
import type {} from '@deepseek-ai/dsh-launch-environment'
import type {} from '@deepseek-ai/dsh-llm'
import type {} from '@deepseek-ai/dsh-settings'
import type {} from '@deepseek-ai/dsh-typert-registry'
import { Remote, TypertRemoteService } from '@deepseek-ai/dsh-typert-protocol'
import z from '@deepseek-ai/schemastery'
import { z as json } from 'zod'
import { routeContribution } from './remote.ts'

const endpoint = json.object({
  baseURL: json.string().optional(),
})
/** @param value - Effective Messages API URL. @returns Whether the request still targets the official origin. */
export function officialEndpoint(value: string): boolean {
  return new URL(value).origin === 'https://api.deepseek.com'
}
declare module '@deepseek-ai/cordis' { interface Context { extensionModelRoutes: ModelRouteFacts } }

/** Catalog metadata uses the same effective endpoint precedence as the original adapter. */
export default class ModelRouteFacts extends TypertRemoteService {
  static inject = ['llm', 'settings', 'typert']
  static Config = z.object({
    apiSettingsNamespace: z.string().default('llm-deepseek'),
  })

  constructor(ctx: Context, private readonly config: { apiSettingsNamespace: string }) {
    super(ctx, 'extensionModelRoutes')
    ctx.effect(() => ctx.typert.register(routeContribution))
  }

  /** @returns Per-provider custom endpoint flags, excluding addresses and credentials. */
  @Remote('facts')
  facts(): Record<string, boolean> {
    const configured = this.ctx.settings.describe({ redactSecrets: true }).find(row => row.ns === this.config.apiSettingsNamespace)
    const settings = endpoint.parse(configured?.value ?? {})
    const url = settings.baseURL ?? this.ctx.get('launchEnvironment')?.get('DEEPSEEK_BASE_URL')?.value ?? 'https://api.deepseek.com/anthropic'
    return Object.fromEntries(this.ctx.llm.listProviders().map(provider => [
      provider.id,
      provider.id === 'deepseek-official'
        ? !officialEndpoint(url)
        : provider.id !== 'deepseek-account',
    ]))
  }
}
