import type { ReactNode } from 'react'
import type { ProjectRowProps } from '../src/client/slots.ts'
import { makeTranslate } from '@deepseek-ai/dsh-client-test-runtime'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { en } from '../src/client/locales.ts'
import { ProjectRow } from '../src/client/ProjectRow.tsx'

vi.mock('@deepseek-ai/dsh-client-ui-primitives/client', async importOriginal => ({
  ...await importOriginal<typeof import('@deepseek-ai/dsh-client-ui-primitives/client')>(),
  Tooltip: ({ label, children }: { label: string, children: ReactNode }) => <div data-tooltip={label}>{children}</div>,
}))
afterEach(cleanup)

function fixture(path: string, managedPath: string | undefined, others: readonly string[] = []) {
  const menu = vi.fn(() => ({}))
  const actions = vi.fn(() => null)
  const props = {
    sessionId: 'managed-session',
    useSessions: (select: (value: unknown) => unknown) => select({
      byId: {
        'managed-session': { cwd: path },
      },
    }),
    useProjection: () => undefined,
    useWorkspaces: (select: (value: unknown) => unknown) => select({
      items: [
        {
          sessionIds: ['managed-session'],
          path,
          defaultEnvironmentId: 'env',
        },
      ],
    }),
    useHost: (select: (value: unknown) => unknown) => select({ home: '/data' }),
    useManagedWorkspacePath: (select: (value: unknown) => unknown) => select(managedPath),
    useEnvironments: (select: (value: unknown) => unknown) => select([
      {
        environmentId: 'env',
        resources: others.map(path => ({ kind: 'dir', path })),
      },
    ]),
    useUnavailableDirectories: (select: (value: unknown) => unknown) => select(new Set()),
    useRemoteAccess: () => false,
    useContextMenu: () => ({ getTriggerProps: menu }),
    renderFactorySlot: actions,
    checkFolders: vi.fn(),
    t: makeTranslate(en),
  } as unknown as ProjectRowProps
  return { props, menu, actions }
}

it('labels the managed anchor default while preserving its real tooltip and action paths', () => {
  const path = '/data/workspaces/ungrouped'
  const f = fixture(path, '/data/workspaces/ungrouped')
  const view = render(<ProjectRow {...f.props} />)
  expect(screen.getByText('default')).toBeTruthy()
  expect(screen.queryByText('ungrouped')).toBeNull()
  expect(view.container.querySelector('[data-tooltip]')?.getAttribute('data-tooltip')).toContain('~/workspaces/ungrouped')
  expect(f.menu).toHaveBeenCalledWith({
    kind: 'directory',
    value: { sessionId: 'managed-session', path },
  })
  expect(f.actions).toHaveBeenCalledWith('contextMenu.button', expect.objectContaining({
    target: {
      kind: 'directory',
      value: { sessionId: 'managed-session', path },
    },
  }))
})

it('uses the same default label for expandable folders and preserves other project names', () => {
  const f = fixture('/data/workspaces/ungrouped', '/data/workspaces/ungrouped', ['/projects/ungrouped'])
  render(<ProjectRow {...f.props} />)
  fireEvent.click(screen.getByRole('button', { name: 'Main folder default, and 1 more' }))
  expect(screen.getByText('default')).toBeTruthy()
  expect(screen.getByText('ungrouped')).toBeTruthy()
})

it.each([
  ['/projects/ungrouped', '/data/workspaces/ungrouped', 'ungrouped'],
  ['/data/workspaces/default-123', '/data/workspaces/ungrouped', 'default-123'],
  ['/data/workspaces/ungrouped', undefined, 'ungrouped'],
  ['/data/Workspaces/ungrouped', '/data/workspaces/ungrouped', 'ungrouped'],
  ['/custom/dsh/workspaces/ungrouped/', '/custom/dsh/workspaces/ungrouped', 'default'],
  ['C:\\DSH\\workspaces\\ungrouped', 'c:/dsh/workspaces/ungrouped/', 'default'],
  ['\\\\Host\\Share\\ungrouped', '//host/share/ungrouped', 'default'],
])('shows %s using only the configured anchor %s', (path, managedPath, label) => {
  const f = fixture(path, managedPath)
  render(<ProjectRow {...f.props} />)
  expect(screen.getByText(label)).toBeTruthy()
})
