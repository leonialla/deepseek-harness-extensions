/** Validate the independent workspace before any build or test can write files. */
import type { IsolationContext } from './types.ts'
import { readFileSync, realpathSync } from 'node:fs'
import { dirname, isAbsolute, relative } from 'node:path'
import process from 'node:process'

/** Whether a physical path belongs to a directory, including the directory itself. */
export function within(directory: string, path: string): boolean {
  const part = relative(directory, path)
  return part === '' || (!isAbsolute(part) && part !== '..' && !part.startsWith(`..${process.platform === 'win32'
    ? '\\'
    : '/'}`))
}

/** Require a runner-owned workspace; an environment flag alone cannot authorize the source checkout. */
export function assertIsolatedRepository(root: string, marker = process.env.DSH_EXTENSION_ISOLATION): IsolationContext {
  const message = 'Builds and tests require an independent workspace. Run pnpm build, pnpm test, pnpm check or pnpm pack:release from the repository root.'
  if (marker === undefined || marker === '')
    throw new Error(message)
  const context = JSON.parse(readFileSync(marker, 'utf8')) as IsolationContext
  const actual = realpathSync(root)
  if (context.version !== 1 || actual !== realpathSync(context.workspace)
    || dirname(actual) !== dirname(realpathSync(marker))
    || within(realpathSync(context.source), actual) || within(actual, realpathSync(context.source))) {
    throw new Error(message)
  }
  return context
}
