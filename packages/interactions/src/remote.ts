import type { SessionId } from '@deepseek-ai/dsh-session/types'
/** Owned codecs shared by the Host registration and Client mount. @module */
import type { TypertRemoteInfo, TypertRemoteMethod } from '@deepseek-ai/dsh-typert-protocol'
import type { InteractionRequest, InteractionResult } from './types.ts'
import { brandString } from '@deepseek-ai/dsh-brand'
import { createTypertRemoteInfo } from '@deepseek-ai/dsh-typert-protocol/remote-info'
import { z } from 'zod'
import { interactionLocales } from './prediction-language.ts'

const sessionId = z.string().min(1).transform(brandString<SessionId>)
const requestSchema = z.discriminatedUnion('kind', [
  z.strictObject({
    sessionId,
    kind: z.literal('side'),
  }),
  z.strictObject({
    sessionId,
    kind: z.literal('btw'),
  }),
  z.strictObject({
    sessionId,
    kind: z.literal('close-btw'),
  }),
  z.strictObject({
    sessionId,
    kind: z.literal('reset'),
    cause: z.enum(['manual', 'close']),
  }),
  z.strictObject({
    sessionId,
    kind: z.literal('predict'),
    draft: z.string(),
    revision: z.number().int().nonnegative(),
    locale: z.enum(interactionLocales),
    afterTurnSeq: z.number().int().nonnegative().exactOptional(),
  }),
])
const resultSchema = z.strictObject({
  sessionId,
  suggestion: z.string().exactOptional(),
  revision: z.number().int().nonnegative().exactOptional(),
})
const codec = {
  mode: 'strict' as const,
  typeSymbol: '@dsh-extensions/interactions/types#InteractionRequest',
  create: () => requestSchema,
}
/** Explicit Remote descriptor; request and response parsers are exercised by integration tests. */
export const interactionsRemote = createTypertRemoteInfo({
  package: '@dsh-extensions/interactions',
  methods: {
    'interactions/execute': {
      service: 'interactions',
      invocation: { kind: 'direct' },
      cancellation: { parameter: 'signal' },
      parameters: [
        {
          name: 'request',
          source: 'json',
          codec,
          strictCodec: codec,
        },
      ],
      result: {
        mode: 'strict',
        typeSymbol: '@dsh-extensions/interactions/types#InteractionResult',
        create: () => resultSchema,
      },
    },
  },
}, z) as TypertRemoteInfo<{ readonly 'interactions/execute': TypertRemoteMethod<{ readonly request: InteractionRequest }, InteractionResult> }>
/** Host reflection registration, without compiler or kernel patches. */
export const interactionContribution = {
  package: interactionsRemote.package,
  face: 'host' as const,
  schemas: [],
  model: { services: [], events: [], objects: [] },
  invocations: interactionsRemote.descriptors,
}
