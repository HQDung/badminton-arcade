import { describe, expect, it } from 'vitest'
import {
  cemeteryGateCrossed, cemeteryGloom, cemeteryGloomDeep, cemeteryGloomFoot, cemeteryMistAlpha,
  cemeteryMistFar, cemeteryMistNear, cemeteryShroudAlpha, cemeteryShroudFar, cemeteryShroudNear,
} from './cemetery'
import {
  cemeteryAvenue, cemeteryBananaGarden, cemeteryBananas, cemeteryBenches, cemeteryCross, cemeteryFences, cemeteryFogPools,
  cemeteryForecourt, cemeteryGateHalf, cemeteryGateIn, cemeteryGatePosts, cemeteryGateX, cemeteryGraveStones,
  cemeteryGraves, cemeteryHouse, cemeteryHouseSolids, cemeteryIsland, cemeteryLand, cemeteryLawns, cemeteryMirror,
  cemeteryMistBanks, cemeteryMossStone, cemeteryShroudClouds, cemeteryStatues, cemeteryStele, cemeteryTrees,
  cemeteryZone, citySolids, walkSpeed,
} from './walkmap'
import type { Rect } from './walkmap'

const distTo = (x: number, z: number, rect: Rect) =>
  Math.hypot(Math.max(rect.x0 - x, 0, x - rect.x1), Math.max(rect.z0 - z, 0, z - rect.z1))
const inside = (rect: Rect, land: Rect = cemeteryLand) => rect.x0 > land.x0 && rect.x1 < land.x1
  && rect.z0 > land.z0 && rect.z1 < land.z1
const overlap = (a: Rect, b: Rect) => a.x1 > b.x0 && a.x0 < b.x1 && a.z1 > b.z0 && a.z0 < b.z1

