import { Context } from '@deepseek-ai/cordis'
import { expect, it, vi } from 'vitest'
import { withRemoteNamespaces } from '../src/remotes.ts'

it.each([':', '.'])('loads and releases the namespace consumer for the %s service names', async (separator) => {
  const ctx = new Context()
  const disposed = vi.fn()
  const mounted = vi.fn((scope: Context) => {
    scope.effect(() => disposed)
  })
  try {
    ctx.provide(`remote${separator}memory`, {})
    const plugin = ctx.plugin({
      apply: (scope: Context) => {
        withRemoteNamespaces(scope, ['memory'], mounted)
      },
    })
    await plugin
    expect(mounted).toHaveBeenCalledTimes(1)
    await plugin.dispose()
    expect(disposed).toHaveBeenCalledTimes(1)
  }
  finally {
    await ctx.fiber.dispose()
  }
})
