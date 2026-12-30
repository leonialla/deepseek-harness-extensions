/** A visible path segment and the directory its picker lists. */
export interface PathSegment {
  readonly path: string
  readonly directory: string
  readonly label: string
  readonly file: boolean
}

/**
 * Build a workspace-relative breadcrumb, retaining absolute coordinates for navigation.
 * @param absolutePath - File path on its execution host.
 * @param root - Workspace root on that same host, when known.
 * @returns Ordered directory segments followed by the file.
 */
export function pathSegments(absolutePath: string, root: string | undefined): readonly PathSegment[] {
  const path = absolutePath.replaceAll('\\', '/')
  const workspace = root === undefined
    ? undefined
    : root.replaceAll('\\', '/').replace(/\/+$/u, '') || '/'
  const within = workspace !== undefined && (path === workspace || (workspace === '/'
    ? path.startsWith('/')
    : path.startsWith(`${workspace}/`)))
  const base = within
    ? workspace
    : path.startsWith('//')
      ? `//${path.split('/').slice(2, 4).join('/')}`
      : path.startsWith('/')
        ? '/'
        : path.slice(0, path.indexOf('/') + 1)
  const labels = path.slice(base.length).split('/').filter(Boolean)
  const segments: PathSegment[] = []
  let parent = base.replace(/\/$/u, '')
  if (base !== '') {
    segments.push({
      path: base,
      directory: base,
      label: within
        ? base.slice(base.lastIndexOf('/') + 1) || base
        : base,
      file: false,
    })
  }
  for (const [index, label] of labels.entries()) {
    const child = `${parent}/${label}`
    const file = index === labels.length - 1
    segments.push({
      path: child,
      directory: file
        ? parent || '/'
        : child,
      label,
      file,
    })
    parent = child
  }
  return segments
}
