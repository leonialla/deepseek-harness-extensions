import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { generateIconCss, parseIconManifest, resolveIconAssets } from '../../../scripts/generate-file-icons.ts'

const minimal = {
  file: 'file',
  folder: 'folder',
  folderExpanded: 'folder',
  fileExtensions: { ts: 'file' },
  fileNames: {},
  folderNames: {},
  folderNamesExpanded: {},
  iconDefinitions: {
    file: { iconPath: './icons/file.svg' },
    folder: { iconPath: './icons/folder.svg' },
  },
}

describe('catppuccin resource generation', () => {
  it('rejects missing artwork and paths outside the icon directory', () => {
    expect(() => parseIconManifest({
      ...minimal,
      fileNames: { 'readme.md': 'missing' },
    })).toThrow('Missing Catppuccin artwork')
    expect(() => parseIconManifest({ ...minimal, rootFolder: 'missing-root' })).toThrow('Missing Catppuccin artwork: missing-root')
    expect(() => parseIconManifest({
      ...minimal,
      iconDefinitions: {
        file: { iconPath: '../file.svg' },
      },
    })).toThrow()
  })

  it('generates offline artwork and separate precedence layers for both palettes', async () => {
    const css = await generateIconCss(resolve(import.meta.dirname, '../assets'))
    expect(css).toContain('data:image/svg+xml;base64,')
    expect(css).toContain('@layer dsh-file-extensions.suffix-2')
    expect(css).toContain('@layer dsh-file-names')
    expect(css).toContain('html body[data-ds-dark-theme]')
    expect(css).toContain('[data-files-path$="/package.json" i]')
    expect(css).toContain('[aria-expanded="true"]::after')
    expect(css).not.toContain('background-image: undefined')
    expect(css).not.toContain('url("http')
  })

  it('shares file and folder artwork across navigation, tab titles and delivery cards', async () => {
    const assets = resolve(import.meta.dirname, '../assets')
    const selected = await resolveIconAssets(assets)
    const css = await generateIconCss(assets)
    const rules = [
      ...css.matchAll(/([^{}]+)\{ background-image: ([^}]+); \}/gu),
    ]
    for (const flavor of ['latte', 'mocha'] as const) {
      const scope = flavor === 'latte'
        ? 'html body'
        : 'html body[data-ds-dark-theme]'
      const image = async (name: string): Promise<string> => {
        const svg = await readFile(resolve(selected, flavor, `icons/${name}.svg`))
        return `url("data:image/svg+xml;base64,${svg.toString('base64')}")`
      }
      const artwork = (selector: string): string | undefined => rules.find(rule => rule[1]!.trim().split(',\n').includes(selector))?.[2]
      const spreadsheet = await image('ms-excel')
      expect(artwork(`${scope} [data-presented-file] > button[title$=".xlsx" i] + span::after`)).toBe(spreadsheet)
      expect(artwork(`${scope} [data-catppuccin-file-path$=".xlsx" i]::after`)).toBe(spreadsheet)
      expect(artwork(`${scope} [data-files-entry="file"][data-files-path$=".xlsx" i] > div > :is([type="button"], span[aria-disabled="true"])::after`)).toBe(spreadsheet)
      expect(artwork(`${scope} [data-presented-file] > button[title$=".d.ts" i] + span::after`)).toBe(await image('typescript-def'))
      for (const match of ['="package.json"', '$="/package.json"', '$="\\\\package.json"'])
        expect(artwork(`${scope} [data-presented-file] > button[title${match} i] + span::after`)).toBe(await image('package-json'))
      expect(artwork(`${scope} [data-presented-file] > button[title] + span::after`)).toBe(await image('_file'))
      const folder = await image('_folder')
      expect(artwork(`${scope} [data-catppuccin-folder-icon]::before`)).toBe(folder)
      expect(artwork(`${scope} [data-sidebar-right-guide] [data-sidebar-right-guide-entry="files"] > span:first-of-type::before`)).toBe(folder)
      expect(artwork(`${scope} :is([data-row-key^="workspace:"], [data-composer-seat]) svg[data-icon^="dsw-icon-folder-close-"]`)).toBe(await image('_root'))
      expect(artwork(`${scope} :is([data-row-key^="workspace:"], [data-composer-seat]) svg[data-icon^="dsw-icon-folder-open-"]`)).toBe(await image('_root_open'))
    }
  })
})
