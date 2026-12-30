/** Invoke the same pnpm executable for native binaries and JavaScript launchers. */
import type { ExecFileSyncOptions } from 'node:child_process'
import { execFileSync } from 'node:child_process'
import process from 'node:process'

/**
 * @param args - pnpm arguments.
 * @param options - Child process options.
 */
export function runPnpm(args: string[], options: ExecFileSyncOptions): void {
  const cli = process.env.npm_execpath ?? 'pnpm'
  const script = /\.[cm]?js$/u.test(cli)
  execFileSync(script ? process.execPath : cli, script
    ? [cli, ...args]
    : args, options)
}
