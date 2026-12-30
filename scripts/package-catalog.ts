// @env node
import type { RepositoryPackage } from './types.ts'
import { readdir, readFile, writeFile } from 'node:fs/promises'
import { basename, join, resolve } from 'node:path'
import process from 'node:process'

/**
 * Read the runtime package manifests in stable directory order.
 * @param root Monorepo root.
 * @returns Package directories and their declared metadata.
 */
export async function readPackageCatalog(root: string): Promise<RepositoryPackage[]> {
  const packages: RepositoryPackage[] = []
  const entries = await readdir(join(root, 'packages'), { withFileTypes: true })
  for (const entry of entries.filter(entry => entry.isDirectory()).sort((a, b) => a.name.localeCompare(b.name))) {
    const directory = join(root, 'packages', entry.name)
    packages.push({
      directory,
      manifest: JSON.parse(await readFile(join(directory, 'package.json'), 'utf8')) as RepositoryPackage['manifest'],
    })
  }
  return packages
}

/**
 * Describe each package using its maintained purpose and actual internal dependencies.
 * @param packages Current runtime package manifests.
 * @returns Complete Markdown for the plugin capability index.
 */
export function renderPluginCatalog(packages: readonly RepositoryPackage[]): string {
  const names = new Map(packages.map(pkg => [
    pkg.manifest.name,
    basename(pkg.directory),
  ]))
  const rows = [...packages].sort((a, b) => basename(a.directory).localeCompare(basename(b.directory))).map(({ directory, manifest }) => {
    if (manifest.description === undefined || manifest.description.trim() === '')
      throw new Error(`${manifest.name} must describe its current capability`)
    const name = basename(directory)
    const dependencies = Object.keys(manifest.dependencies ?? {}).filter(name => names.has(name)).map(name => names.get(name)!).sort()
    const description = manifest.description.replaceAll('|', '\\|').replaceAll('\n', ' ')
    return `| [${name}](../packages/${name}/README.md) | ${description} | ${dependencies.join('、') || '—'} |`
  })
  const document = [
    '# 插件能力与依赖',
    '',
    `\`packages/\` 下共 ${packages.length} 个私有包，包含可装载插件、组合包及共享库。表中仅列内部运行依赖；完整 peer、第三方依赖与导出见各包 package.json。`,
    '',
    '本页由包清单生成：修改能力描述或依赖后运行 `pnpm docs:generate`；`pnpm check:structure` 会拒绝过期内容。',
    '',
    '| 包 | 能力 | 内部依赖 |',
    '| --- | --- | --- |',
    ...rows,
    '',
  ].join('\n')
  return document
}

if (process.argv[1] !== undefined && resolve(process.argv[1]) === import.meta.filename) {
  const root = resolve(import.meta.dirname, '..')
  await writeFile(join(root, 'docs/plugins.md'), renderPluginCatalog(await readPackageCatalog(root)))
}