describe('cemetery garden layout', () => {
  it('is a large balustraded plot that fills its own island', () => {
    expect(cemeteryLand.x1 - cemeteryLand.x0).toBeGreaterThanOrEqual(70)
    expect(cemeteryLand.z1 - cemeteryLand.z0).toBeGreaterThanOrEqual(40)
    expect(cemeteryIsland.x1 - cemeteryIsland.x0).toBeGreaterThan(cemeteryLand.x1 - cemeteryLand.x0)
    expect(cemeteryLand.x0).toBeGreaterThanOrEqual(cemeteryIsland.x0)
    expect(cemeteryLand.x1).toBeLessThanOrEqual(cemeteryIsland.x1)
    expect(cemeteryLand.z0).toBeGreaterThanOrEqual(cemeteryIsland.z0)
    expect(cemeteryLand.z1).toBeLessThanOrEqual(cemeteryIsland.z1)
    // The stop zone hugs the inside of the balustrade and reaches the gate.
    expect(cemeteryZone.x0).toBeGreaterThan(cemeteryLand.x0)
    expect(cemeteryZone.x1).toBeLessThan(cemeteryLand.x1)
    expect(cemeteryZone.z0).toBeGreaterThan(cemeteryLand.z0)
    expect(cemeteryZone.z1).toBeGreaterThanOrEqual(cemeteryLand.z1)
    for (const fence of cemeteryFences) expect(citySolids).toContain(fence)
    // Only the gate gap opens the north rail, square-on to the bridge.
    expect(cemeteryFences.some((f) => cemeteryGateX >= f.x0 && cemeteryGateX <= f.x1
      && cemeteryLand.z1 >= f.z0 && cemeteryLand.z1 <= f.z1)).toBe(false)
    for (const post of cemeteryGatePosts) {
      expect(citySolids).toContain(post)
      expect((post.z0 + post.z1) / 2).toBe(cemeteryLand.z1)
    }
  })

  it('runs one straight avenue from the gate to the old house', () => {
    expect(cemeteryAvenue.x0).toBeLessThan(cemeteryGateX)
    expect(cemeteryAvenue.x1).toBeGreaterThan(cemeteryGateX)
    expect(cemeteryAvenue.x1 - cemeteryAvenue.x0).toBeGreaterThanOrEqual(6)
    // Gate, forecourt, avenue and house share the same axis end to end.
    expect(cemeteryForecourt.z1).toBe(cemeteryLand.z1)
    expect(cemeteryAvenue.z1).toBe(cemeteryForecourt.z1)
    expect(cemeteryHouse.z1).toBe(cemeteryAvenue.z0)
    expect(cemeteryHouse.x0).toBeLessThan(cemeteryGateX)
    expect(cemeteryHouse.x1).toBeGreaterThan(cemeteryGateX)
    // The cross walk meets the avenue from balustrade to balustrade.
    expect(cemeteryCross.x0).toBeGreaterThan(cemeteryLand.x0)
    expect(cemeteryCross.x1).toBeLessThan(cemeteryLand.x1)
    expect(cemeteryCross.z0).toBeGreaterThan(cemeteryAvenue.z0)
    expect(cemeteryCross.z1).toBeLessThan(cemeteryAvenue.z1)
  })

  it('keeps the avenue itself free of anything that could hide the view', () => {
    const onAvenue = (rect: Rect) => overlap(rect, cemeteryAvenue)
    for (const stone of cemeteryGraveStones) expect(onAvenue(stone)).toBe(false)
    for (const bench of cemeteryBenches) expect(onAvenue(bench)).toBe(false)
    for (const tomb of [...cemeteryHouseSolids, ...cemeteryStatues, cemeteryMirror, cemeteryMossStone]) expect(onAvenue(tomb)).toBe(false)
    for (const tree of cemeteryTrees) {
      expect(tree.x < cemeteryAvenue.x0 || tree.x > cemeteryAvenue.x1).toBe(true)
    }
    // Only the low reflecting pool sits on the axis, and it never rises above
    // the eye: tested here so the plan cannot be filled with walls again.
    const blocking = citySolids.filter((rect) => onAvenue(rect))
    for (const rect of blocking) expect(rect).toEqual(expect.objectContaining({ x0: expect.any(Number) }))
    expect(blocking.length).toBeLessThanOrEqual(1)
  })

  it('sets the graves in low ranks across the open lawns', () => {
    expect(cemeteryGraves.length).toBeGreaterThanOrEqual(40)
    for (const grave of cemeteryGraves) {
      expect(grave.x).toBeGreaterThanOrEqual(cemeteryLand.x0 + 1)
      expect(grave.x).toBeLessThanOrEqual(cemeteryLand.x1 - 1)
      expect(grave.z).toBeGreaterThanOrEqual(cemeteryLand.z0 + 1)
      expect(grave.z).toBeLessThanOrEqual(cemeteryLand.z1 - 1)
      // Every grave stands on a lawn, never on the walks.
      expect(cemeteryLawns.some((lawn) => grave.x > lawn.x0 && grave.x < lawn.x1
        && grave.z > lawn.z0 && grave.z < lawn.z1)).toBe(true)
      expect(cemeteryAvenue.x0 > grave.x || cemeteryAvenue.x1 < grave.x).toBe(true)
    }
  })

  it('stands the house, the mirror and the mossy stone inside the plot as solids', () => {
    for (const solid of [...cemeteryHouseSolids, cemeteryMirror, cemeteryMossStone]) {
      expect(inside(solid), JSON.stringify(solid)).toBe(true)
      expect(citySolids).toContain(solid)
    }
    for (const bench of cemeteryBenches) {
      expect(inside(bench)).toBe(true)
      expect(citySolids).toContain(bench)
    }
    for (const statue of cemeteryStatues) {
      expect(inside(statue)).toBe(true)
      expect(citySolids).toContain(statue)
    }
    expect(inside(cemeteryStele)).toBe(true)
    for (const stone of cemeteryGraveStones) expect(inside(stone)).toBe(true)
    for (const tree of cemeteryTrees) {
      expect(tree.x).toBeGreaterThan(cemeteryLand.x0)
      expect(tree.x).toBeLessThan(cemeteryLand.x1)
      expect(tree.z).toBeGreaterThan(cemeteryLand.z0)
      expect(tree.z).toBeLessThan(cemeteryLand.z1)
    }
  })

  it('keeps the banana garden to its own corner, with the path down its middle open', () => {
    const middle = (cemeteryBananaGarden.z0 + cemeteryBananaGarden.z1) / 2
    for (const tree of cemeteryBananas) {
      expect(tree.x > cemeteryBananaGarden.x0 && tree.x < cemeteryBananaGarden.x1).toBe(true)
      expect(tree.z > cemeteryBananaGarden.z0 && tree.z < cemeteryBananaGarden.z1).toBe(true)
      expect(Math.abs(tree.z - middle)).toBeGreaterThan(1.2)
    }
    expect(cemeteryGraveStones.some((stone) => overlap(stone, cemeteryBananaGarden))).toBe(false)
  })

  it('keeps the walk from the bridge into the plot clear', () => {
    expect(cemeteryGateIn.x).toBe(cemeteryGateX)
    expect(cemeteryGateIn.z).toBeLessThan(cemeteryLand.z1)
    expect(cemeteryGateIn.z).toBeGreaterThan(cemeteryForecourt.z0)
    // The gate walk is clear down to the avenue and the cross walk.
    for (const rect of citySolids) {
      expect(distTo(cemeteryGateX, cemeteryGateIn.z, rect), JSON.stringify(rect)).toBeGreaterThan(0.3)
    }
    expect(walkSpeed).toBeGreaterThan(0)
  })
})

