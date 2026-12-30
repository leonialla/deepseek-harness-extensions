import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { isOfficialModelRoute, ModelSourceBadges, modelSourceBadges, modelSourceKind } from '../src/client/index.ts'

afterEach(cleanup)

describe('model source presentation', () => {
  it.each([
    ['deepseek-v4', 'deepseek'],
    ['catalog/us.deepseek-r1', 'deepseek'],
    ['global.anthropic.claude-4', 'fenced'],
    ['openai/gpt-5', 'fenced'],
    ['catalog/gemini-3', 'fenced'],
    ['my-alias', 'other'],
    ['deepseekish', 'other'],
  ] as const)('classifies catalog identifier %s as %s', (id, expected) => {
    expect(modelSourceKind(id)).toBe(expected)
  })

  it('distinguishes the official endpoint from a custom endpoint with the same provider id', () => {
    expect(isOfficialModelRoute({ id: 'deepseek-official' })).toBe(true)
    expect(isOfficialModelRoute({ id: 'deepseek-account' })).toBe(true)
    expect(isOfficialModelRoute({ id: 'deepseek-official', customEndpoint: true })).toBe(false)
    expect(isOfficialModelRoute({ id: 'custom-provider' })).toBe(false)
  })

  it('renders route and family facts in order and omits badges for an official DeepSeek model', () => {
    const labels = { external: 'External route', fenced: 'Family notice', other: 'Other family' }
    const badges = modelSourceBadges('other', true, labels)
    const view = render(<ModelSourceBadges badges={badges} />)
    expect(screen.getAllByText(/External route|Other family/u).map(element => element.textContent)).toEqual(['External route', 'Other family'])
    view.rerender(<ModelSourceBadges badges={modelSourceBadges('deepseek', false, labels)} />)
    expect(view.container.textContent).toBe('')
  })
})
