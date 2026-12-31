// @env node
/** Check each TypeScript project without borrowing another package's ambient declarations. */
import { existsSync, readdirSync } from 'node:fs'
import { join, relative, resolve } from 'node:path'
import process from 'node:process'
import ts from 'typescript'
import { assertIsolatedRepository } from './isolation-context.ts'

/** @param root Repository root. @returns Root and package leaf configurations. */
export function typecheckProjects(root: string): string[] {
  const projects = ['tsconfig.host.json', 'tsconfig.client.json'].map(file => join(root, file))
  for (const area of ['packages', 'tooling']) {
    for (const entry of readdirSync(join(root, area), { withFileTypes: true })) {
      if (!entry.isDirectory())
        continue
      const directory = join(root, area, entry.name)
      const faces = ['tsconfig.host.json', 'tsconfig.client.json'].map(file => join(directory, file)).filter(existsSync)
      if (faces.length)
        projects.push(...faces)
      else if (existsSync(join(directory, 'tsconfig.json')))
        projects.push(join(directory, 'tsconfig.json'))
    }
  }
  return projects
}

/**
 * Reuse parsed sources while keeping each project's root files and declarations independent.
 * @param projects Leaf configurations to check.
 * @param report Receive diagnostics for each configuration.
 * @returns Whether every project passed.
 */
export function checkProjects(projects: readonly string[], report: (project: string, diagnostics: readonly ts.Diagnostic[]) => void): boolean {
  let previous: ts.Program | undefined
  let passed = true
  for (const project of projects) {
    const parsed = ts.getParsedCommandLineOfConfigFile(project, { noEmit: true }, {
      ...ts.sys,
      onUnRecoverableConfigFileDiagnostic: diagnostic => report(project, [diagnostic]),
    })
    if (!parsed) {
      passed = false
      continue
    }
    const program = ts.createProgram({
      rootNames: parsed.fileNames,
      options: parsed.options,
      ...(previous === undefined
        ? {}
        : { oldProgram: previous }),
    })
    const diagnostics = [
      ...parsed.errors,
      ...ts.getPreEmitDiagnostics(program),
    ]
    report(project, diagnostics)
    passed &&= diagnostics.length === 0
    previous = program
  }
  return passed
}

if (process.argv[1] !== undefined && resolve(process.argv[1]) === import.meta.filename) {
  const root = resolve(import.meta.dirname, '..')
  assertIsolatedRepository(root)
  const projects = typecheckProjects(root)
  const passed = checkProjects(projects, (project, diagnostics) => {
    process.stdout.write(`${relative(root, project)}: ${diagnostics.length
      ? `${diagnostics.length} errors`
      : 'passed'}\n`)
    if (diagnostics.length) {
      process.stderr.write(ts.formatDiagnosticsWithColorAndContext(diagnostics, {
        getCanonicalFileName: file => file,
        getCurrentDirectory: () => root,
        getNewLine: () => '\n',
      }))
    }
  })
  process.stdout.write(`Checked ${projects.length} TypeScript projects\n`)
  if (!passed)
    process.exitCode = 1
}