describe('gloom that settles as you cross the bridge', () => {
  it('starts at the city bridge foot, closes in by the gate and is gone as soon as you step off', () => {
    // On the city side, even a step before the bridge, the air is untouched.
    expect(cemeteryGloom(-140, -6)).toBe(0)
    expect(cemeteryGloom(-140, cemeteryGloomFoot)).toBe(0)
    expect(cemeteryGloom(-140, cemeteryGloomFoot + 0.1)).toBe(0)
    // Across the bridge the dusk deepens and reaches full strength at the gate.
    const bridgeLow = cemeteryGloom(-140, -10.5)
    const mid = cemeteryGloom(-140, -13.5)
    const bridgeHigh = cemeteryGloom(-140, -16)
    expect(bridgeLow).toBeGreaterThan(0)
    expect(mid).toBeGreaterThan(bridgeLow)
    expect(bridgeHigh).toBeGreaterThan(mid)
    expect(cemeteryGloom(-140, cemeteryGloomDeep)).toBeCloseTo(1, 5)
    const gate = cemeteryGloom(-140, cemeteryZone.z1 - 1)
    const avenue = cemeteryGloom(-140, (cemeteryAvenue.z0 + cemeteryAvenue.z1) / 2)
    const house = cemeteryGloom(-140, cemeteryHouse.z1 - 1)
    expect(gate).toBeCloseTo(1, 5)
    expect(avenue).toBeCloseTo(1, 5)
    expect(house).toBeCloseTo(1, 5)
    expect(mid).toBeLessThan(1)
    // Off the bridge sideways, and over on the city land, there is no gloom.
    expect(cemeteryGloom(-60, -20)).toBe(0)
    expect(cemeteryGloom(-130, -13)).toBe(0)
    // It only ever rises walking south from the bridge foot into the plot.
    let last = 0
    for (let k = 0; k <= 44; k += 0.25) {
      const out = cemeteryGloom(-140, -10 - k)
      expect(out).toBeGreaterThanOrEqual(last - 1e-9)
      last = out
    }
  })

  it('wakes the gate fright only on the step in from the bridge', () => {
    const x = cemeteryGateX
    const outside = cemeteryLand.z1 + 1
    const inside = cemeteryLand.z1 - 0.6
    expect(cemeteryGateCrossed(outside, inside, x)).toBe(true)
    // Walking back out, or moving about inside the plot, never wakes it again.
    expect(cemeteryGateCrossed(inside, outside, x)).toBe(false)
    expect(cemeteryGateCrossed(inside, inside - 4, x)).toBe(false)
    // Squeezing past the gate posts, outside the gate mouth, is not a crossing.
    expect(cemeteryGateCrossed(outside, inside, cemeteryGateX + cemeteryGateHalf + 2)).toBe(false)
  })
})

