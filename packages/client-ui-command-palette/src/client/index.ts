import type { Context } from '@deepseek-ai/cordis'
import { createSnapshotStore } from '@deepseek-ai/dsh-client-store'
import { registerPalette } from './registration.tsx'
import { adaptWorkspaceEntry } from './workspace-entry.ts'

/** Install the Loader adapter before waiting on the original workspace's UI services. */
export const inject = [
  'loader',
  'locale',
  'shortcuts',
  'slots',
]

/** Keep the original workspace entry and its configuration, replacing only its search presentation. */
export async function apply(ctx: Context): Promise<void> {
  const requests = createSnapshotStore(0)
  await adaptWorkspaceEntry(ctx, () => {
    requests.set(requests.getSnapshot() + 1)
  }, key => ctx.locale.bind('extensions.commandPalette')(key))
  ctx.inject([
    'locale',
    'slots',
    'sessions',
    'workspaces',
    'uiWorkspace',
  ], scope => registerPalette(scope, requests))
}
