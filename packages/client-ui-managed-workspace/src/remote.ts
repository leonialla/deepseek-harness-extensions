import type { TypertRemoteInfo, TypertRemoteMethod } from '@deepseek-ai/dsh-typert-protocol'
import type { WorkspaceId } from '@deepseek-ai/dsh-workspace/types'
import type { ManagedWorkspaceResult } from './types.ts'
import { createTypertRemoteInfo } from '@deepseek-ai/dsh-typert-protocol/remote-info'
import { z } from 'zod'

declare module '@deepseek-ai/dsh-typert-protocol' {
  interface TypertRemoteMap {
    'managedWorkspace/ensure': (title: string, signal: AbortSignal) => Promise<ManagedWorkspaceResult>
    'managedWorkspace/location': () => Promise<string>
  }
}

const titleCodec = {
  mode: 'strict' as const,
  typeSymbol: 'string',
  create: () => z.string().trim().min(1).max(80),
}

/** Explicit public Remote contract, shared by both halves of the plugin. */
export const managedWorkspaceRemote = createTypertRemoteInfo({
  package: '@dsh-extensions/client-ui-managed-workspace',
  methods: {
    'managedWorkspace/location': {
      service: 'managedWorkspace',
      invocation: { kind: 'direct' },
      parameters: [],
      result: {
        mode: 'strict',
        typeSymbol: 'string',
        create: () => z.string().min(1),
      },
    },
    'managedWorkspace/ensure': {
      service: 'managedWorkspace',
      invocation: { kind: 'direct' },
      cancellation: { parameter: 'signal' },
      parameters: [
        {
          name: 'title',
          source: 'json',
          codec: titleCodec,
          strictCodec: titleCodec,
        },
      ],
      result: {
        mode: 'strict',
        typeSymbol: '@dsh-extensions/client-ui-managed-workspace/types#ManagedWorkspaceResult',
        create: () => z.strictObject({
          workspaceId: z.string().min(1).transform(id => id as WorkspaceId),
          path: z.string().min(1),
        }),
      },
    },
  },
}, z) as TypertRemoteInfo<{
  readonly 'managedWorkspace/ensure': TypertRemoteMethod<{ readonly title: string }, ManagedWorkspaceResult>
  readonly 'managedWorkspace/location': TypertRemoteMethod<Record<string, never>, string>
}>

export const managedWorkspaceContribution = {
  package: managedWorkspaceRemote.package,
  face: 'host' as const,
  schemas: [],
  model: { services: [], events: [], objects: [] },
  invocations: managedWorkspaceRemote.descriptors,
}
