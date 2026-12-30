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
