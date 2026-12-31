/** Generate scoped file-tree and delivery-card rules from the pinned Catppuccin associations. */
import { readFile, writeFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import process from 'node:process'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { z } from 'zod'
import { assertIsolatedRepository } from './isolation-context.ts'

const associations = z.record(z.string(), z.string())
const manifest = z.object({
  file: z.string(),
  folder: z.string(),
  folderExpanded: z.string(),
  rootFolder: z.string().optional(),
  rootFolderExpanded: z.string().optional(),
  fileExtensions: associations,
  fileNames: associations,
  folderNames: associations,
  folderNamesExpanded: associations,
  iconDefinitions: z.record(z.string(), z.object({
    iconPath: z.string().regex(/^\.\/icons\/[\w+.-]+\.svg$/u),
  })),
})

type Manifest = z.infer<typeof manifest>
const action = ' > div > :is([type="button"], span[aria-disabled="true"])'

/**
 * Resolve the selected downloaded resource generation, or the bundled offline seed.
 * @param assets - Package asset directory.
 * @returns The validated generation directory.
 */
export async function resolveIconAssets(assets: string): Promise<string> {
  let text: string
  try {
    text = await readFile(resolve(assets, 'current.json'), 'utf8')
  }
  catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT')
      throw error
    return assets
  }
  const current = z.object({
    directory: z.string().regex(/^versions\/\d+\.\d+\.\d+(?:-[\w.-]+)?-[\da-f]{12}$/u),
  }).parse(JSON.parse(text))
  return resolve(assets, current.directory)
}

/**
 * Parse association data and reject missing artwork references.
 * @param value - Parsed external theme JSON.
 * @returns Validated filenames, extensions, folders and artwork paths.
 */
export function parseIconManifest(value: unknown): Manifest {
  const result = manifest.parse(value)
  for (const id of [
    result.file,
    result.folder,
    result.folderExpanded,
    result.rootFolder ?? result.folder,
    result.rootFolderExpanded ?? result.folderExpanded,
    ...Object.values(result.fileExtensions),
    ...Object.values(result.fileNames),
    ...Object.values(result.folderNames),
    ...Object.values(result.folderNamesExpanded),
  ]) {
    if (result.iconDefinitions[id] === undefined)
      throw new Error(`Missing Catppuccin artwork: ${id}`)
  }
  return result
}

function fileSelectors(scope: string, operator: '=' | '$=', value: string): string[] {
  const match = `${operator}${JSON.stringify(value)} i`
  return [
    `${scope} [data-files-entry="file"][data-files-path${match}]${action}`,
    `${scope} [data-presented-file] > button[title${match}] + span`,
    `${scope} [data-catppuccin-file-path${match}]`,
  ]
}

function basenameSelectors(scope: string, kind: 'file' | 'directory', name: string, expanded = false): string[] {
  if (kind === 'file') {
    return [
      ...fileSelectors(scope, '=', name),
      ...fileSelectors(scope, '$=', `/${name}`),
      ...fileSelectors(scope, '$=', `\\${name}`),
    ]
  }
  return [
    `${scope} [data-files-entry="directory"][data-files-path=${JSON.stringify(name)} i]`,
    `${scope} [data-files-entry="directory"][data-files-path$=${JSON.stringify(`/${name}`)} i]`,
  ].map(selector => `${selector}${action}${expanded ? '[aria-expanded="true"]' : ''}`)
}

function groupedRules(entries: readonly [string, string][], selectors: (name: string) => string[], images: ReadonlyMap<string, string>): string {
  const groups = new Map<string, string[]>()
  for (const [name, icon] of entries) {
    const group = groups.get(icon) ?? []
    group.push(...selectors(name).map(selector => `${selector}::after`))
    groups.set(icon, group)
  }
  return [...groups].map(([icon, rules]) => `${rules.join(',\n')} { background-image: ${images.get(icon)!}; }`).join('\n')
}

/**
 * Compile one association table per palette for the original file tree and delivery cards.
 * @param assets - Directory containing the pinned Latte and Mocha manifests and SVGs.
 * @returns CSS preserving filename precedence and compound extension precedence.
 */
export async function generateIconCss(assets: string): Promise<string> {
  const selected = await resolveIconAssets(assets)
  const output = ['/* Generated from Catppuccin Icons; see NOTICE and assets/LICENSE.catppuccin.txt. */', '@layer dsh-file-defaults, dsh-file-extensions, dsh-file-names, dsh-file-folders;']
  for (const flavor of ['latte', 'mocha'] as const) {
    const directory = resolve(selected, flavor)
    const data = parseIconManifest(JSON.parse(await readFile(resolve(directory, 'theme.json'), 'utf8')))
    const scope = flavor === 'latte'
      ? 'html body'
      : 'html body[data-ds-dark-theme]'
    const images = new Map<string, string>()
    for (const [id, definition] of Object.entries(data.iconDefinitions)) {
      const svg = await readFile(resolve(directory, definition.iconPath))
      images.set(id, `url("data:image/svg+xml;base64,${svg.toString('base64')}")`)
    }
    output.push(`@layer dsh-file-defaults {
${scope} [data-files-entry]${action}::after,
${scope} [data-presented-file] > button[title] + span::after,
${scope} [data-catppuccin-file-path]::after { background-image: ${images.get(data.file)!}; }
${scope} [data-files-entry="directory"]${action}::after { background-image: ${images.get(data.folder)!}; }
${scope} [data-files-entry="directory"]${action}[aria-expanded="true"]::after { background-image: ${images.get(data.folderExpanded)!}; }
${scope} [data-catppuccin-folder-icon]::before,
${scope} [data-sidebar-right-guide] [data-sidebar-right-guide-entry="files"] > span:first-of-type::before { background-image: ${images.get(data.folder)!}; }
${scope} :is([data-row-key^="workspace:"], [data-composer-seat]) svg[data-icon^="dsw-icon-folder-close-"] { background-image: ${images.get(data.rootFolder ?? data.folder)!}; }
${scope} :is([data-row-key^="workspace:"], [data-composer-seat]) svg[data-icon^="dsw-icon-folder-open-"] { background-image: ${images.get(data.rootFolderExpanded ?? data.folderExpanded)!}; }
}`)
    const extensions = Object.entries(data.fileExtensions)
    const tiers = [
      ...new Set(extensions.map(([name]) => name.split('.').length)),
    ].sort((a, b) => a - b)
    for (const tier of tiers) {
      output.push(`@layer dsh-file-extensions.suffix-${tier} {`)
      output.push(groupedRules(extensions.filter(([name]) => name.split('.').length === tier), name => fileSelectors(scope, '$=', `.${name}`), images))
      output.push('}')
    }
    output.push('@layer dsh-file-names {', groupedRules(Object.entries(data.fileNames), name => basenameSelectors(scope, 'file', name), images), '}', '@layer dsh-file-folders {', groupedRules(Object.entries(data.folderNames), name => basenameSelectors(scope, 'directory', name), images), groupedRules(Object.entries(data.folderNamesExpanded), name => basenameSelectors(scope, 'directory', name, true), images), '}')
  }
  return `${output.join('\n')}\n`
}

async function main(): Promise<void> {
  const root = resolve(dirname(fileURLToPath(import.meta.url)), '../packages/client-ui-file-icons')
  await writeFile(resolve(root, 'src/client/icons.generated.css'), await generateIconCss(resolve(root, 'assets')))
}

if (process.argv[1] !== undefined && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  assertIsolatedRepository(resolve(import.meta.dirname, '..'))
  void main()
}
