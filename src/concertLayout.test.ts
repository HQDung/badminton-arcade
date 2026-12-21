import { expect, it } from 'vitest'
import {
  concertAudience, concertSolids, concertStageAnchor, concertStageBounds, concertSinger,
} from './concertLayout'
import { citySolids, cityStops, constrain, foodStalls, isWalkSegmentClear, marketStalls, nearbyCityStop, parkLake, type Rect } from './walkmap'

function intersects(a: Rect, b: Rect) {
  return a.x0 < b.x1 && a.x1 > b.x0 && a.z0 < b.z1 && a.z1 > b.z0
}
function inside(rect: Rect, x: number, z: number, pad = 0) {
  return x > rect.x0 - pad && x < rect.x1 + pad && z > rect.z0 - pad && z < rect.z1 + pad
}

it('stands directly opposite Mua bánh mì, clear of the street, stalls and lake', () => {
  expect(concertStageAnchor.x).toBe(cityStops['am-thuc'].x)
  expect(concertStageBounds.z0).toBeGreaterThan(32.4)
  expect(concertStageBounds.z1).toBeLessThan(44.7)
  expect(concertStageBounds.x1 - concertStageBounds.x0).toBeCloseTo(20.922, 3)
  expect(concertStageBounds.z1 - concertStageBounds.z0).toBeCloseTo(11.7311, 3)
  expect(concertStageBounds.z1).toBeLessThan(parkLake.z0)
  for (const rect of [...foodStalls, ...marketStalls]) expect(intersects(concertStageBounds, rect)).toBe(false)
  expect(intersects(concertStageBounds, parkLake)).toBe(false)
})

it('adds a T-shaped collision footprint that keeps walkers off the deck', () => {
  expect(concertSolids).toHaveLength(2)
  for (const solid of concertSolids) {
    expect(citySolids).toContain(solid)
    expect(solid.x0).toBeGreaterThanOrEqual(concertStageBounds.x0)
    expect(solid.x1).toBeLessThanOrEqual(concertStageBounds.x1)
    expect(solid.z0).toBeGreaterThanOrEqual(concertStageBounds.z0)
    expect(solid.z1).toBeLessThanOrEqual(concertStageBounds.z1)
  }
  const pushed = constrain({ x: concertStageAnchor.x, z: concertStageAnchor.z }, true)
  expect(pushed.x !== concertStageAnchor.x || pushed.z !== concertStageAnchor.z).toBe(true)
})

it('extends the market trigger across all relocated counter fronts', () => {
  expect(cityStops.cho.x).toBe(-117)
  expect(cityStops.cho.bounds).toEqual({ x0: -128, x1: -111, z0: 26, z1: 34 })
  for (const x of [-115, -119, -123, -127]) expect(nearbyCityStop({ x, z: 32.5 })).toBe('cho')
  expect(nearbyCityStop({ x: -127, z: 29 })).toBe('cho')
  expect(nearbyCityStop({ x: -97, z: 29 })).not.toBe('cho')
})

it('places the singer on the catwalk facing the street', () => {
  expect(concertSinger.x).toBe(concertStageAnchor.x)
  expect(concertSinger.z).toBeGreaterThan(concertStageBounds.z0)
  expect(concertSinger.z).toBeLessThan(concertStageBounds.z1)
  expect(concertSinger.y).toBeCloseTo(1.6575, 4)
  expect(concertSinger.z).toBeCloseTo(35.22, 4)
  expect(concertSinger.yaw).toBe(Math.PI)
})

it('keeps both road edges walkable across the full stage frontage', () => {
  for (const z of [32.25, 44.75]) {
    expect(isWalkSegmentClear({ x: -110, z }, { x: -84, z }), `z=${z}`).toBe(true)
  }
})

it('keeps the crowd outside the stage and market solids', () => {
  expect(concertAudience.length).toBeGreaterThanOrEqual(24)
  for (const member of concertAudience) {
    for (const solid of [...concertSolids, ...marketStalls, ...foodStalls]) expect(inside(solid, member.x, member.z, 0.28)).toBe(false)
    expect(member.z).toBeGreaterThan(32.25 + 0.28)
    expect(member.z).toBeLessThan(44.75 - 0.28)
  }
})
