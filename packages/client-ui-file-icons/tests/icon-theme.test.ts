// @vitest-environment jsdom
import { copyFile, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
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
    // Exercise the real selector compiler and competing associations on a compact theme.
    // Running every third-party selector through jsdom measures its matcher rather than this behavior.
    const fixture = await mkdtemp(resolve(tmpdir(), 'dsh-icon-selectors-'))
    let css: string
    try {
      for (const flavor of ['latte', 'mocha'] as const) {
        const data = parseIconManifest(JSON.parse(await readFile(resolve(selected, flavor, 'theme.json'), 'utf8')))
        data.fileExtensions = Object.fromEntries(Object.entries(data.fileExtensions).filter(([name]) => ['xlsx', 'ts', 'd.ts', 'json'].includes(name)))
        data.fileNames = { 'package.json': data.fileNames['package.json']! }
        data.folderNames = {}
        data.folderNamesExpanded = {}
        const used = new Set([
          data.file,
          data.folder,
          data.folderExpanded,
          data.rootFolder,
          data.rootFolderExpanded,
          ...Object.values(data.fileExtensions),
          ...Object.values(data.fileNames),
        ])
        data.iconDefinitions = Object.fromEntries(Object.entries(data.iconDefinitions).filter(([name]) => used.has(name)))
        await mkdir(resolve(fixture, flavor, 'icons'), { recursive: true })
        for (const definition of Object.values(data.iconDefinitions))
          await copyFile(resolve(selected, flavor, definition.iconPath), resolve(fixture, flavor, definition.iconPath))
        await writeFile(resolve(fixture, flavor, 'theme.json'), JSON.stringify(data))
      }
      css = await generateIconCss(fixture)
    }
    finally {
      await rm(fixture, { recursive: true, force: true })
    }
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
      document.body.toggleAttribute('data-ds-dark-theme', flavor === 'mocha')
      const artworkFor = (markup: string, target: string): string | undefined => {
        document.body.innerHTML = markup
        const node = document.querySelector(target)!
        return rules.filter(rule => rule[1]!.trim().split(',\n').some(selector => node.matches(selector.replace(/::(?:after|before)$/u, '')))).at(-1)?.[2]
      }
      const spreadsheet = await image('ms-excel')
      expect(artworkFor('<div data-presented-file><button title="report.xlsx"></button><span></span></div>', 'span')).toBe(spreadsheet)
      expect(artworkFor('<span data-catppuccin-file-path="report.xlsx"></span>', 'span')).toBe(spreadsheet)
      expect(artworkFor('<div data-files-entry="file" data-files-path="report.xlsx"><div><button type="button"></button></div></div>', 'button')).toBe(spreadsheet)
      expect(artworkFor('<div data-presented-file><button title="a.d.ts"></button><span></span></div>', 'span')).toBe(await image('typescript-def'))
      for (const path of ['package.json', '/project/package.json', 'C:\\project\\package.json'])
        expect(artworkFor(`<div data-presented-file><button></button><span data-catppuccin-file-path="${path}"></span></div>`, 'span')).toBe(await image('package-json'))
      const artwork = (selector: string): string | undefined => rules.find(rule => rule[1]!.trim().split(',\n').includes(selector))?.[2]
      expect(artwork(`${scope} [data-presented-file] > button[title] + span::after`)).toBe(await image('_file'))
      const folder = await image('_folder')
      expect(artwork(`${scope} [data-catppuccin-folder-icon]::before`)).toBe(folder)
      expect(artwork(`${scope} [data-sidebar-right-guide] [data-sidebar-right-guide-entry="files"] > span:first-of-type::before`)).toBe(folder)
      expect(artwork(`${scope} :is([data-row-key^="workspace:"], [data-composer-seat]) svg[data-icon^="dsw-icon-folder-close-"]`)).toBe(await image('_root'))
      expect(artwork(`${scope} :is([data-row-key^="workspace:"], [data-composer-seat]) svg[data-icon^="dsw-icon-folder-open-"]`)).toBe(await image('_root_open'))
    }
  })
})