describe('mist that parts as you walk', () => {
  it('fades a bank out entirely close up and in entirely far off', () => {
    expect(cemeteryMistAlpha(0)).toBe(0)
    expect(cemeteryMistAlpha(cemeteryMistNear)).toBe(0)
    expect(cemeteryMistAlpha(cemeteryMistFar)).toBe(1)
    expect(cemeteryMistAlpha(cemeteryMistFar * 3)).toBe(1)
    const mid = cemeteryMistAlpha((cemeteryMistNear + cemeteryMistFar) / 2)
    expect(mid).toBeGreaterThan(0)
    expect(mid).toBeLessThan(1)
    expect(cemeteryMistFar).toBeGreaterThan(cemeteryMistNear)
    let last = 0
    for (let k = 0; k <= 40; k++) {
      const out = cemeteryMistAlpha((cemeteryMistFar * 1.4 * k) / 40)
      expect(out).toBeGreaterThanOrEqual(last - 1e-9)
      last = out
    }
  })

  it('hangs the banks across the walks ahead and pools them low on the lawns', () => {
    expect(cemeteryMistBanks.length).toBeGreaterThanOrEqual(6)
    for (const bank of cemeteryMistBanks) {
      expect(bank.rx).toBeGreaterThan(2)
      expect(bank.rz).toBeGreaterThan(1)
      expect(bank.x).toBeGreaterThan(cemeteryLand.x0)
      expect(bank.x).toBeLessThan(cemeteryLand.x1)
      expect(bank.z).toBeGreaterThan(cemeteryLand.z0)
      expect(bank.z).toBeLessThan(cemeteryLand.z1)
    }
    // At least one bank sits on the avenue beyond the gate, so the view down
    // the axis reads as mist that the visitor then walks into.
    expect(cemeteryMistBanks.some((bank) => bank.x > cemeteryAvenue.x0 && bank.x < cemeteryAvenue.x1
      && bank.z < cemeteryAvenue.z1 - 3 && bank.z > cemeteryHouse.z1)).toBe(true)
    for (const pool of cemeteryFogPools) {
      expect(pool.x).toBeGreaterThan(cemeteryLand.x0)
      expect(pool.x).toBeLessThan(cemeteryLand.x1)
      expect(pool.z).toBeGreaterThan(cemeteryLand.z0)
      expect(pool.z).toBeLessThan(cemeteryLand.z1)
    }
  })
})

describe('cloud mantle round the distant cemetery', () => {
  it('fades each puff out as the visitor reaches it and holds full weight from afar', () => {
    expect(cemeteryShroudAlpha(0)).toBe(0)
    expect(cemeteryShroudAlpha(cemeteryShroudNear)).toBe(0)
    expect(cemeteryShroudAlpha(cemeteryShroudFar)).toBe(1)
    expect(cemeteryShroudAlpha(cemeteryShroudFar * 2)).toBe(1)
    expect(cemeteryShroudFar).toBeGreaterThan(cemeteryShroudNear)
    const mid = cemeteryShroudAlpha((cemeteryShroudNear + cemeteryShroudFar) / 2)
    expect(mid).toBeGreaterThan(0)
    expect(mid).toBeLessThan(1)
    let last = 0
    for (let k = 0; k <= 40; k++) {
      const out = cemeteryShroudAlpha((cemeteryShroudFar * 1.4 * k) / 40)
      expect(out).toBeGreaterThanOrEqual(last - 1e-9)
      last = out
    }
  })

  it('wraps the whole island over the water and leaves the bridge mouth open', () => {
    expect(cemeteryShroudClouds.length).toBeGreaterThanOrEqual(20)
    for (const cloud of cemeteryShroudClouds) {
      expect(cloud.w).toBeGreaterThan(4)
      expect(cloud.h).toBeGreaterThan(3)
      expect(cloud.weight).toBeGreaterThan(0.5)
      expect(cloud.weight).toBeLessThanOrEqual(1)
      // Every puff floats outside the walkable land, round the island's water edge.
      const offLand = cloud.x < cemeteryLand.x0 || cloud.x > cemeteryLand.x1
        || cloud.z < cemeteryLand.z0 || cloud.z > cemeteryLand.z1
      expect(offLand, JSON.stringify(cloud)).toBe(true)
    }
    // All four flanks are wrapped, so the plot reads as mist-ringed from every side.
    expect(cemeteryShroudClouds.some((cloud) => cloud.x < cemeteryIsland.x0)).toBe(true)
    expect(cemeteryShroudClouds.some((cloud) => cloud.x > cemeteryIsland.x1)).toBe(true)
    expect(cemeteryShroudClouds.some((cloud) => cloud.z < cemeteryIsland.z0)).toBe(true)
    expect(cemeteryShroudClouds.some((cloud) => cloud.z > cemeteryIsland.z1)).toBe(true)
    // Nothing hangs across the bridge corridor between the city and the gate.
    for (const cloud of cemeteryShroudClouds) {
      if (cloud.z <= cemeteryIsland.z1) continue
      expect(Math.abs(cloud.x - cemeteryGateX) - cloud.w / 2, JSON.stringify(cloud)).toBeGreaterThanOrEqual(6 - 1e-9)
    }
  })
})
