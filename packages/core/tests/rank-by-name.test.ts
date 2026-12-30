import { describe, expect, it } from 'vitest'
import { rankByName } from '../src/index.ts'

describe('named item ranking', () => {
  it('preserves the input identity for an empty query', () => {
    const items = [
      { name: 'model' },
    ]
    expect(rankByName(items, '')).toBe(items)
  })

  it('matches ordered subsequences case-insensitively and rejects missing or reversed characters', () => {
    const items = [
      { name: 'DeepSeek' },
      { name: 'desk' },
      { name: 'other' },
    ]
    expect(rankByName(items, 'DSK')).toEqual([items[1], items[0]])
    expect(rankByName(items, 'kds')).toEqual([])
    expect(rankByName(items, 'a very long query')).toEqual([])
  })

  it('ranks prefix hits before later alignments and preserves equal-score source order', () => {
    const items = [
      { name: 'x-mode' },
      { name: 'model', order: 1 },
      { name: 'model', order: 2 },
    ]
    expect(rankByName(items, 'mod')).toEqual([items[1], items[2], items[0]])
  })

  it('searches localized display labels and keeps the original candidates unchanged', () => {
    const items = [
      { name: 'reverse', label: '逆向分析' },
      { name: 'writing', label: '写作' },
    ]
    expect(rankByName(items, '逆分')).toEqual([items[0]])
    expect(items.map(item => item.name)).toEqual(['reverse', 'writing'])
  })
})
