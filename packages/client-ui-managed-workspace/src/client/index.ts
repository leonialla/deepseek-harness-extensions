import type { Context } from '@deepseek-ai/cordis'
import type {} from '@deepseek-ai/dsh-api-remotes/client'
import type {} from '@deepseek-ai/dsh-api-session-controller/client'
import type {} from '@deepseek-ai/dsh-api-workspace-controller/client'
import type {} from '@deepseek-ai/dsh-client-locale/client'
import type {} from '@deepseek-ai/dsh-client-ui-layout/client'
import type {} from '@deepseek-ai/dsh-client-ui-renderer/client'
import type {} from '@deepseek-ai/dsh-client-ui-workspace/client'
import type { WorkspaceId } from '@deepseek-ai/dsh-workspace/types'
import type { ManagedWorkspaceKey } from '../types.ts'
import { withRemoteNamespaces } from '@dsh-extensions/core'
import { de, en, es, fr, ja, pt, ru, zh } from '../locales.ts'
import { managedWorkspaceRemote } from '../remote.ts'
import { ManagedSessionLauncher } from './launcher.ts'
import { NewSessionActions } from './NewSessionActions.tsx'

declare module '@deepseek-ai/dsh-client-ui-slots/client' { interface LocaleNamespaceMap { 'extensions.managedWorkspace': ManagedWorkspaceKey } }
export const inject = ['remote']

/** Mount public navigation controls without modifying the native editor or the workspace service. */
export async function apply(ctx: Context): Promise<void> {
  const dispose = await ctx.remote.$mount(managedWorkspaceRemote)
  ctx.effect(() => dispose)
  withRemoteNamespaces(ctx, ['managedWorkspace'], (scope) => {
    scope.effect(() => scope.locale.register('extensions.managedWorkspace', { en, zh, ja, es, fr, de, ru, pt }))
    const t = scope.locale.bind('extensions.managedWorkspace')
    const launcher = new ManagedSessionLauncher({
      ensure: async (signal) => {
        const response = await managedWorkspaceRemote.methods['managedWorkspace/ensure'].invoke(scope.remote, {
          title: t('defaultWorkspace'),
        }, signal)
        if (!response.ok)
          throw response.error
        return response.value
      },
      selection: () => `${scope.layout.panelInfo.getSnapshot().activePanelId ?? ''}:${Object.values(scope.sessions.list.getSnapshot().byId).find(row => (row.retainedBy.mainView ?? 0) > 0)?.id ?? ''}`,
      create: async id => scope.sessions.create({ workspaceId: id, agentPreset: 'standard' }),
      open: id => scope.uiWorkspace.openSession(id),
    })
    scope.effect(() => () => {
      launcher.close()
    })
    scope.effect(() => scope.slots.inject('sidebar.session.action', () => scope.slots.register({
      name: 'sidebar.session.action',
      id: 'managed-session',
      order: -100,
      locale: 'extensions.managedWorkspace',
      inject: () => ({
        start: async () => launcher.start(),
        project: async (id: WorkspaceId) => launcher.project(id),
      }),
    }, NewSessionActions)))
  }, [
    'slots',
    'locale',
    'uiWorkspace',
    'workspaces',
    'sessions',
    'layout',
  ])
}
