/** REA discovery and sample-state guidance stays conditional on the current task. */
import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { REA_STARTING_TOOLS, REA_TOOLS_DESCRIPTION } from '../src/starting-tools.ts'

const persona = readFileSync(new URL('../../modes/presets/reverse.patch.yml', import.meta.url), 'utf8')

it('names every starting tool in the tool description, in the order the first call enables them', () => {
  let previous = -1
  for (const tool of REA_STARTING_TOOLS) {
    const at = REA_TOOLS_DESCRIPTION.indexOf(tool)
    expect(at, `${tool} is missing from the rea_tools description`).toBeGreaterThan(previous)
    previous = at
  }
  // The description has to state the stateful contract, because the persona relies on it instead of repeating it.
  expect(REA_TOOLS_DESCRIPTION).toContain('open the sample first')
  expect(REA_TOOLS_DESCRIPTION).toContain('reset closes')
})

it('uses task-matched skills and supports existing evidence without forcing a backend call', () => {
  expect(persona).toContain('Load a matching skill before its workflow')
  expect(persona).toContain('general questions, or an unavailable backend')
  expect(persona).not.toContain('Start every sample analysis')
  expect(persona).not.toContain('do not search the catalog first')
  expect(REA_TOOLS_DESCRIPTION).toContain('Enable only the subset needed')
  expect(REA_TOOLS_DESCRIPTION).toContain('unless it is already loaded')
  expect(REA_TOOLS_DESCRIPTION).toContain('only when project writes are requested and permitted')
})
