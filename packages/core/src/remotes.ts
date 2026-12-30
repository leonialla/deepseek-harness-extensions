/** Register namespace consumers against the public service names of both qualified Harness versions. @module */
import type { Context } from '@deepseek-ai/cordis'
/** @param ctx - Consumer owner after its Remote contribution mounts. @param namespaces - Required namespaces. @param apply - Scoped registrations. @param dependencies - Other required services. */
export function withRemoteNamespaces(ctx: Context, namespaces: readonly string[], apply: (scope: Context) => void | Promise<void>, dependencies: readonly string[] = []): void {
  // Cordis 4.3 normalizes these legacy names; Cordis 4.2 supplies them directly.
  ctx.inject([
    ...namespaces.map(name => `remote.${name}`),
    ...dependencies,
  ], async scope => apply(scope))
}
