/** Boolean route facts cross the wire without endpoint URLs or credentials. */
import type { TypertRemoteInfo, TypertRemoteMethod } from '@deepseek-ai/dsh-typert-protocol'
import { createTypertRemoteInfo } from '@deepseek-ai/dsh-typert-protocol/remote-info'
import { z } from 'zod'
/** Strict owned descriptor for original-provider endpoint classification. */
export const routeRemote = createTypertRemoteInfo({
  package: '@dsh-extensions/client-ui-model-selection',
  methods: {
    'extensionModelRoutes/facts': {
      service: 'extensionModelRoutes',
      invocation: { kind: 'direct' },
      parameters: [],
      result: {
        mode: 'strict',
        typeSymbol: '@dsh-extensions/client-ui-model-selection#RouteFacts',
        create: () => z.record(z.string(), z.boolean()),
      },
    },
  },
}, z) as TypertRemoteInfo<{ readonly 'extensionModelRoutes/facts': TypertRemoteMethod<Record<never, never>, Record<string, boolean>> }>
/** Host reflection data for the route fact reader. */
export const routeContribution = {
  package: routeRemote.package,
  face: 'host' as const,
  schemas: [],
  model: { services: [], events: [], objects: [] },
  invocations: routeRemote.descriptors,
}
