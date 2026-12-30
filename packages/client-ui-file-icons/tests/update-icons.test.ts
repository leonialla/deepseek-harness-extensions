import { createHash } from 'node:crypto'
import { strToU8, zipSync } from 'fflate'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { extractIconResources, fetchIconResource, parseIconRelease } from '../../../scripts/update-file-icons.ts'

function archive(svg = '<svg xmlns="http://www.w3.org/2000/svg"><path d="M0 0"/></svg>'): Uint8Array {
  const theme = JSON.stringify({
    file: 'file',
    folder: 'file',
    folderExpanded: 'file',
    fileNames: {},
    fileExtensions: {},
    folderNames: {},
    folderNamesExpanded: {},
    iconDefinitions: {
      file: { iconPath: './icons/file.svg' },
    },
  })
  return zipSync({
    'extension/package.json': strToU8(JSON.stringify({
      name: 'catppuccin-vsc-icons',
      publisher: 'Catppuccin',
      version: '1.26.0',
      license: 'MIT',
    })),
    'extension/LICENSE.txt': strToU8('MIT License'),
    'extension/dist/latte/theme.json': strToU8(theme),
    'extension/dist/mocha/theme.json': strToU8(theme),
    'extension/dist/latte/icons/file.svg': strToU8(svg),
    'extension/dist/mocha/icons/file.svg': strToU8(svg),
    'extension/dist/main.cjs': strToU8('throw new Error("Extension code must not run")'),
    '../escape.txt': strToU8('not a resource'),
  })
}

describe('official icon resource update', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('retries a transient connection failure and preserves permanent HTTP failures', async () => {
    const request = vi.fn().mockRejectedValueOnce(new TypeError('Connection reset')).mockResolvedValueOnce(new Response('resource'))
    vi.stubGlobal('fetch', request)
    expect(new TextDecoder().decode(await fetchIconResource('https://open-vsx.org/resource'))).toBe('resource')
    expect(request).toHaveBeenCalledTimes(2)
    request.mockReset().mockResolvedValue(new Response('', { status: 404 }))
    await expect(fetchIconResource('https://open-vsx.org/missing')).rejects.toThrow('HTTP 404')
    expect(request).toHaveBeenCalledOnce()
  })

  it('accepts only immutable URLs belonging to the official publisher', () => {
    const release = {
      namespace: 'Catppuccin',
      name: 'catppuccin-vsc-icons',
      version: '1.26.0',
      files: { download: 'https://open-vsx.org/api/Catppuccin/catppuccin-vsc-icons/1.26.0/file/icons.vsix', sha256: 'https://open-vsx.org/api/Catppuccin/catppuccin-vsc-icons/1.26.0/file/icons.sha256' },
    }
    expect(parseIconRelease(release).version).toBe('1.26.0')
    expect(() => parseIconRelease({
      ...release,
      files: { ...release.files, download: 'https://example.com/icons.vsix' },
    })).toThrow('outside the official release')
  })

  it('extracts only artwork and association data after checksum verification', () => {
    const bytes = archive()
    const checksum = createHash('sha256').update(bytes).digest('hex')
    const files = extractIconResources(bytes, checksum, '1.26.0')
    expect([
      ...files.keys(),
    ].sort()).toEqual([
      'LICENSE.catppuccin.txt',
      'latte/icons/file.svg',
      'latte/theme.json',
      'mocha/icons/file.svg',
      'mocha/theme.json',
    ])
    expect(() => extractIconResources(bytes, '0'.repeat(64), '1.26.0')).toThrow('SHA-256 verification failed')
  })

  it('rejects executable or externally loaded SVG content', () => {
    const bytes = archive('<svg><script>alert(1)</script></svg>')
    expect(() => extractIconResources(bytes, createHash('sha256').update(bytes).digest('hex'), '1.26.0')).toThrow('not an offline SVG')
  })
})
