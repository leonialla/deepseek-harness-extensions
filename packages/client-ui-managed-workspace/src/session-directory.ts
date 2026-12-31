import type { SessionStartSource } from '@deepseek-ai/dsh-agent'
import type { ManagedSessionHeader } from './types.ts'
import { randomUUID } from 'node:crypto'
import { constants } from 'node:fs'
import { cp, lstat, mkdir, readdir, realpath, rm } from 'node:fs/promises'
import { dirname, isAbsolute, join, relative, sep } from 'node:path'

/** One execution directory per newly created main Session; native logs own its durable binding. */
export class ManagedSessionDirectories {
  private readonly pending = new Map<string, Promise<string>>()
  constructor(private readonly workspacePath: string, private readonly sessionRoot: string) {}

  /** Existing histories and child conversations keep their recorded execution directory. */
  async prepare(header: ManagedSessionHeader, source: SessionStartSource, signal?: AbortSignal, inheritedDirectory?: string): Promise<string | undefined> {
    signal?.throwIfAborted()
    if (source !== 'startup' || header.origin === 'side' || header.origin === 'subagent' || header.cwd === undefined)
      return undefined
    const workspace = await realpath(this.workspacePath).catch((error: NodeJS.ErrnoException) => {
      if (error.code === 'ENOENT')
        return undefined
      throw error
    })
    if (workspace === undefined || await realpath(header.cwd) !== workspace)
      return undefined
    signal?.throwIfAborted()
    const forked = header.isSeeded === true || header.origin === 'rewind'
    if (forked && inheritedDirectory === undefined)
      throw new Error('Forked managed sessions require their recorded source directory')
    let operation = this.pending.get(header.id)
    if (operation === undefined) {
      operation = this.allocate(header.id, forked ? inheritedDirectory : undefined).finally(() => {
        this.pending.delete(header.id)
      })
      this.pending.set(header.id, operation)
    }
    const directory = await operation
    signal?.throwIfAborted()
    return directory
  }

  private async allocate(sessionId: string, copyFrom?: string): Promise<string> {
    await mkdir(this.sessionRoot, { recursive: true, mode: 0o700 })
    const root = await realpath(this.sessionRoot)
    const suffix = /^session-([\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12})$/iu.exec(sessionId)?.[1]?.toLowerCase() ?? randomUUID()
    const target = join(root, `default-${suffix}`)
    let created = true
    await mkdir(target, { mode: 0o700 }).catch((error: NodeJS.ErrnoException) => {
      if (error.code !== 'EEXIST')
        throw error
      created = false
    })
    const entry = await lstat(target)
    if (!entry.isDirectory() || entry.isSymbolicLink())
      throw new Error('Managed session directory must be a real directory')
    const directory = await realpath(target)
    if (dirname(directory) !== root)
      throw new Error('Managed session directory is outside the configured root')
    if (created && copyFrom !== undefined) {
      try {
        const source = await realpath(copyFrom)
        const nested = relative(source, directory)
        if (nested === '' || (!isAbsolute(nested) && nested !== '..' && !nested.startsWith(`..${sep}`)))
          throw new Error('Managed session directory cannot be created inside its fork source')
        const options = {
          recursive: true,
          mode: constants.COPYFILE_FICLONE,
          preserveTimestamps: true,
          verbatimSymlinks: true,
          force: false,
          errorOnExist: true,
        }
        // The destination is already reserved and validated above. Copy its
        // children without asking cp to recreate the existing root directory.
        for (const name of await readdir(source))
          await cp(join(source, name), join(directory, name), options)
      }
      catch (error) {
        // This directory has not been bound to a Session yet. A failed copy
        // must not be mistaken for a complete branch on the next attempt.
        await rm(directory, { recursive: true, force: true })
        throw error
      }
    }
    return directory
  }
}
