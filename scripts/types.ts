/** Manifest fields used by dependency and documentation checks. */
export interface PackageDeclaration {
  name: string
  description?: string
  dsh?: { client?: { external?: string[], inject?: string[] } }
  dependencies?: Record<string, string>
  peerDependencies?: Record<string, string>
  devDependencies?: Record<string, string>
}

/** One runtime package, identified by its directory rather than its npm scope. */
export interface RepositoryPackage {
  directory: string
  manifest: PackageDeclaration
}

/** Fields retained in a prebuilt, installable release package. */
export interface ReleasePackageManifest extends PackageDeclaration {
  version: string
  private: boolean
  type?: string
  license?: string
  files?: string[]
  exports?: unknown
  engines?: Record<string, string>
  scripts?: Record<string, string>
  bundleDependencies?: string[]
  repository?: { type: string, url: string }
}

/** Locked runtime versions used instead of development catalog references. */
export interface ReleaseLock {
  importers: Record<string, { dependencies?: Record<string, { version: string }> }>
}

/** Runner-owned checkout, separate from any installed source links. */
export interface IsolationContext {
  version: 1
  source: string
  workspace: string
  sourceSha256: string
}

/** Result retained next to the independent workspace. */
export interface IsolationResult extends IsolationContext {
  task: string
  status: 'success' | 'failed'
  finishedAt: string
}
