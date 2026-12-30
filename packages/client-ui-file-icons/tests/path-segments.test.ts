import { expect, it } from 'vitest'
import { pathSegments } from '../src/client/path-segments.ts'

it('keeps workspace and nested directory coordinates while the file opens its parent', () => {
  expect(pathSegments('/work/project/src/client/file.ts', '/work/project')).toEqual([
    {
      label: 'project',
      path: '/work/project',
      directory: '/work/project',
      file: false,
    },
    {
      label: 'src',
      path: '/work/project/src',
      directory: '/work/project/src',
      file: false,
    },
    {
      label: 'client',
      path: '/work/project/src/client',
      directory: '/work/project/src/client',
      file: false,
    },
    {
      label: 'file.ts',
      path: '/work/project/src/client/file.ts',
      directory: '/work/project/src/client',
      file: true,
    },
  ])
})

it('retains Unicode names, Windows drives and UNC shares without treating a similar prefix as a workspace', () => {
  expect(pathSegments('C:\\work\\资料\\file.md', 'C:\\work')[1]).toEqual({
    label: '资料',
    path: 'C:/work/资料',
    directory: 'C:/work/资料',
    file: false,
  })
  expect(pathSegments('\\\\server\\share\\dir\\a.txt', undefined)[0]?.path).toBe('//server/share')
  expect(pathSegments('/work/project-old/a.txt', '/work/project')[0]?.path).toBe('/')
  expect(pathSegments('/a.txt', '/').at(-1)?.directory).toBe('/')
})
