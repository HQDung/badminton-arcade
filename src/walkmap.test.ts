import { describe, expect, it } from 'vitest'
import { clipCamera, constrain, route, scenery, solids, startInside, startOutside, wallZ, type Point } from './walkmap'

const insideSolid = (p: Point, open: boolean) => solids[open ? 'open' : 'closed'].some((r) =>
  p.x > r.x0 - 0.299 && p.x < r.x1 + 0.299 && p.z > r.z0 - 0.299 && p.z < r.z1 + 0.299)

// Same stepping the lobby does: head to a waypoint, constrain every step.
function walk(from: Point, goal: Point, open: boolean) {
  const at = { ...from }
  const path = route(at, goal, open)
  let steps = 0
  for (const target of path) {
    while (Math.hypot(target.x - at.x, target.z - at.z) > 0.05 && steps++ < 4000) {
      const d = Math.hypot(target.x - at.x, target.z - at.z)
      const k = Math.min(0.1, d) / d
      at.x += (target.x - at.x) * k
      at.z += (target.z - at.z) * k
      constrain(at, open)
      expect(insideSolid(at, open)).toBe(false)
    }
  }
  return at
}

describe('walkmap', () => {
  it('walks from the forecourt through the door to the Phá bia gate', () => {
    const end = walk(startOutside, { x: 4.25, z: 7.18 }, true)
    expect(Math.hypot(end.x - 4.25, end.z - 7.18)).toBeLessThan(0.1)
  })

  it('walks back out through the door from the foyer', () => {
    const end = walk({ x: -4.25, z: 7.18 }, startOutside, true)
    expect(Math.hypot(end.x - startOutside.x, end.z - startOutside.z)).toBeLessThan(0.1)
  })

  it('cannot cross the facade away from the door', () => {
    const point = constrain({ x: 4, z: wallZ }, true)
    expect(point.z === wallZ).toBe(false)
    expect(point.z < 18.8 || point.z > 19.8).toBe(true)
    const closed = constrain({ x: 0, z: 30 }, false)
    expect(closed.z).toBeLessThanOrEqual(18.7)
  })

  it('pushes the player out of columns, chairs and door leaves', () => {
    for (const rect of [...scenery.columns, ...scenery.chairs, ...scenery.leaves]) {
      const point = constrain({ x: (rect.x0 + rect.x1) / 2, z: (rect.z0 + rect.z1) / 2 }, true)
      expect(insideSolid(point, true)).toBe(false)
    }
  })

  it('keeps the start spots walkable', () => {
    for (const [spot, open] of [[startInside, false], [startOutside, true]] as const) {
      const point = constrain({ ...spot }, open)
      expect(point).toEqual(spot)
    }
  })

  it('pulls the camera in against walls and leaves open space alone', () => {
    expect(clipCamera({ x: 8.5, z: 12 }, { x: 4, z: 0 }, true)).toBeLessThan(0.2)
    expect(clipCamera({ x: 0, z: 12 }, { x: 0, z: 5 }, true)).toBe(1)
    expect(clipCamera({ x: 0, z: 12 }, { x: 0, z: 9 }, false)).toBeCloseTo(0.766, 2)
    expect(clipCamera({ x: 0, z: 12 }, { x: 0, z: 9 }, true)).toBe(1)
    expect(clipCamera({ x: 5, z: 12 }, { x: 0, z: 9 }, true)).toBeCloseTo(0.766, 2)
  })
})
