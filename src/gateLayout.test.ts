import { describe, expect, it } from 'vitest'
import { approachesGate, farGate, gateArea, gateArrival, gateBridge, gateMouth, gateFloor, gatePots, gateShelf, gateSolids, nearbyGate, onGatePier } from './gateLayout'
import { openness } from './gatePortal.hot'
import { walkPolyline } from './robotWalk'
import { cemeteryBridge, cemeteryIsland, cityBridge, citySolids, cityStops, constrain, dockSurfaceY, festivalZ, fishingSpot, route, solids, startOutside, walkSurfaceY, type Point, type Rect } from './walkmap'
import { wharfBridge, wharfDeck, wharfJetty } from './wharfLayout'

const touch = (a: Rect, b: Rect) => a.x0 < b.x1 && a.x1 > b.x0 && a.z0 < b.z1 && a.z1 > b.z0
/** Walks there the way the game does, and checks that every step stays dry. */
function walk(from: Point, to: Point) {
  const path = route(from, to, true)
  expect(path.length).toBeGreaterThan(0)
  for (const [i, b] of path.entries()) {
    const a = i ? path[i - 1] : from, far = Math.hypot(b.x - a.x, b.z - a.z)
    for (let d = 0; d <= far; d += 0.2) {
      const p = { x: a.x + (b.x - a.x) * d / (far || 1), z: a.z + (b.z - a.z) * d / (far || 1) }, at = constrain({ ...p }, true)
      expect(Math.hypot(at.x - p.x, at.z - p.z), `${p.x.toFixed(1)},${p.z.toFixed(1)}`).toBeLessThan(0.25)
    }
  }
  const { stalled, remaining } = walkPolyline(from, path)
  expect(stalled).toBe(false)
  expect(remaining).toBeLessThan(0.3)
}

describe('the gate on its own bridge', () => {
  it('takes the crossing the cemetery left, clear of the island that moved and of the wharf', () => {
    expect(gateBridge.z1 - gateBridge.z0).toBeGreaterThan(gateBridge.x1 - gateBridge.x0)
    for (const other of [cemeteryIsland, cemeteryBridge, wharfBridge, wharfDeck, wharfJetty]) expect(touch(gateArea, other)).toBe(false)
    // Stepping off the bridge one is on the city's own ground.
    const shore = { x: gateMouth.x, z: gateMouth.z }
    expect(constrain({ ...shore }, true)).toEqual(shore)
  })

  it('has nothing else standing on it', () => {
    const others = citySolids.filter((rect) => !gateSolids.includes(rect))
    for (const rect of gateSolids) expect(solids.open).toContain(rect)
    for (const ground of [gateBridge, gateFloor]) expect(others.filter((rect) => touch(ground, rect))).toEqual([])
  })
  it('can be walked to and from everywhere, dry shod', () => {
    for (const other of [startOutside, cityStops.square, cityStops.grocery, fishingSpot]) { walk(other, gateArrival); walk(gateArrival, other) }
  })
  it('ends a trip on the stones before the arch, where the other world already shows faintly', () => {
    const shows = openness(gateArrival.z - farGate.z, 0)
    expect(shows).toBeGreaterThan(0.6)
    expect(shows).toBeLessThan(0.95)
    expect(constrain({ ...gateArrival }, true)).toEqual(gateArrival)
  })
  it('lets one stand before the gate, the shelf and each pot', () => {
    expect(nearbyGate(gateArrival)).toBe('gate')
    walk(gateArrival, { x: gateShelf.x, z: gateShelf.z + 1 })
    expect(nearbyGate({ x: gateShelf.x, z: gateShelf.z + 1 })).toBe('shelf')
    for (const pot of gatePots) walk(gateArrival, { x: pot.x - Math.sign(pot.x - farGate.x) * 0.9, z: pot.z })
    for (let x = -139; x < -17; x += 0.2) expect(nearbyGate({ x, z: festivalZ })).toBeNull()
  })
  it('is over the water: pushing off any edge, one stays on it, and nobody gets behind the gate', () => {
    for (const [x, z, dx, dz] of [[-145, -30, -1, 0], [-135, -28, 1, 0], [-140, -20, -1, 0], [-140, -20, 1, 0], [-145, -27, 0, 1], [-140, -29, 0, -1], [-145.9, -29.9, 0, -1]] as const) {
      const at = { x, z }
      for (let i = 0; i < 80; i++) { at.x += dx * 0.1; at.z += dz * 0.1; constrain(at, true) }
      expect(onGatePier(at), `${x},${z}`).toBe(true)
      expect(at.z).toBeGreaterThan(farGate.z - 0.51)
      expect(walkSurfaceY(at.x, at.z)).toBe(dockSurfaceY)
    }
  })
  it('took the place of the side bridge off the footbridge', () => {
    const at = constrain({ x: -32.9, z: 18 }, true)
    expect(Math.hypot(at.x + 32.9, at.z - 18)).toBeGreaterThan(3)
    expect(walkSurfaceY(-32.9, (cityBridge.z0 + cityBridge.z1) / 2)).toBe(dockSurfaceY)
  })
})

describe('the walk to the far gate', () => {
  // Walking up to the gate by hand must load the other world, as travelling there on the map does.
  it('counts as approaching the gate all along its bridge, and not from the streets', () => {
    expect(approachesGate(farGate)).toBe(true)
    expect(approachesGate(gateArrival)).toBe(true)
    expect(approachesGate({ x: farGate.x, z: -20 })).toBe(true)
    // Long before the bridge, so that it stands when one gets to the arch.
    expect(approachesGate({ x: farGate.x + 20, z: 15 })).toBe(true)
    expect(approachesGate({ x: 0, z: 0 })).toBe(false)
    expect(approachesGate({ x: -60, z: -30 })).toBe(false)
  })
})
