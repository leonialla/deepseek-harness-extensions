/**
 * Security-proxy settings surface: registration of the Modes-section area, the
 * proxy-off reminder, and the Remote port the controller drives.
 */
import type { Context } from '@deepseek-ai/cordis'
import type {} from '@deepseek-ai/dsh-api-remotes/client'
import type {} from '@deepseek-ai/dsh-client-locale/client'
import type {} from '@deepseek-ai/dsh-client-ui-agent-preset/client'
import type {} from '@deepseek-ai/dsh-client-ui-file-actions/client'
import type {} from '@deepseek-ai/dsh-client-ui-layout/client'
import type {} from '@deepseek-ai/dsh-client-ui-renderer/client'
import type {} from '@deepseek-ai/dsh-client-ui-settings/client'
import type { RemoteResult } from '@deepseek-ai/dsh-typert-protocol'
import type {} from '@dsh-extensions/client-ui-agent-preset/client'
import type { SecurityProxyPort } from './controller.ts'
import type { SecurityProxyKey } from './locales.ts'
import type { SecurityProxyInjected } from './SecurityProxySection.tsx'
import { withRemoteNamespaces } from '@dsh-extensions/core'
import remote from '@dsh-extensions/security-proxy-local/remote'
import { SecurityProxyController } from './controller.ts'
import { de, en, es, fr, ja, pt, ru, zh } from './locales.ts'
import { SecurityProxyBanner } from './SecurityProxyBanner.tsx'
import { SecurityProxySection } from './SecurityProxySection.tsx'

export type { SecurityProxyViewState } from './controller.ts'
export type { SecurityProxyKey } from './locales.ts'
export type { SecurityProxyInjected } from './SecurityProxySection.tsx'

declare module '@deepseek-ai/dsh-client-ui-slots/client' {
  interface LocaleNamespaceMap { 'settings.securityProxy': SecurityProxyKey }
}

/** Services required by this surface. */
export const inject = ['slots', 'locale', 'remote']

/** Unwrap one Remote answer or throw its typed failure. */
async function unwrap<T>(request: Promise<RemoteResult<T>>): Promise<T> {
  const result = await request
  if (!result.ok)
    throw result.error
  return result.value
}

/**
 * Register the security-proxy settings area and its reminder.
 * @param ctx - client plugin context.
 */
export async function apply(ctx: Context): Promise<void> {
  const unmount = await ctx.remote.$mount(remote)
  ctx.effect(() => unmount)
  ctx.effect(() => ctx.locale.register('settings.securityProxy', { en, zh, ja, es, fr, de, ru, pt }), 'security-proxy: dictionaries')

  withRemoteNamespaces(ctx, ['securityProxy'], (scope) => {
    const port: SecurityProxyPort = {
      get: async () => unwrap(scope.remote.securityProxy.get()),
      configure: async patch => unwrap(scope.remote.securityProxy.configure(patch)),
      setPassword: async password => unwrap(scope.remote.securityProxy.setPassword(password)),
      test: async () => unwrap(scope.remote.securityProxy.test()),
      list: async query => unwrap(scope.remote.securityProxy.list(query)),
      detail: async id => unwrap(scope.remote.securityProxy.detail(id)),
      exportCapture: async query => unwrap(scope.remote.securityProxy.exportCapture(query)),
      clear: async () => unwrap(scope.remote.securityProxy.clear()),
      pause: async paused => unwrap(scope.remote.securityProxy.pause(paused)),
    }
    const controller = new SecurityProxyController(port)
    scope.on('connection/reset', () => {
      controller.reset()
    })
    scope.effect(() => async () => controller.dispose(), 'security-proxy: settings requests')
    controller.load()
    const sectionInject = (): SecurityProxyInjected => ({
      hooks: { securityProxy: controller.state },
      load: controller.load,
      refreshFlows: controller.refreshFlows,
      configure: controller.configure,
      setPassword: controller.setPassword,
      test: controller.test,
      pause: controller.setPaused,
      clear: controller.clear,
      exportCapture: async () => controller.exportCapture(async (data) => {
        const mediaType = 'application/json;charset=utf-8'
        const blob = new Blob([`${JSON.stringify(data)}\n`], { type: mediaType })
        await scope.fileActions.save({
          url: 'dshu-security-proxy:capture-export',
          mediaType,
          name: `dshu-traffic-${new Date(data.exportedAt).toISOString().replace(/[:.]/gu, '-')}.json`,
          read: async (signal) => {
            signal.throwIfAborted()
            return Promise.resolve(blob)
          },
        }, 'download')
      }),
      openFlow: controller.openFlow,
      closeFlow: controller.closeFlow,
      setFilter: controller.setFilter,
      dismissFeedback: controller.dismiss,
    })
    scope.slots.inject('settings.mode.materials', () => scope.slots.register({
      name: 'settings.mode.materials',
      id: 'security-proxy',
      order: 20,
      locale: 'settings.securityProxy',
      inject: sectionInject,
    }, SecurityProxySection))
    scope.slots.inject('conversation.mode.notice', () => scope.slots.register({
      name: 'conversation.mode.notice',
      id: 'security-proxy',
      locale: 'settings.securityProxy',
      inject: () => ({
        hooks: { securityProxy: controller.state },
        load: controller.load,
        configure: controller.configure,
      }),
    }, SecurityProxyBanner))
  }, ['fileActions'])
}
