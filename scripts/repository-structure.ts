import type { PackageDeclaration } from './types.ts'
// @env node
/** Validate package dependency direction and current documentation links. */
import { existsSync } from 'node:fs'
import { readdir, readFile } from 'node:fs/promises'
import { builtinModules } from 'node:module'
import { dirname, isAbsolute, join, relative, resolve } from 'node:path'
import process from 'node:process'
import ts from 'typescript'
import { readPackageCatalog, renderPluginCatalog } from './package-catalog.ts'

/**
 * Reject runtime dependency cycles and business dependencies in core.
 * @param packages Workspace manifests.
 * @returns Actionable dependency errors.
 */
export function dependencyIssues(packages: readonly PackageDeclaration[]): string[] {
  const byName = new Map(packages.map(pkg => [pkg.name, pkg]))
  const issues: string[] = []
  const visiting = new Set<string>()
  const visited = new Set<string>()
  const visit = (name: string, path: string[]): void => {
    if (visiting.has(name)) {
      issues.push(`Runtime dependency cycle: ${[...path, name].join(' -> ')}`)
      return
    }
    if (visited.has(name))
      return
    visiting.add(name)
    for (const target of Object.keys(byName.get(name)?.dependencies ?? {})) {
      if (byName.has(target))
        visit(target, [...path, name])
    }
    visiting.delete(name)
    visited.add(name)
  }
  for (const pkg of packages) {
    visit(pkg.name, [])
    if (pkg.name === '@dsh-extensions/core' && Object.keys(pkg.dependencies ?? {}).some(name => byName.has(name)))
      issues.push('core must not depend on a business package')
    if ((pkg.name === '@dsh-extensions/ui-compat' || pkg.name === '@dsh-extensions/client-ui-model-source' || pkg.name === '@dsh-extensions/client-ui-finance-core')
      && Object.keys(pkg.dependencies ?? {}).some(name => byName.has(name) && name !== '@dsh-extensions/core')) {
      issues.push(`${pkg.name} must not depend on a domain consumer`)
    }
    if (pkg.name.startsWith('@dsh-extensions/client-ui-') && pkg.name !== '@dsh-extensions/client-ui-finance' && pkg.dependencies?.['@dsh-extensions/client-ui-finance'] !== undefined)
      issues.push(`${pkg.name} must not depend on the finance composition plugin`)
  }
  return issues
}

async function sourceFiles(directory: string, extension: RegExp = /\.tsx?$/u): Promise<string[]> {
  const result: string[] = []
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    if ([
      'node_modules',
      'lib',
      'assets',
      'tests',
    ].includes(entry.name)) {
      continue
    }
    const path = join(directory, entry.name)
    if (entry.isDirectory())
      result.push(...await sourceFiles(path, extension))
    else if (extension.test(entry.name))
      result.push(path)
  }
  return result
}

/**
 * Inspect declared dependencies, cross-package imports and maintained Markdown links.
 * @param root Repository root.
 * @returns Repository errors; an empty list permits release checks to proceed.
 */
export async function repositoryIssues(root: string): Promise<string[]> {
  const packages = await readPackageCatalog(root)
  const issues = dependencyIssues(packages.map(pkg => pkg.manifest))
  if (await readFile(join(root, 'docs/plugins.md'), 'utf8') !== renderPluginCatalog(packages))
    issues.push('docs/plugins.md is stale; run pnpm docs:generate')
  const names = new Set(packages.map(pkg => pkg.manifest.name))
  for (const { directory, manifest } of packages) {
    const declared = {
      ...manifest.dependencies,
      ...manifest.peerDependencies,
    }
    for (const file of await sourceFiles(directory, /\.ya?ml$/u)) {
      const text = await readFile(file, 'utf8')
      for (const match of text.matchAll(/name:\s*['"]?(@dsh-extensions\/[^/'"\s]+)/gu)) {
        const name = match[1]!
        if (names.has(name) && name !== manifest.name && declared[name] === undefined)
          issues.push(`${file}: undeclared configured plugin ${name}`)
      }
    }
    for (const file of await sourceFiles(join(directory, 'src'))) {
      const source = ts.createSourceFile(file, await readFile(file, 'utf8'), ts.ScriptTarget.Latest, true)
      for (const node of source.statements) {
        if (!ts.isImportDeclaration(node) && !ts.isExportDeclaration(node))
          continue
        if (!node.moduleSpecifier || !ts.isStringLiteral(node.moduleSpecifier))
          continue
        const specifier = node.moduleSpecifier.text
        const name = specifier.startsWith('@')
          ? specifier.split('/').slice(0, 2).join('/')
          : specifier.split('/')[0]!
        const typeOnly = ts.isImportDeclaration(node)
          ? node.importClause?.isTypeOnly === true || (node.importClause?.namedBindings !== undefined && ts.isNamedImports(node.importClause.namedBindings) && node.importClause.namedBindings.elements.every(item => item.isTypeOnly))
          : node.isTypeOnly
        if (!specifier.startsWith('.') && !specifier.startsWith('/') && !specifier.startsWith('node:') && !builtinModules.includes(specifier) && name !== manifest.name && declared[name] === undefined)
          issues.push(`${file}: undeclared ${typeOnly ? 'type' : 'runtime'} dependency ${name}`)
        if (!typeOnly && specifier.startsWith('@dsh-extensions/') && specifier.endsWith('/client') && !manifest.dsh?.client?.external?.includes(specifier))
          issues.push(`${file}: missing dsh.client.external declaration for ${specifier}`)
        if (specifier.startsWith('.') && resolve(dirname(file), specifier).startsWith(join(root, 'packages')) && (relative(directory, resolve(dirname(file), specifier)).startsWith('..') || isAbsolute(relative(directory, resolve(dirname(file), specifier)))))
          issues.push(`${file}: cross-package relative import ${specifier}`)
      }
    }
  }
  const documents = [
    ...[
      'README.md',
      'README.zh-CN.md',
      'CONTRIBUTING.md',
      'SECURITY.md',
    ].filter(name => existsSync(join(root, name))).map(name => join(root, name)),
    join(root, 'AGENTS.md'),
    join(root, 'packages/README.md'),
  ]
  for (const entry of await readdir(join(root, 'docs'))) {
    if (entry.endsWith('.md'))
      documents.push(join(root, 'docs', entry))
  }
  documents.push(...packages.map(pkg => join(pkg.directory, 'README.md')))
  for (const file of documents) {
    const text = await readFile(file, 'utf8')
    for (const match of text.matchAll(/\]\(([^)]+)\)/gu)) {
      const target = match[1]!.split('#')[0]!
      if (!target || /^[a-z]+:/iu.test(target))
        continue
      try {
        await readFile(resolve(dirname(file), target))
      }
      catch (error) {
        issues.push(`${file}: unreadable local link ${target}: ${String(error)}`)
      }
    }
  }
  return issues
}

if (process.argv[1] !== undefined && resolve(process.argv[1]) === import.meta.filename) {
  const issues = await repositoryIssues(resolve(import.meta.dirname, '..'))
  if (issues.length)
    throw new Error(issues.join('\n'))
  process.stdout.write('Package dependencies and documentation links passed\n')
}
