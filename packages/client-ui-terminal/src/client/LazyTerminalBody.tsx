import type { ReactNode } from 'react'
import type { TerminalBodyProps } from './terminal.tsx'
/** Load xterm only after a terminal body is mounted. */
import { lazy, Suspense } from 'react'

const LoadedTerminalBody = lazy(async () => ({ default: (await import('./terminal.tsx')).TerminalBody }))

/**
 * Suspend while the package-local terminal chunk arrives.
 * @returns the deferred terminal renderer.
 */
export function LazyTerminalBody(props: TerminalBodyProps): ReactNode {
  return <Suspense fallback={null}><LoadedTerminalBody {...props} /></Suspense>
}
