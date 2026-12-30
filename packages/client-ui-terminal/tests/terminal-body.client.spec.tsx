import type { TerminalViewState } from '@deepseek-ai/dsh-api-terminal-controller/client'
import type { TerminalHandBackOutcome, WebTerminalId } from '@deepseek-ai/dsh-api-terminal-controller/types'
import type { ThemeSnapshot } from '@dsh-extensions/client-ui-theme/client'
import type { ITheme } from '@xterm/xterm'
import type { TerminalBodyProps } from '../src/client/terminal.tsx'
import { makeTranslate } from '@deepseek-ai/dsh-client-test-runtime'
import { cleanup, render } from '@testing-library/react'
// @vitest-environment jsdom
/** Terminal startup, title editing and xterm's screen lifetime. */
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { en } from '../src/client/locales.ts'
import { TerminalBody } from '../src/client/terminal.tsx'
import { DEFAULT_TERMINAL_APPEARANCE } from '../src/palette.ts'

const fake = vi.hoisted(() => ({
  terminals: [] as FakeTerminal[],
  dimensions: { cols: 120, rows: 40 },
}))
class FakeTerminal {
  options: { disableStdin?: boolean, theme?: ITheme, fontFamily?: string, fontSize?: number, fontWeight?: import('@xterm/xterm').FontWeight }
  textarea: HTMLTextAreaElement | undefined = document.createElement('textarea')
  /** Every data subscriber; the emulator sends each delivery to all of them. */
  readonly dataListeners: ((data: string) => void)[] = []
  /** Text the emulator sends while handling an input event, as its own textarea handler does. */
  synchronousInput: string | undefined
  readonly disposeInput = vi.fn()
  readonly parser = {
    registerOscHandler: vi.fn(() => ({
      dispose: vi.fn(),
    })),
  }

  renderFrame: (() => void) | undefined
  readonly disposeRender = vi.fn(() => {
    this.renderFrame = undefined
  })

  readonly onRender = vi.fn((listener: () => void) => {
    this.renderFrame = listener
    return { dispose: this.disposeRender }
  })

  readonly refresh = vi.fn()
  readonly rows = 24
  readonly resize = vi.fn()
  readonly reset = vi.fn()
  readonly focus = vi.fn()
  readonly dispose = vi.fn()
  readonly write = vi.fn((_data: string, callback: () => void) => {
    callback()
  })

  readonly loadAddon = vi.fn((_addon: { dispose?: () => void }) => {})
  constructor(options: object) {
    this.options = options

    fake.terminals.push(this)
  }

  open(node: HTMLElement) {
    node.appendChild(this.textarea!)
    // xterm registers this listener when it opens, before the component wires its own.
    this.textarea!.addEventListener('input', () => {
      if (this.synchronousInput !== undefined)
        this.emitData(this.synchronousInput)
    })
  }

  onData(listener: (data: string) => void) {
    this.dataListeners.push(listener)
    return {
      dispose: () => {
        const index = this.dataListeners.indexOf(listener)
        if (index >= 0)
          this.dataListeners.splice(index, 1)
        this.disposeInput()
      },
    }
  }

  /** A delivery from the emulator, or its own input path: xterm.input() throws text back here. */
  emitData(data: string) {
    for (const listener of [...this.dataListeners])
      listener(data)
  }

  input(data: string) {
    this.emitData(data)
  }
}
vi.mock('@xterm/xterm', () => ({
  Terminal: class {
    constructor(options: object) { return new FakeTerminal(options) }
  },
}))
vi.mock('@xterm/addon-ligatures/lib/addon-ligatures.mjs', () => ({ LigaturesAddon: class {
  options: object | undefined; constructor(options?: object) {
    this.options = options
  };

  dispose = vi.fn()
} }))
vi.mock('@xterm/addon-fit', () => ({ FitAddon: class {
  proposeDimensions() {
    return fake.dimensions
  }
} }))

const disconnect = vi.fn()
let boxWidth = 800
let boxHeight = 600
beforeEach(() => {
  fake.terminals.length = 0
  fake.dimensions = { cols: 120, rows: 40 }
  boxWidth = 800
  boxHeight = 600
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockImplementation(() => boxWidth)
  vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockImplementation(() => boxHeight)
  vi.stubGlobal('ResizeObserver', class {
    observe() {} disconnect = disconnect
  })
})
afterEach(() => {
  cleanup()

  vi.restoreAllMocks()

  vi.unstubAllGlobals()

  disconnect.mockClear()
})

