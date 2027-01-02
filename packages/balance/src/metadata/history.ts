/** Explicit extension contract for indexed local history; independent from provider queries. */
import type { TypertRemoteSpec } from '@deepseek-ai/dsh-typert-protocol'
import { z } from 'zod'
import { balanceSample } from '../sample-schema.ts'

const client = () => z.object({ version: z.string(), locale: z.string(), timezoneOffsetSeconds: z.number() })
const timestamp = () => z.number()
const result = () => z.object({
  samples: z.array(balanceSample),
  sampleCount: z.number(),
  historyRevision: z.number(),
  audit: z.object({ start: z.number(), end: z.number(), debits: z.number(), unit: z.number() }).optional(),
})

export const historyMethod = {
  'balanceHistory/query': {
    invocation: { kind: 'direct' },
    service: 'uncensoredBalanceHistory',
    parameters: [
      { name: 'client', source: 'json', codec: { mode: 'strict', typeSymbol: '@deepseek-ai/dsh-deepseek-account/types#AccountClientMetadata', create: client }, strictCodec: { mode: 'strict', typeSymbol: '@deepseek-ai/dsh-deepseek-account/types#AccountClientMetadata', create: () => client().strict() } },
      ...(['from', 'to'] as const).map(name => ({ name, source: 'json' as const, codec: { mode: 'strict' as const, typeSymbol: 'number', create: timestamp }, strictCodec: { mode: 'strict' as const, typeSymbol: 'number', create: timestamp } })),
    ],
    result: { mode: 'strict', typeSymbol: '@dsh-extensions/balance/types#BalanceRangeSnapshot', create: result },
  },
} satisfies TypertRemoteSpec['methods']
