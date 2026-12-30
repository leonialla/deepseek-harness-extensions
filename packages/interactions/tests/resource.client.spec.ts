import { SessionId } from '@deepseek-ai/dsh-session'
import { expect, it } from 'vitest'
import { extensionInteractionsAddress, extensionInteractionsResourceProvider, parseInteractionAddress } from '../src/client/resource.ts'

it('registers the URL-normalized protocol and preserves case in the opaque Session identity', () => {
  const id = SessionId('Session-MixedCase')
  const address = extensionInteractionsAddress(id)
  const provider = extensionInteractionsResourceProvider({
    retain: () => {
      throw new Error('This check does not retain a Session')
    },
  }, {
    binding: () => {
      throw new Error('This check does not open a Conversation')
    },
  })
  expect(provider.protocol).toBe(new URL(address).hostname)
  expect(parseInteractionAddress(new URL(address).href)).toBe(id)
  expect(parseInteractionAddress(address.replace('extensioninteractions', 'extensionInteractions'))).toBe(id)
})
