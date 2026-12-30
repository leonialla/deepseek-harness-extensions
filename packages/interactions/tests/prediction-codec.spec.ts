import { SessionId } from '@deepseek-ai/dsh-session'
import { expect, it } from 'vitest'
import { interactionLocales } from '../src/prediction-language.ts'
import { interactionsRemote } from '../src/remote.ts'

const codec = interactionsRemote.methods['interactions/execute'].input({ strict: true }).create()
it.each(interactionLocales)('accepts %s through the actual strict RPC input codec', (locale) => {
  const request = {
    kind: 'predict',
    sessionId: SessionId('locale-codec'),
    draft: '…',
    revision: 1,
    locale,
  }
  expect(codec.parse(JSON.parse(JSON.stringify({ request })))).toEqual({ request })
})
it('rejects an unsupported wire language instead of silently replacing it', () => {
  expect(() => codec.parse({
    request: {
      kind: 'predict',
      sessionId: 'locale-codec',
      draft: '…',
      revision: 1,
      locale: 'unknown',
    },
  })).toThrow()
})
