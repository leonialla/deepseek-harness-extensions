/// <reference types="vite/client" />
import { globSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join, normalize } from 'node:path'
import ts from 'typescript'
import { expect, it } from 'vitest'
import { z } from 'zod'

const languages = [
  'en',
  'zh',
  'ja',
  'es',
  'fr',
  'de',
  'ru',
  'pt',
] as const
const modules = import.meta.glob<Record<string, unknown>>('../packages/**/src/client/*locales.ts', { eager: true })
const regionalPacks = import.meta.glob<{ dictionaries: Record<string, Record<string, string>> }>('../packages/client-ui-locale-zh/src/client/dictionaries.ts', { eager: true })

function dictionary(value: unknown): Record<string, string> {
  if (typeof value !== 'object' || value === null || Array.isArray(value))
    throw new TypeError('Missing language dictionary')
  return Object.fromEntries(Object.entries(value).map(([key, text]) => {
    if (typeof text !== 'string' || text.trim() === '')
      throw new TypeError(`Empty or non-string translation: ${key}`)
    return [key, text]
  }))
}

function parameters(text: string): string[] {
  return [
    ...new Set([
      ...text.matchAll(/\{(\w+)\}/gu),
    ].map(match => match[1]!)),
  ].sort()
}

it.each(Object.entries(modules))('%s supplies eight complete dictionaries with matching parameters', (file, module) => {
  const first = Object.keys(module).find(key => key === 'en' || key.endsWith('En'))
  expect(first).toBeDefined()
  const names = languages.map(language => first === 'en'
    ? language
    : `${first!.slice(0, -2)}${language[0]!.toUpperCase()}${language.slice(1)}`)
  const tables = names.map(name => dictionary(module[name]))
  const keys = Object.keys(tables[0]!).sort()
  for (const [index, table] of tables.entries()) {
    expect(Object.keys(table).sort(), `${file}: ${languages[index]}`).toEqual(keys)
    for (const key of keys) {
      // Library entries are authored source material in English and Chinese; the template chooses that existing version.
      if (key !== 'libraryText')
        expect(parameters(table[key]!), `${file}: ${languages[index]}.${key}`).toEqual(parameters(tables[0]![key]!))
      const text = table[key]!
      if (index > 0 && text.length > 50 && /[a-z]{3} /iu.test(text) && !text.startsWith('https://'))
        expect(text, `${file}: English paragraph in ${languages[index]}.${key}`).not.toBe(tables[0]![key])
      if (languages[index] !== 'zh' && languages[index] !== 'ja')
        expect(text, `${file}: Chinese text in ${languages[index]}.${key}`).not.toMatch(/\p{Script=Han}/u)
    }
  }
})

it('registers complete baseline dictionaries or the reviewed regional Chinese pack', () => {
  let registrations = 0
  for (const file of globSync('packages/*/src/client/**/*.{ts,tsx}')) {
    const ast = ts.createSourceFile(file, readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true)
    const visit = (node: ts.Node): void => {
      if (ts.isCallExpression(node) && node.expression.getText(ast).endsWith('.locale.register')) {
        const argument = node.arguments[1]
        // The language-pack API adds a regional locale; its baseline remains owned by the official plugins.
        if (file === normalize('packages/client-ui-locale-zh/src/client/index.ts')) {
          expect(argument !== undefined && ts.isStringLiteral(argument) && argument.text === 'zh-CN').toBe(true)
          expect(node.arguments).toHaveLength(3)
        }
        else if (argument === undefined || !ts.isObjectLiteralExpression(argument)) {
          throw new Error(`Dictionary registration must list its language peers: ${file}`)
        }
        else {
          expect(argument.properties.map(property => property.name?.getText(ast)).sort(), file).toEqual([...languages].sort())
        }
        registrations++
      }
      if (ts.isSpreadAssignment(node) && /^(?:en|zh|guideEn|guideZh)$/u.test(node.expression.getText(ast))) {
        let owner: ts.Node = node.parent
        while (!ts.isVariableDeclaration(owner) && !ts.isSourceFile(owner)) owner = owner.parent
        const name = ts.isVariableDeclaration(owner)
          ? owner.name.getText(ast)
          : ''
        const ownGuide = name === 'en'
          ? 'guideEn'
          : name === 'zh'
            ? 'guideZh'
            : undefined
        if (node.expression.getText(ast) !== ownGuide)
          throw new Error(`Language dictionaries must be complete peers, not fallbacks: ${file}`)
      }
      ts.forEachChild(node, visit)
    }
    visit(ast)
  }
  expect(registrations).toBeGreaterThan(0)
})

