import { expect, it } from 'vitest'
import { freeLots } from '../../cityPlan'
import {
  concertAudience, concertBridge, concertBeamFixtures, concertDeckTopY, concertSolids, concertStageAnchor, concertStageBounds, concertStageLot,
  concertStageReach, concertStageScale, concertStageSize, concertSinger,
} from './layout'
import { citySolids, constrain, isWalkSegmentClear, parkLake, type Rect } from '../../walkmap'

function intersects(a: Rect, b: Rect) {
  return a.x0 < b.x1 && a.x1 > b.x0 && a.z0 < b.z1 && a.z1 > b.z0
}
function inside(rect: Rect, x: number, z: number, pad = 0) {
  return x > rect.x0 - pad && x < rect.x1 + pad && z > rect.z0 - pad && z < rect.z1 + pad
}

it('fits completely on the platform beyond the plaza', () => {
  expect(concertStageLot.z0).toBeGreaterThan(40)
  expect(concertBridge.z1).toBeGreaterThan(concertStageLot.z0)
  expect(freeLots.some(lot => intersects(lot.rect, concertStageLot))).toBe(false)
  expect(concertStageBounds.x0).toBeGreaterThan(concertStageLot.x0)
  expect(concertStageBounds.x1).toBeLessThan(concertStageLot.x1)
  expect(concertStageBounds.z0).toBeGreaterThan(concertStageLot.z0)
  expect(concertStageBounds.z1).toBeLessThan(concertStageLot.z1)
  // The stage grew as far as the lot allows: full ×1.5 height, width/depth up to the edge margin.
  expect(concertStageScale.y).toBeCloseTo(1.95 * 1.5, 6)
  expect(concertStageSize.height).toBeCloseTo(15.0618 * 1.5, 3)
  expect(concertStageSize.width).toBeGreaterThan(20.922 * 1.3)
  expect(concertStageSize.width).toBeLessThanOrEqual(concertStageLot.x1 - concertStageLot.x0 - 0.8 + 1e-6)
  expect(concertStageSize.depth).toBeGreaterThan(11.7311 * 1.1)
  expect(concertStageBounds.x1 - concertStageBounds.x0).toBeCloseTo(concertStageSize.width, 3)
  expect(concertStageBounds.z1 - concertStageBounds.z0).toBeCloseTo(concertStageSize.depth, 3)
  // At least a 2 m apron stays in front of the catwalk for the crowd.
  expect(concertStageBounds.z0 - concertStageLot.z0).toBeGreaterThanOrEqual(2)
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
  expect(concertSinger.y).toBeCloseTo(0.85 * concertStageScale.y, 4)
  expect(concertSinger.z).toBeCloseTo(concertStageAnchor.z - 2.8 * concertStageScale.z, 4)
  expect(concertSinger.yaw).toBe(Math.PI)
})

it('keeps the animation reach well around the stage', () => {
  expect(concertStageReach.x0).toBeLessThan(concertStageBounds.x0)
  expect(concertStageReach.x1).toBeGreaterThan(concertStageBounds.x1)
  expect(concertStageReach.z0).toBeLessThan(concertStageBounds.z0)
  expect(concertStageReach.z1).toBeGreaterThan(concertStageBounds.z1)
  // A player on the lane at the front of the lot is inside the reach.
  expect(concertStageReach.z0).toBeLessThanOrEqual(concertStageLot.z0 - 1)
})

it('mounts the four light beams on the LightRigTop fixtures in an arch', () => {
  expect(concertBeamFixtures).toHaveLength(4)
  expect(concertDeckTopY).toBe(0.85)
  for (const fixture of concertBeamFixtures) {
    expect(fixture.z).toBeCloseTo(-3.918, 6)
    expect(fixture.y).toBeGreaterThan(concertDeckTopY)
    expect(fixture.x).toBeGreaterThan(-6.34)
    expect(fixture.x).toBeLessThan(6.34)
  }
  const inner = concertBeamFixtures.filter(fixture => fixture.cool)
  const outer = concertBeamFixtures.filter(fixture => !fixture.cool)
  expect(inner).toHaveLength(2)
  expect(outer).toHaveLength(2)
  expect(Math.min(...inner.map(fixture => fixture.y))).toBeGreaterThan(Math.max(...outer.map(fixture => fixture.y)))
  const xs = concertBeamFixtures.map(fixture => fixture.x).sort((a, b) => a - b)
  expect(xs[0]).toBeCloseTo(-xs[3]!, 6)
  expect(xs[1]).toBeCloseTo(-xs[2]!, 6)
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
  expect(concertAudience.length).toBeGreaterThanOrEqual(100)
  for (const member of concertAudience) {
    for (const solid of concertSolids) expect(inside(solid, member.x, member.z, 0.28)).toBe(false)
    expect(member.x).toBeGreaterThan(concertStageLot.x0 + 0.5)
    expect(member.x).toBeLessThan(concertStageLot.x1 - 0.5)
    expect(member.z).toBeGreaterThan(concertStageLot.z0 + 0.5)
    expect(member.z).toBeLessThan(concertStageLot.z1 - 0.5)
  }
  // The crowd is spread over all three body and lightstick colours with varied phases.
  for (let body = 0; body < 3; body++) expect(concertAudience.filter(m => m.body === body).length).toBeGreaterThan(10)
  for (let stick = 0; stick < 3; stick++) expect(concertAudience.filter(m => m.stick === stick).length).toBeGreaterThan(10)
  expect(new Set(concertAudience.map(m => m.phase)).size).toBeGreaterThan(10)
})