const info = {
  id: 'terminal' as WebTerminalId,
  title: 'bash',
  shell: {
    path: '/bin/bash',
    name: 'bash',
    args: ['-i'],
  },
  cwd: '/workspace',
  cols: 80,
  rows: 24,
  state: 'running' as const,
  exitCode: null,
  origin: 'user' as const,
  control: 'user' as const,
}
const environment = {
  cwd: '/workspace',
  maxCols: 200,
  maxRows: 100,
  scrollback: 1000,
  maxInputBytes: 1000,
  maxBufferedBytes: 100_000,
}
const idle: TerminalViewState = { phase: 'idle', writable: false, environment }
function mount(initial: TerminalViewState | undefined = idle, dictionary = en) {
  let state: TerminalViewState | undefined = initial
  let visible = true
  let theme: ThemeSnapshot = {
    fontFamilyOptions: [],
    preference: 'light',
    sunLocation: 'auto',
    fontSizes: { text: 14, code: 11, terminal: 13 },
    fontFamilies: { text: '', code: '', terminal: '' },
    codeFontWeight: 'normal',
    codeFontLigatures: false,
    terminalFontWeight: 'normal',
    terminalFontLigatures: false,
    active: { id: 'light', colorScheme: 'light', tokens: {} },
    themes: [],
    revision: 0,
  }
  const detach = vi.fn()
  const model = {
    mount: vi.fn(() => detach),
    refresh: vi.fn(async () => {}),
    rename: vi.fn(async () => {}),
    connect: vi.fn(),
    write: vi.fn(),
    resize: vi.fn(),
    acknowledge: vi.fn(),
    handBack: vi.fn(async (_confirmed: boolean): Promise<TerminalHandBackOutcome> => 'returned'),
  }
  const openTab = vi.fn()
  const tab = () => ({
    tab: {
      id: 'tab',
      title: 'Terminal',
      visible,
      actions: { openTab },
    },
  })
  // The test supplies the owner and model hooks consumed here; the remaining slot props are framework-owned.
  const props = {
    view: () => model,
    useTerminal: (_key: string, select?: (value: TerminalViewState | undefined) => unknown) => select === undefined
      ? state
      : select(state),
    useAppearance: (select: (value: typeof DEFAULT_TERMINAL_APPEARANCE) => unknown) => select(DEFAULT_TERMINAL_APPEARANCE),
    useTypography: (select: (value: ThemeSnapshot) => unknown) => select(theme),
    useTheme: (select: (value: ThemeSnapshot) => unknown) => select(theme),
    useTabInfo: tab,
    t: makeTranslate(dictionary),
  } as TerminalBodyProps
  const view = render(<TerminalBody {...props} />)
  return {
    view,
    props,
    model,
    detach,
    openTab,
    changeTheme(next: Partial<ThemeSnapshot> = {}) {
      theme = {
        ...theme,
        ...next,
        revision: theme.revision + 1,
      }
      view.rerender(<TerminalBody {...props} />)
    },
    update(next: TerminalViewState | undefined, shown = visible) {
      state = next
      visible = shown
      view.rerender(<TerminalBody {...props} />)
    },
  }
}

it('applies the terminal font list and size and refits without replacing the terminal', () => {
  const state: TerminalViewState = {
    ...idle,
    info,
    phase: 'connected',
    writable: true,
  }
  const h = mount(state)
  const terminal = fake.terminals[0]!
  const stack = 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace'
  expect(terminal.options.fontFamily).toBe(stack)
  h.model.resize.mockClear()
  h.changeTheme({
    fontFamilies: { text: '"Inter"', code: '', terminal: '' },
  })
  expect(h.model.resize).not.toHaveBeenCalled()
  fake.dimensions = { cols: 100, rows: 30 }
  h.changeTheme({
    fontFamilies: { text: '', code: '', terminal: '"MesloLGS NF"' },
  })
  expect(terminal.options.fontFamily).toBe(`"MesloLGS NF", ${stack}`)
  expect(h.model.resize).toHaveBeenCalledWith(100, 30)
  h.model.resize.mockClear()
  h.update(state, false)
  h.changeTheme({
    fontFamilies: { text: '', code: '', terminal: '' },
  })
  expect(terminal.options.fontFamily).toBe(stack)
  expect(h.model.resize).not.toHaveBeenCalled()
  h.update(state, true)
  expect(terminal.options.fontSize).toBe(13)
  fake.dimensions = { cols: 90, rows: 25 }
  h.changeTheme({
    fontSizes: { text: 14, code: 11, terminal: 16 },
  })
  expect(terminal.options.fontSize).toBe(16)
  expect(h.model.resize).toHaveBeenCalledWith(90, 25)
  h.changeTheme({ terminalFontWeight: 450, terminalFontLigatures: true })
  expect(terminal.options.fontWeight).toBe(450)
  const ligatures = terminal.loadAddon.mock.calls.at(-1)![0]
  expect(ligatures).toBeDefined()
  const features = '\'cv01\', \'cv02\', \'ss01\' on, \'calt\' off'
  h.changeTheme({ terminalFontLigatures: features })
  expect(ligatures.dispose).toHaveBeenCalledOnce()
  expect(terminal.loadAddon.mock.calls.at(-1)![0]).toMatchObject({
    options: { fontFeatureSettings: features },
  })
  h.changeTheme({ terminalFontLigatures: false })
  expect(ligatures.dispose).toHaveBeenCalledOnce()
  h.changeTheme({ terminalFontLigatures: true })
  const restored = terminal.loadAddon.mock.calls.at(-1)![0]
  expect(fake.terminals).toEqual([terminal])
  expect(terminal.dispose).not.toHaveBeenCalled()
  h.view.unmount()
  expect(restored.dispose).toHaveBeenCalledOnce()
})