it('keeps revised Chinese terminology and original message parameters', () => {
  const baselineSources = {
    'conversation': ['dsh-client-ui-conversation', 'locales.ts'],
    'chat': ['dsh-client-ui-chat', 'locale.ts'],
    'workspace': ['dsh-client-ui-workspace', 'locales.ts'],
    'settings': ['dsh-client-ui-settings-general', 'locales.ts'],
    'settings.account': ['dsh-client-ui-settings-account', 'locales.ts'],
    'sidebarRight': ['dsh-client-ui-sidebar-right', 'locales.ts'],
    'pluginManager': ['dsh-client-ui-plugin-manager', 'locales.ts'],
  } as const
  const sourceSchema = z.record(z.string(), z.object({
    package: z.string(),
    files: z.array(z.object({
      path: z.string(),
      dictionary: z.string(),
    })).min(1),
  }))
  const optionalSources = sourceSchema.parse(JSON.parse(readFileSync('packages/client-ui-locale-zh/tests/other-sources.json', 'utf8')))
  const sources = sourceSchema.parse({
    ...Object.fromEntries(Object.entries(baselineSources).map(([namespace, [owner, name]]) => [
      namespace,
      {
        package: `@deepseek-ai/${owner}`,
        files: [
          { path: `src/client/${name}`, dictionary: 'zh' },
        ],
      },
    ])),
    ...optionalSources,
  })
  const sdk = createRequire(new URL('../packages/client-ui-locale-zh/package.json', import.meta.url))
  const chineseRevisions = regionalPacks['../packages/client-ui-locale-zh/src/client/dictionaries.ts']!.dictionaries
  for (const [namespace, revised] of Object.entries(chineseRevisions)) {
    const source = sources[namespace]
    expect(source, namespace).toBeDefined()
    const packageRoot = dirname(sdk.resolve(`${source!.package}/package.json`))
    const original: Record<string, string> = {}
    for (const input of source!.files) {
      const file = join(packageRoot, input.path)
      const ast = ts.createSourceFile(file, readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true)
      const visit = (node: ts.Node): void => {
        if (ts.isVariableDeclaration(node) && node.name.getText(ast) === input.dictionary && node.initializer !== undefined) {
          const collect = (child: ts.Node): void => {
            if (ts.isPropertyAssignment(child) && ts.isStringLiteralLike(child.initializer)) {
              const key = ts.isStringLiteralLike(child.name)
                ? child.name.text
                : child.name.getText(ast)
              original[key] = child.initializer.text
            }
            else {
              ts.forEachChild(child, collect)
            }
          }
          collect(node.initializer)
        }
        ts.forEachChild(node, visit)
      }
      visit(ast)
    }
    for (const [key, text] of Object.entries(revised)) {
      expect(original[key], `${namespace}.${key}`).toBeDefined()
      expect(parameters(text), `${namespace}.${key}`).toEqual(parameters(original[key]!))
      expect(text).not.toMatch(/智能体|缺省|子\s*Agent|案件|旁问|随问|子代理\s+\p{Script=Han}/u)
    }
  }
  for (const [file, module] of Object.entries(modules)) {
    for (const [name, value] of Object.entries(module)) {
      if (name === 'zh' || name.endsWith('Zh')) {
        for (const text of Object.values(dictionary(value)))
          expect(text, file).not.toMatch(/智能体|缺省|子\s*Agent|案件|旁问|随问|子代理\s+\p{Script=Han}/u)
      }
    }
  }
})

it('rejects missing dictionaries and empty translations', () => {
  expect(() => dictionary(undefined)).toThrow('Missing language dictionary')
  expect(() => dictionary({ name: '' })).toThrow('Empty or non-string translation')
})

/** Static JSX copy checks supplement dictionary parity with the authored rendering paths. */
function hardcodedCopy(source: string, file = 'component.tsx'): string[] {
  const ast = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true)
  const issues: string[] = []
  const humanText = (text: string): boolean => /\p{L}/u.test(text) && !/^[a-z\d]+(?:[-_.:/][a-z\d]+)+$/iu.test(text)
  const inspect = (node: ts.Node): void => {
    // Stylesheets and scripts are code, not rendered product copy.
    if (ts.isJsxElement(node) && /^(?:style|script)$/u.test(node.openingElement.tagName.getText(ast)))
      return
    if (ts.isJsxText(node) && humanText(node.text.trim()))
      issues.push(node.text.trim())
    if (ts.isJsxAttribute(node) && /^(?:title|label|description|placeholder|aria-label|alt|closeLabel|confirmLabel|cancelLabel)$/u.test(node.name.getText(ast))
      && node.initializer !== undefined && ts.isStringLiteral(node.initializer) && humanText(node.initializer.text)) {
      issues.push(node.getText(ast))
    }
    if (ts.isJsxExpression(node) && node.expression !== undefined && ts.isStringLiteralLike(node.expression) && humanText(node.expression.text))
      issues.push(node.expression.text)
    ts.forEachChild(node, inspect)
  }
  inspect(ast)
  return issues
}

it('keeps authored JSX copy and accessible dialog/menu labels in locale dictionaries', () => {
  const issues = [
    ...globSync('packages/*/src/client/**/*.{ts,tsx}'),
  ].flatMap(file => hardcodedCopy(readFileSync(file, 'utf8'), file).map(issue => `${file}: ${issue}`))
  expect(issues).toEqual([])
})

it('rejects hardcoded dialog titles, menu labels and accessible button names while permitting technical identifiers', () => {
  expect(hardcodedCopy('<Modal title="Save changes"><button aria-label="Close">Cancel</button>{"Retry"}</Modal>')).toHaveLength(4)
  expect(hardcodedCopy('<Input placeholder="acme-gateway" aria-label={t("providerId")} />')).toEqual([])
  expect(hardcodedCopy('<style>{\'body { color: red; }\'}</style>')).toEqual([])
})
