/** Wire descriptor for mode changes through public Session and preset services. */
import type { SessionId } from '@deepseek-ai/dsh-session/types'
import type { TypertRemoteInfo, TypertRemoteMethod } from '@deepseek-ai/dsh-typert-protocol'
import { brandString } from '@deepseek-ai/dsh-brand'
import { createTypertRemoteInfo } from '@deepseek-ai/dsh-typert-protocol/remote-info'
import { z } from 'zod'

const result = z.strictObject({
  id: z.string().min(1),
})
const id = {
  mode: 'strict' as const,
  typeSymbol: 'string',
  create: () => z.string().min(1),
}
const session = {
  mode: 'strict' as const,
  typeSymbol: '@deepseek-ai/dsh-session#SessionId',
  create: () => z.string().min(1).transform(brandString<SessionId>),
}
/** Strict request and result codecs used by both process faces. */
export const modeRemote = createTypertRemoteInfo({
  package: '@dsh-extensions/client-ui-agent-preset',
  methods: {
    'extensionModes/change': {
      service: 'extensionModes',
      invocation: { kind: 'direct' },
      cancellation: { parameter: 'signal' },
      parameters: [
        {
          name: 'sessionId',
          source: 'json',
          codec: session,
          strictCodec: session,
        },
        {
          name: 'id',
          source: 'json',
          codec: id,
          strictCodec: id,
        },
      ],
      result: {
        mode: 'strict',
        typeSymbol: '@dsh-extensions/client-ui-agent-preset#ModeSelectionResult',
        create: () => result,
      },
    },
  },
}, z) as TypertRemoteInfo<{ readonly 'extensionModes/change': TypertRemoteMethod<{ readonly sessionId: SessionId, readonly id: string }, { readonly id: string }> }>
/** Reflection records registered by the Host owner. */
export const modeContribution = {
  package: modeRemote.package,
  face: 'host' as const,
  schemas: [],
  model: { services: [], events: [], objects: [] },
  invocations: modeRemote.descriptors,
}
