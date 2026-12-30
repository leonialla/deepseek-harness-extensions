import { execFileSync } from 'node:child_process'
import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, it } from 'vitest'
import { publicationIssues } from './release-check.ts'

it('publishes a vendored coverage article while rejecting forced-index reports and credential files', async () => {
  const root = await mkdtemp(join(tmpdir(), 'dsh-publication-policy-'))
  try {
    execFileSync('git', ['init', '--initial-branch=main', root], { stdio: 'pipe' })
    await writeFile(join(root, '.gitignore'), await readFile(new URL('../.gitignore', import.meta.url)))
    const directory = join(root, 'packages/example/assets/coverage')
    await mkdir(directory, { recursive: true })
    await writeFile(join(directory, 'article.md'), '# Reference article\n')
    expect(await publicationIssues(root)).toEqual([])
    expect(execFileSync('git', ['ls-files', '--others', '--exclude-standard'], { cwd: root, encoding: 'utf8' })).toContain('packages/example/assets/coverage/article.md')
    await mkdir(join(root, 'coverage'))
    await writeFile(join(root, 'coverage/report.json'), '{}\n')
    execFileSync('git', ['add', '-f', 'coverage/report.json'], { cwd: root })
    await writeFile(join(root, 'accidental-token.txt'), `ghp_${'a'.repeat(36)}\n`)
    const issues = await publicationIssues(root)
    expect(issues).toContain('coverage/report.json: local output or credentials must not be published')
    expect(issues).toContain('accidental-token.txt: contains a credential pattern; inspect locally')
    expect(issues.join('\n')).not.toContain('a'.repeat(36))
  }
  finally {
    process.stdout.write(`Removing owned publication fixture ${root} (${(await readdir(root)).length} entries)\n`)
    await rm(root, { recursive: true })
  }
})
