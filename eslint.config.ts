import antfu from '@antfu/eslint-config'

export default antfu({
  type: 'lib',
  markdown: true,
  typescript: {
    tsconfigPath: 'tsconfig.json',
  },
  stylistic: {
    indent: 2,
    quotes: 'single',
  },
  ignores: [
    '**/dist/**',
    '**/lib/**',
    '**/assets/**',
    '**/src/metadata/**',
    '**/coverage/**',
    '**/tests/expected/**',
    '.tmp/**',
    'artifacts/**',
    'pnpm-lock.yaml',
  ],
}, {
  files: [
    '*.ts',
    'scripts/**/*.ts',
    'tests/**/*.ts',
    'tooling/**/*.ts',
    'packages/*/*.ts',
    'packages/*/src/**/*.ts',
    'packages/*/tests/**/*.ts',
  ],
  languageOptions: {
    parserOptions: { projectService: false, project: './tsconfig.host.json' },
  },
}, {
  files: [
    'packages/*/src/client/**/*.ts',
    'packages/*/src/client/**/*.tsx',
    '**/*.client.spec.ts',
    '**/*.client.spec.tsx',
  ],
  languageOptions: {
    parserOptions: { projectService: false, project: './tsconfig.client.json' },
  },
})
