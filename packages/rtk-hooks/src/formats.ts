/** Strict recognizers and loss-accounted fallbacks retained from the local RTK plugin. */
function reportCommand(command: string): string | undefined {
  const trimmed = command.trim().replace(/^cd\s+(?:"[^"\n$`]+"|'[^'\n]+'|[\w./~-]+)\s*&&\s*/, '')
  if (/[\n\r;&|<>`$\\]/.test(trimmed))
    return undefined
  return trimmed
}
export function chooseFilter(command: string, text: string): string | undefined {
  const cmd = reportCommand(command)
  if (cmd === undefined || cmd === '')
    return undefined
  // Only default human-readable formats. Exact allowlists avoid machine formats,
  // custom diff prefixes, word diffs, and agent arguments masquerading as options.
  if (/^git diff(?: (?:--cached|--staged|--no-color|--stat))*$/.test(cmd)
    && !cmd.includes('--stat') && text.startsWith('diff --git ')
    && text.includes('\n@@ ') && !/GIT binary patch|Binary files |Submodule |^diff --cc /m.test(text)
    && text.split('\n').every(line => /^(?:diff --git |index |--- |\+\+\+ |@@ |[ +\-\\]|$)/.test(line))) {
    return 'git-diff'
  }
  if (/^git log(?: (?:-\d+|--max-count=\d+|--no-color))*$/.test(cmd)
    && /^commit [0-9a-f]{40}\n/.test(text)
    && text.split('\n').every(line => /^(?:commit [0-9a-f]{40}|Merge: |Author: |Date: | {4}|$)/.test(line))) {
    return 'git-log'
  }
  if (/^cargo test(?: (?:--lib|--tests|--all|--workspace|--release))*$/.test(cmd)
    && /^test result: ok\. \d+ passed; 0 failed;/m.test(text)
    && text.split('\n').every(line => /^(?:\s*(?:Finished |Running |Doc-tests |Compiling )|running \d+ tests?$|test .+ \.\.\. (?:ok|ignored)$|test result: ok\.|$)/.test(line))) {
    return 'cargo-test'
  }
  // pytest/vitest and other complex formats deliberately left untouched until
  // their full grammar has fixture coverage. Incorrect filters can hide errors.
  return undefined
}

// Safe fallback for arbitrary/compound commands and unsupported RTK filters.
// No lines are removed without accounting for them; only adjacent identical
// lines (>=4) become one line + exact repetition count. Error-ish lines stay raw.
export function foldRepeats(text: string): string {
  const lines = text.split('\n')
  const out = []
  for (let i = 0; i < lines.length;) {
    let end = i + 1
    while (end < lines.length && lines[end] === lines[i]) end++
    const count = end - i
    if (count >= 4 && lines[i]!.length >= 12 && !/error|warn|fail|fatal|exception|denied|traceback|secret|token|password/i.test(lines[i]!)) {
      out.push(lines[i]!, `[previous line repeated ${count} times total]`)
    }
    else {
      out.push(...lines.slice(i, end))
    }
    i = end
  }
  return out.join('\n')
}

// Maven pipe filter does not exist in RTK 1.1.0. Keep every diagnostic, reactor
// summary, goal and BUILD status; remove ONLY well-known successful dependency
// transfer progress, with exact count and recovery. No general INFO stripping.
export function compactMaven(command: string, text: string): string {
  if (!/(?:^|[\s;&])(?:mvn|\.\/mvnw)(?:\s|$)/.test(command) || !/^\[INFO\] BUILD SUCCESS\s*$/m.test(text))
    return text
  const progress = /^(?:\[INFO\] )?(?:Downloading from [\w.-]+: https?:\/\/\S+|Downloaded from [\w.-]+: https?:\/\/\S+(?: \([^\r\n]+\))?|Progress \(\d+\): [^\r\n]+)\r?$/
  let removed = 0
  const out = text.split('\n').filter((line) => {
    if (progress.test(line)) {
      removed++
      return false
    }
    return true
  })
  if (!removed)
    return text
  out.push(`[Maven: omitted ${removed} dependency-transfer progress lines; diagnostics and build summary retained]`)
  return out.join('\n')
}
