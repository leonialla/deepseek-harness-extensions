import { defineConfig } from 'vitest/config'
import { assertIsolatedRepository } from './scripts/isolation-context.ts'
import { harnessClientSources } from './tooling/testing/client-resolver.ts'

assertIsolatedRepository(import.meta.dirname)

export default defineConfig({
  test: {
    projects: [
      {
        test: {
          name: 'unit',
          environment: 'node',
          include: ['tooling/**/*.test.ts', 'packages/**/*.test.ts', 'scripts/**/*.test.ts'],
        },
      },
      {
        resolve: {
          conditions: ['development'],
        },
        test: {
          name: 'host',
          environment: 'node',
          include: ['packages/*/tests/**/*.spec.ts'],
          exclude: ['**/*.client.spec.ts', '**/*.e2e.ts'],
          testTimeout: 30_000,
          hookTimeout: 30_000,
        },
      },
      {
        plugins: [
          harnessClientSources(),
        ],
        resolve: {
          conditions: ['development'],
        },
        test: {
          server: {
            deps: {
              inline: [/@deepseek-ai\//],
            },
          },
          name: 'client',
          environment: 'jsdom',
          include: ['packages/*/tests/**/*.client.spec.ts', 'packages/*/tests/**/*.client.spec.tsx'],
          testTimeout: 30000,
        },
      },
      {
        resolve: {
          conditions: ['development'],
        },
        test: {
          name: 'native',
          environment: 'node',
          include: ['packages/rea/tests/**/*.e2e.ts'],
          testTimeout: 240000,
          hookTimeout: 240000,
          fileParallelism: false,
        },
      },
      {
        test: {
          name: 'profile',
          environment: 'node',
          include: ['tests/e2e/profile.test.ts'],
          testTimeout: 120_000,
          hookTimeout: 120_000,
          fileParallelism: false,
        },
      },
      {
        test: {
          name: 'e2e',
          environment: 'node',
          include: ['tests/e2e/package.test.ts'],
          testTimeout: 120_000,
          hookTimeout: 120_000,
          fileParallelism: false,
        },
      },
    ],
    coverage: {
      provider: 'v8',
      include: [
        'tooling/*/src/**/*.ts',
        'scripts/package-catalog.ts',
        'scripts/repository-structure.ts',
        'scripts/typecheck.ts',
        'scripts/*file-icons.ts',
        'scripts/isolation-context.ts',
        'scripts/isolated-workspace.ts',
        'scripts/fingerprint.ts',
      ],
      exclude: ['**/*.test.ts', '**/types.ts'],
      reporter: ['text', 'html', 'json-summary'],
    },
  },
})
