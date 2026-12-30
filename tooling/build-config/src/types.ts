/** Runtime targeted by one independently built package entry. */
export type ExtensionPlatform = 'node' | 'browser'

/** Production settings shared by extension packages. Paths are package-relative. */
export interface ExtensionBuildOptions {
  platform?: ExtensionPlatform
  entry?: Record<string, string>
  outDir?: string
  copy?: string[]
}
