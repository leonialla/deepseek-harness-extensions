/** Completed-only context cuts exclude queued input and an in-flight turn. */
import type { SessionEvent, SessionSeq } from '@deepseek-ai/dsh-session'
/** @param events - Full ordered log. @returns Last completed prefix, or none before the first completion. */
export function latestCompletedPrefixBoundary(events: readonly SessionEvent[]): SessionSeq | undefined {
  const end = events.findLast(event => event.type === 'turn/end' && event.data.reason.kind !== 'interrupted')
  if (end === undefined)
    return undefined
  let boundary = end.seq
  for (const next of events.slice(boundary + 1)) {
    if (next.type === 'turn/start' || (next.type === 'user/message' && next.surfaceOp === 'append') || next.type === 'agent/inbox/spliced')
      break
    boundary = next.seq
  }
  return boundary
}
