import { describe, expect, it } from 'vitest'
import { isLeafClump } from './blockStyle'
import { bendRound, leafClumpData, softBoxData, type SoftBox } from './softShapes'

function outward({ positions, indices }: { positions: number[]; indices: number[] }) {
  let inside = 0
  for (let i = 0; i < indices.length; i += 3) {
    const [a, b, c] = [0, 1, 2].map((k) => positions.slice(indices[i + k] * 3, indices[i + k] * 3 + 3))
    const u = c.map((v, k) => v - a[k]), v = b.map((w, k) => w - a[k])
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]
    if (n[0] * a[0] + n[1] * a[1] + n[2] * a[2] <= 0) inside++
  }
  return inside
}

describe('rounded shapes', () => {
  it('stays inside the box it replaces and faces outward', () => {
    const shape = softBoxData([0, 0, 0, 0.4, 0.6, 0.3])
    expect(Math.max(...shape.positions.filter((_, i) => i % 3 === 1))).toBeCloseTo(0.3)
    expect(Math.max(...shape.positions.map(Math.abs))).toBeLessThanOrEqual(0.3 + 1e-9)
    expect(outward(shape)).toBe(0)
    expect(outward(leafClumpData(1, 0.6, 0.8))).toBe(0)
  })

  it('keeps an eye on the face when the head becomes a ball', () => {
    const head: SoftBox = [0, 1, 0, 0.4, 0.4, 0.4], eye: SoftBox = [0.1, 1.05, 0.205, 0.05, 0.06, 0.02]
    const bend = bendRound([eye, head], 'ball', 2)
    expect(bend.centre).toEqual([0, 1, 0])
    const front = softBoxData(eye, bend).positions
    for (let i = 0; i < front.length; i += 3) {
      const far = Math.hypot(front[i], front[i + 1] - 1, front[i + 2])
      expect(far).toBeGreaterThan(0.18)
      expect(far).toBeLessThan(0.23)
    }
  })

  it('takes bushes for leaves, but not walls, hedge lines or lawns', () => {
    expect(isLeafClump('#4b7f45', 1.6, 0.7, 1.6)).toBe(true)
    expect(isLeafClump('#c4d6a8', 3, 3, 3)).toBe(false)
    expect(isLeafClump('#4b7f45', 8, 3, 6)).toBe(false)
    expect(isLeafClump('#4b7f45', 2, 0.02, 2)).toBe(false)
    expect(isLeafClump('#b56e45', 1, 1, 1)).toBe(false)
  })
})
