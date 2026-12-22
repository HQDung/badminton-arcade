import { describe, expect, it } from 'vitest'
import { cemeteryBridge, cemeteryBridgeFoot, cityStops, route } from './walkmap'

describe('route to the cemetery bridge foot', () => {
  const starts = [
    { x: 0, z: 30 }, { x: -58, z: 30 }, { x: -97, z: 22 }, { x: -97, z: 25.2 }, { x: -100, z: 29 },
    { x: -73, z: 38 }, { x: -140, z: 28 }, { x: 4, z: 22 },
  ]
  for (const from of starts) {
    it(`reaches the bridge foot from ${from.x},${from.z}`, () => {
      const path = route(from, cemeteryBridgeFoot, true)
      expect(path.length).toBeGreaterThan(0)
      for (const point of path) expect(Number.isFinite(point.x) && Number.isFinite(point.z)).toBe(true)
      expect(Math.hypot(path[path.length - 1].x - cemeteryBridgeFoot.x, path[path.length - 1].z - cemeteryBridgeFoot.z)).toBeLessThan(1.5)
    })
  }
  it('knows the food street is on the way', () => {
    expect(cityStops['am-thuc'].x).toBeLessThan(0)
  })
})
