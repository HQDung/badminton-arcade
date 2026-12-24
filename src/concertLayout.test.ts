import { expect, it } from 'vitest'
import { concertLot, freeLots } from './cityPlan'
import {
  concertAudience, concertSolids, concertStageAnchor, concertStageBounds, concertStageLot, concertSinger,
} from './concertLayout'
import { citySolids, constrain, isWalkSegmentClear, parkLake, type Rect } from './walkmap'

function intersects(a: Rect, b: Rect) {
  return a.x0 < b.x1 && a.x1 > b.x0 && a.z0 < b.z1 && a.z1 > b.z0
}
function inside(rect: Rect, x: number, z: number, pad = 0) {
  return x > rect.x0 - pad && x < rect.x1 + pad && z > rect.z0 - pad && z < rect.z1 + pad
}

it('fits completely inside Lot 14 (B/N2) clear of streets and the lake', () => {
  expect(concertStageLot).toEqual(concertLot)
  expect(freeLots.some(lot => intersects(lot.rect, concertStageLot))).toBe(false)
  expect(concertStageBounds.x0).toBeGreaterThan(concertStageLot.x0)
  expect(concertStageBounds.x1).toBeLessThan(concertStageLot.x1)
  expect(concertStageBounds.z0).toBeGreaterThan(concertStageLot.z0)
  expect(concertStageBounds.z1).toBeLessThan(concertStageLot.z1)
  expect(concertStageBounds.x1 - concertStageBounds.x0).toBeCloseTo(20.922, 3)
  expect(concertStageBounds.z1 - concertStageBounds.z0).toBeCloseTo(11.7311, 3)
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

it('places the singer on the catwalk facing south', () => {
  expect(concertSinger.x).toBe(concertStageAnchor.x)
  expect(concertSinger.z).toBeGreaterThan(concertStageBounds.z0)
  expect(concertSinger.z).toBeLessThan(concertStageBounds.z1)
  expect(concertSinger.y).toBeCloseTo(1.6575, 4)
  expect(concertSinger.z).toBeCloseTo(61.54, 4)
  expect(concertSinger.yaw).toBe(Math.PI)
})

it('keeps all surrounding streets around Lot 14 walkable', () => {
  for (const z of [52.5, 54, 72.8, 75]) {
    expect(isWalkSegmentClear({ x: -103.5, z }, { x: -73.5, z }), `z=${z}`).toBe(true)
  }
  for (const x of [-105.5, -71]) {
    expect(isWalkSegmentClear({ x, z: 54 }, { x, z: 73 }), `x=${x}`).toBe(true)
  }
})

it('keeps the crowd inside Lot 14 and outside the stage solids', () => {
  expect(concertAudience.length).toBeGreaterThanOrEqual(24)
  for (const member of concertAudience) {
    for (const solid of concertSolids) expect(inside(solid, member.x, member.z, 0.28)).toBe(false)
    expect(member.x).toBeGreaterThan(concertStageLot.x0 + 0.5)
    expect(member.x).toBeLessThan(concertStageLot.x1 - 0.5)
    expect(member.z).toBeGreaterThan(concertStageLot.z0 + 0.5)
    expect(member.z).toBeLessThan(concertStageLot.z1 - 0.5)
  }
})
