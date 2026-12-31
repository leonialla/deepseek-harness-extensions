import type { UserConfig } from 'tsdown'
import type { ExtensionBuildOptions } from './types.ts'
import { resolve } from 'node:path'
import { assertIsolatedRepository } from '../../../scripts/isolation-context.ts'

export type { ExtensionBuildOptions, ExtensionPlatform } from './types.ts'

/**
 * Build ESM extensions with declarations while preserving Harness and workspace imports.
 * @param options - Package entry points, runtime, output path and static resources.
 * @returns A tsdown production configuration.
 */
export function extensionConfig(options: ExtensionBuildOptions = {}): UserConfig {
  assertIsolatedRepository(resolve(import.meta.dirname, '../../..'))
  const platform = options.platform ?? 'node'
  return {
    entry: options.entry ?? { index: 'src/index.ts' },
    platform,
    target: platform === 'node'
      ? 'node24'
      : 'es2022',
    format: ['esm'],
    outDir: options.outDir ?? 'dist',
    outExtensions: () => ({ js: '.js', dts: '.d.ts' }),
    dts: true,
    sourcemap: true,
    clean: true,
    deps: {
      neverBundle: [/^@deepseek-ai\//, /^@dsh-extensions\//, /^react(?:-dom)?(?:\/|$)/],
    },
    ...(options.copy === undefined
      ? {}
      : { copy: options.copy }),
  }
}
