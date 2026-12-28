import { describe, expect, it } from 'vitest'
import { cityGround } from './cityGround'
import { parkPlantIds } from './friends'
import { makeParkGarden } from './parkGarden'
import { onParkPath, parkLayout } from './parkLayout'
import { binPatrol, cityKitePark, parkSouth, cityProps, citySolids, cityStops, nearbyCityStop, parkPlan, route, advanceWalkRoute, startOutside, type Point, type Rect } from './walkmap'

const touch = (a: Rect, b: Rect) => a.x0 < b.x1 && a.x1 > b.x0 && a.z0 < b.z1 && a.z1 > b.z0
const round = (x: number, z: number, r: number): Rect => ({ x0: x - r, x1: x + r, z0: z - r, z1: z + r })
function go(from: Point, to: Point) {
  const at = { ...from }, trip = { waypoints: route(at, to, true), blockedFor: 0 }
  for (let t = 0; trip.waypoints.length && t < 120; t += 1 / 60) advanceWalkRoute(at, trip, 1 / 60, true, 4)
  return Math.hypot(at.x - to.x, at.z - to.z)
}

describe('the garden in the kite park', () => {
  it('keeps everything inside the park and off everything else', () => {
    for (const rect of parkPlan.solids) {
      expect(rect.x0).toBeGreaterThan(cityKitePark.x0)
      expect(rect.x1).toBeLessThan(cityKitePark.x1)
      expect(rect.z0).toBeGreaterThan(parkSouth.z0)
      expect(rect.z1).toBeLessThan(cityKitePark.z1)
      expect(citySolids).toContain(rect)
      expect(citySolids.filter((other) => other !== rect && touch(other, rect))).toEqual([])
      // Bin runs back and forth, Mr Tu sits at his board.
      for (let k = 0; k <= 1; k += 0.05) expect(touch(rect, round(binPatrol.x0 + (binPatrol.x1 - binPatrol.x0) * k, binPatrol.z0 + (binPatrol.z1 - binPatrol.z0) * k, 0.8))).toBe(false)
      expect(touch(rect, cityStops['ong-tu'].bounds)).toBe(false)
    }
    expect(cityProps.trees.filter(({ x, z }) => x > cityKitePark.x0 && x < cityKitePark.x1 && z > cityKitePark.z0 && z < cityKitePark.z1)).toHaveLength(4)
  })

  it('moves with the park', () => {
    const moved = parkLayout({ x0: 0, x1: 25.2, z0: 100, z1: 129.2 }), dx = -cityKitePark.x0, dz = 100 - cityKitePark.z0
    for (const id of parkPlantIds) {
      expect(moved.beds[id].x).toBeCloseTo(parkPlan.beds[id].x + dx)
      expect(moved.beds[id].z).toBeCloseTo(parkPlan.beds[id].z + dz)
    }
  })

  it('can be walked to from the street, bed by bed, and so can who was there before', () => {
    const spots = [...parkPlantIds.map((id) => ({ x: parkPlan.beds[id].x, z: parkPlan.beds[id].z + parkPlan.beds[id].rz + 1.2 })),
      { x: parkPlan.pump.x, z: parkPlan.pump.z + 1.4 }, cityStops.bin, { x: cityStops['ong-tu'].x, z: cityStops['ong-tu'].z + 1 }]
    for (const [i, spot] of spots.entries()) {
      const to = i < 6 && spot.z > cityKitePark.z1 - 0.4 ? { x: spot.x, z: parkPlan.beds[parkPlantIds[i]].z - parkPlan.beds[parkPlantIds[i]].rz - 1.2 } : spot
      expect(go(cityStops.square, to), `spot ${i}`).toBeLessThan(0.6)
      expect(go(to, startOutside), `home from ${i}`).toBeLessThan(0.6)
    }
  })

  it('leaves the kites their field and shows the garden on the map', () => {
    expect(nearbyCityStop(cityStops.park)).toBe('park')
    const kinds = (x: number, z: number) => cityGround.filter(({ shape }) => {
      const xs = shape.map((p) => p.x), zs = shape.map((p) => p.z)
      return Math.abs((Math.min(...xs) + Math.max(...xs)) / 2 - x) < 0.1 && Math.abs((Math.min(...zs) + Math.max(...zs)) / 2 - z) < 0.1
    }).map(({ kind }) => kind)
    for (const id of parkPlantIds) expect(kinds(parkPlan.beds[id].x, parkPlan.beds[id].z), id).toContain(id === 'sen' ? 'water' : 'thicket')
  })

  it('draws every part once, and grass keeps off the beds, the pond and the path', () => {
    const put: { x: number; z: number; parts: number }[] = []
    makeParkGarden((pieces, x, y, z) => { expect(Number.isFinite(x + y + z)).toBe(true); put.push({ x, z, parts: pieces.length }) }, parkPlan)
    for (const id of parkPlantIds) expect(put.some((p) => Math.hypot(p.x - parkPlan.beds[id].x, p.z - parkPlan.beds[id].z) < 0.01), id).toBe(true)
    const { x, z } = parkPlan.beds.ot
    expect(onParkPath(parkPlan, x, z)).toBe(true)
    expect(onParkPath(parkPlan, parkPlan.path[0].x, parkPlan.path[0].z)).toBe(true)
    expect(onParkPath(parkPlan, cityStops.park.x, cityStops.park.z)).toBe(false)
  })
})
