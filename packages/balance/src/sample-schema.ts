import { z } from 'zod'

/** Accepted API decimal strings, bounded before numeric chart conversion. */
export const balanceAmount = z.string().max(64).regex(/^-?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/iu).refine(value => Number.isFinite(Number(value)))

/** Schema used at both API and durable history reads. */
export const balanceSample = z.object({
  time: z.number().int().nonnegative(),
  wallets: z.array(z.object({
    currency: z.enum(['CNY', 'USD']),
    toppedUp: balanceAmount,
    granted: balanceAmount,
  }).strict()).max(2),
}).strict()
