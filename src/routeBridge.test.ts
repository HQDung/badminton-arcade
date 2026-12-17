import { describe, expect, it } from 'vitest'
import { cemeteryBridge, cemeteryBridgeFoot, cemeteryKeeper, cemeteryKeeperSpot, cityStops, nearbyCityStop, route, walkSurfaceY } from './walkmap'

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

  it('puts Keeper Từ on the footbridge, within reach of where Quick Play and a lost night leave the visitor', () => {
    const { x0, x1, z0, z1 } = cemeteryBridge
    expect(cemeteryKeeper.x).toBeGreaterThan(x0)
    expect(cemeteryKeeper.x).toBeLessThan(x1)
    expect(cemeteryKeeper.z).toBeGreaterThan(z0)
    expect(cemeteryKeeper.z).toBeLessThan(z1)
    expect(walkSurfaceY(cemeteryKeeper.x, cemeteryKeeper.z)).toBeGreaterThan(0)
    expect(Math.hypot(cemeteryKeeper.x - cemeteryKeeperSpot.x, cemeteryKeeper.z - cemeteryKeeperSpot.z)).toBeLessThanOrEqual(3.2)
    // The stop covers the bridge so the keeper's card can open out on the planks.
    expect(nearbyCityStop(cemeteryKeeper)).toBe('nghia-trang')
    expect(nearbyCityStop(cemeteryKeeperSpot)).toBe('nghia-trang')
    // The middle of the planks stays clear of him for the walker.
    expect(Math.abs(cemeteryKeeper.x - (x0 + x1) / 2)).toBeGreaterThan(0.8)
    const path = route({ x: 0, z: 30 }, cemeteryKeeperSpot, true)
    expect(Math.hypot(path[path.length - 1].x - cemeteryKeeperSpot.x, path[path.length - 1].z - cemeteryKeeperSpot.z)).toBeLessThan(1.5)
  })
})
