import { FISH_LOGO_PATH } from '@deepseek-ai/dsh-client-ui-primitives/client'
/** The source film retains ink through two recoils before the final impact. */
import { describe, expect, it } from 'vitest'
import { inkGeometry, inkState, whalePath } from '../src/client/ink-motion.ts'

describe('ink startup motion', () => {
  it('leaves more ink behind after each recoil and turns dark only after the whale is white', () => {
    expect(inkGeometry(0, -4).stream).toBe('')
    expect(inkState(0).fill).toBe(0)
    expect(inkState(2.86).fill).toBeGreaterThan(inkState(3.6).fill)
    expect(inkState(3.6).fill).toBeGreaterThan(0)
    expect(inkState(5.32).fill).toBeGreaterThan(inkState(6.2).fill)
    expect(inkState(6.2).fill).toBeGreaterThan(inkState(3.6).fill)
    expect(inkState(3.16).retreat).toBeGreaterThan(inkState(5.7).retreat)
    expect(inkState(6.2).shade).toBeGreaterThan(inkState(3.6).shade)
    expect(inkState(8.8).fill).toBeGreaterThanOrEqual(1)
    expect(inkState(8.8).impact).toBe(false)
    expect(inkState(9.04).impact).toBe(true)
    expect(inkGeometry(9.04, -4).stream).toBe('')
  })

  it('darkens the backdrop monotonically through both retreats', () => {
    let previous = inkState(0)
    for (let frame = 1; frame <= 600; frame++) {
      const next = inkState(frame / 60)
      expect(next.shade).toBeGreaterThanOrEqual(previous.shade)
      expect(next.shade - previous.shade).toBeLessThan(0.05)
      previous = next
    }
    expect(previous.shade).toBe(1)
  })

  it('turns the whale into each jet, bends its tail and restores the original artwork at impact', () => {
    const pose = (t: number) => whalePath(FISH_LOGO_PATH, t)
    expect(pose(0)).toBe(FISH_LOGO_PATH)
    expect(pose(9.04)).toBe(FISH_LOGO_PATH)
    for (const [recoil, kick] of [
      [2.28, 2.99],
      [4.46, 5.46],
    ] as const) {
      const pushed = pose(recoil)
      const resisting = pose(kick)
      const bounds = (path: string) => [
        ...path.matchAll(/(-?[0-9.]+) -?[0-9.]+/gu),
      ].map(point => Number(point[1]))
      expect(Math.min(...bounds(resisting))).toBeLessThan(Math.min(...bounds(pushed)) - 1)
      expect(resisting.split('Z')).toHaveLength(FISH_LOGO_PATH.split('Z').length)
      expect(resisting).not.toMatch(/NaN|Infinity/u)
    }
  })

  it.each([
    [
      2.28,
      [2.25, 24.5263, 0.4603, 17.9904],
    ],
    [
      2.99,
      [-1.0224, 20.2602, -0.7509, 14.7892],
    ],
    [
      5.46,
      [-0.3476, 21.4686, -1.8705, 13.644],
    ],
    [
      8.8,
      [-0.0044, 23.0453, 0.0595, 17.3594],
    ],
  ] as const)('preserves the original whale silhouette extents at %s seconds', (time, expected) => {
    const points = [
      ...whalePath(FISH_LOGO_PATH, time).matchAll(/(-?[0-9.]+) (-?[0-9.]+)/gu),
    ]
    const x = points.map(point => Number(point[1]))
    const y = points.map(point => Number(point[2]))
    expect([
      Math.min(...x),
      Math.max(...x),
      Math.min(...y),
      Math.max(...y),
    ]).toEqual(expected)
  })

  it('maintains one continuous stream and finite coordinates through both retreats at narrow and wide viewport sizes', () => {
    for (const left of [-1.45, -3.818, -6.16]) {
      for (let frame = 0; frame < 288; frame++) {
        const geometry = inkGeometry(9.6 * frame / 287, left)
        expect([geometry.stream, geometry.pool, ...geometry.threads].join('')).not.toMatch(/NaN|Infinity/u)
        if (geometry.stream)
          expect(geometry.stream.match(/M/gu)).toHaveLength(1)
      }
    }
  })
})
