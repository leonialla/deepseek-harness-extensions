// @env node
/** Reject local diagnostics, oversized files and credentials from the Git publication set. */
import { execFileSync } from 'node:child_process'
import { readFile, stat } from 'node:fs/promises'
import { resolve } from 'node:path'
import process from 'node:process'

/**
 * Inspect the files Git would publish, retaining resource directories whose names resemble build outputs.
 * @param root - Git working directory.
 * @returns Publication issues without credential contents.
 */
export async function publicationIssues(root: string): Promise<string[]> {
  const files = new Set(execFileSync('git', [
    'ls-files',
    '--cached',
    '--others',
    '--exclude-standard',
    '-z',
  ], { cwd: root, encoding: 'utf8' }).split('\0').filter(Boolean))
  const issues: string[] = []
  for (const file of files) {
    if (/^(?:(?:node_modules|lib|dist|artifacts|coverage|\.tmp|\.cache|\.vitest|\.idea)(?:\/|$)|(?:packages|tooling)\/[^/]+\/(?:node_modules|lib|dist|coverage)(?:\/|$))/u.test(file)
      || (/(?:^|\/)\.env(?:\..+)?$/u.test(file) && !file.endsWith('.env.example'))
      || /(?:^|\/)\.npmrc$/u.test(file)) {
      issues.push(`${file}: local output or credentials must not be published`)
      continue
    }
    const path = resolve(root, file)
    const info = await stat(path)
    if (info.size >= 100 * 1024 * 1024) {
      issues.push(`${file}: exceeds GitHub's 100 MiB file limit`)
      continue
    }
    if (file.includes('/assets/'))
      continue
    const text = await readFile(path, 'utf8')
    if (/-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/u.test(text)
      || /\b(?:ghp_[a-z\d]{36}|github_pat_\w{70,}|AKIA[A-Z\d]{16})\b/iu.test(text)) {
      issues.push(`${file}: contains a credential pattern; inspect locally`)
    }
    if (/\/Users\/[^/\s]+\/(?:Documents|Desktop|Downloads)\//u.test(text))
      issues.push(`${file}: contains a developer-specific home path`)
  }
  return issues
}

if (process.argv[1] !== undefined && resolve(process.argv[1]) === import.meta.filename) {
  const issues = await publicationIssues(resolve(import.meta.dirname, '..'))
  if (issues.length)
    throw new Error(issues.join('\n'))
  process.stdout.write('Publication files passed local-output, size and credential checks\n')
}
