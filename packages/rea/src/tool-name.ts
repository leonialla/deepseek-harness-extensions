import { createHash } from 'node:crypto'

/** Preserve the MCP adapter's bounded collision-resistant public naming. */
export function publicToolName(server: string, raw: string): string {
  const identity = `mcp__${server}__${raw}`
  const normalized = identity.replace(/[^\w-]/g, '_')
  if (normalized === identity && normalized.length <= 64)
    return normalized
  const hash = createHash('sha256').update(`${server}\0${raw}`).digest('hex').slice(0, 12)
  return `${normalized.slice(0, 51)}_${hash}`
}
