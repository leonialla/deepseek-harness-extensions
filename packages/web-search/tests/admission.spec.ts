import type { AddressInfo } from 'node:net'
import type {} from '../src/admission.ts'
import { createServer } from 'node:http'
import { Context } from '@deepseek-ai/cordis'
import LlmRuntime from '@deepseek-ai/dsh-llm'
import { apply as spending } from '@dsh-extensions/spend-limit'
import { expect, it } from 'vitest'
import { DeepSeekSearchProvider } from '../src/index.ts'

it('admits an actual HTTP search through the shared ledger and refuses oversized calls before dispatch', async () => {
  let calls = 0
  const server = createServer((_request, response) => {
    calls++
    response.setHeader('content-type', 'application/json')
    response.end(JSON.stringify({
      usage: { input_tokens: 12, output_tokens: 4 },
      content: [
        {
          type: 'web_search_tool_result',
          content: [
            { type: 'web_search_result', url: 'https://example.com/evidence', title: 'Evidence' },
          ],
        },
      ],
    }))
  })
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve))
  const ctx = new Context()
  try {
    await ctx.plugin(LlmRuntime)
    await ctx.plugin({ apply: spending }, {
      path: ':memory:',
      pollMs: 50,
      rates: [
        {
          providers: ['deepseek-official'],
          models: ['test-search'],
          input: 0,
          cachedInput: 0,
          cacheWrite: 0,
          output: 0,
          contextTokens: 1,
          maxOutputTokens: 1,
          searchRequest: 1,
        },
      ],
    })
    const baseURL = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
    const recorded: unknown[] = []
    const provider = new DeepSeekSearchProvider(() => ({
      apiKey: 'owned-local-fixture',
      baseURL,
      model: 'test-search',
      maxTokens: 1,
      maxUses: 1,
      apiVersion: '2023-06-01',
      recordRequest: request => recorded.push(request),
      dispatch: async (request, signal, send) => ctx.waterfall('web/deepseek-search-request', request, signal, send),
    }))
    const result = await provider.search({ query: 'owned fixture', maxResults: 5 })
    expect(result.sources[0]?.title).toBe('Evidence')
    expect(calls).toBe(1)
    await ctx.spendLimit.configureWindow({ period: '15m', enabled: true, limit: 0.5 })
    await expect(provider.search({ query: 'must not dispatch', maxResults: 5 })).rejects.toMatchObject({ code: 'SPEND_REQUEST_TOO_LARGE' })
    expect(calls).toBe(1)
    expect(recorded).toHaveLength(2)
  }
  finally {
    await ctx.fiber.dispose()
    await new Promise<void>((resolve, reject) => server.close(error => error
      ? reject(error)
      : resolve()))
  }
})
