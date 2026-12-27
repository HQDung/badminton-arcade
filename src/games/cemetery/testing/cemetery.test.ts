import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import {
  cemeteryGateCrossed, cemeteryGloom, cemeteryGloomDeep, cemeteryGloomFoot, cemeteryMistAlpha,
  cemeteryMistFar, cemeteryMistNear, cemeteryShroudAlpha, cemeteryShroudFar, cemeteryShroudNear,
} from '../gameplay/cemetery'
import {
  cemeteryFences, cemeteryFogPools, cemeteryGate, cemeteryGateHalf, cemeteryGateIn, cemeteryGatePosts, cemeteryGateX,
  cemeteryGraveSolids, cemeteryGraves, cemeteryHall, cemeteryHallSolid, cemeteryIsland, cemeteryLand,
  cemeteryMistBanks, cemeteryPond, cemeteryPondSolids, cemeteryShroudClouds, cemeteryUrn, cemeteryZone, citySolids, nearbyCityStop, walkSpeed,
} from '../../../walkmap'
import type { Rect } from '../../../walkmap'

const distTo = (x: number, z: number, rect: Rect) =>
  Math.hypot(Math.max(rect.x0 - x, 0, x - rect.x1), Math.max(rect.z0 - z, 0, z - rect.z1))
const inside = (rect: Rect) => rect.x0 > cemeteryLand.x0 && rect.x1 < cemeteryLand.x1
  && rect.z0 > cemeteryLand.z0 && rect.z1 < cemeteryLand.z1

describe('cemetery island layout', () => {
  it('is a large walled plot that fills its own island, open only at the gate', () => {
    expect(cemeteryLand.x1 - cemeteryLand.x0).toBeGreaterThanOrEqual(70)
    expect(cemeteryLand.z1 - cemeteryLand.z0).toBeGreaterThanOrEqual(40)
    expect(cemeteryLand.x0).toBeGreaterThanOrEqual(cemeteryIsland.x0)
    expect(cemeteryLand.x1).toBeLessThanOrEqual(cemeteryIsland.x1)
    expect(cemeteryLand.z0).toBeGreaterThanOrEqual(cemeteryIsland.z0)
    expect(cemeteryLand.z1).toBeLessThanOrEqual(cemeteryIsland.z1)
    for (const fence of cemeteryFences) expect(citySolids).toContain(fence)
    expect(cemeteryFences.some((f) => cemeteryGateX >= f.x0 && cemeteryGateX <= f.x1
      && cemeteryLand.z1 >= f.z0 && cemeteryLand.z1 <= f.z1)).toBe(false)
    for (const post of cemeteryGatePosts) {
      expect(citySolids).toContain(post)
      expect((post.z0 + post.z1) / 2).toBeCloseTo(cemeteryGate.z, 6)
    }
  })

  it('reads on one axis: gate, lotus pond, incense urn, ancestral house', () => {
    expect(cemeteryPond.x).toBe(cemeteryGateX)
    expect(cemeteryHall.x).toBe(cemeteryGateX)
    expect(cemeteryGate.z).toBeGreaterThan(cemeteryPond.z + cemeteryPond.rz)
    expect(cemeteryPond.z - cemeteryPond.rz).toBeGreaterThan(cemeteryUrn.z1)
    expect(cemeteryUrn.z0).toBeGreaterThan(cemeteryHallSolid.z1)
    for (const solid of [...cemeteryPondSolids, cemeteryUrn, cemeteryHallSolid]) {
      expect(inside(solid), JSON.stringify(solid)).toBe(true)
      expect(citySolids).toContain(solid)
    }
  })

  it('sets the graves in ranks, clear of the walk round the pond', () => {
    expect(cemeteryGraves.length).toBeGreaterThanOrEqual(30)
    for (const solid of cemeteryGraveSolids) {
      expect(inside(solid), JSON.stringify(solid)).toBe(true)
      expect(citySolids).toContain(solid)
    }
    for (const { x, z } of cemeteryGraves) {
      expect(Math.hypot((x - cemeteryPond.x) / cemeteryPond.rx, (z - cemeteryPond.z) / cemeteryPond.rz), `${x}, ${z}`).toBeGreaterThan(1.8)
    }
  })

  it('keeps the walk from the bridge into the plot clear', () => {
    expect(cemeteryGateIn.x).toBe(cemeteryGateX)
    expect(cemeteryGateIn.z).toBeLessThan(cemeteryLand.z1)
    for (let z = cemeteryGateIn.z; z >= -25; z -= 0.25) {
      for (const rect of citySolids) expect(distTo(cemeteryGateX, z, rect), JSON.stringify(rect)).toBeGreaterThan(0.3)
    }
    expect(walkSpeed).toBeGreaterThan(0)
  })
})

describe('gloom that settles as you cross the bridge', () => {
  it('starts at the city bridge foot, closes in by the gate and is gone as soon as you step off', () => {
    // On the city side, even a step before the bridge, the air is untouched.
    expect(cemeteryGloom(cemeteryGateX, -6)).toBe(0)
    expect(cemeteryGloom(cemeteryGateX, cemeteryGloomFoot)).toBe(0)
    expect(cemeteryGloom(cemeteryGateX, cemeteryGloomFoot + 0.1)).toBe(0)
    // Across the bridge the dusk deepens and reaches full strength at the gate.
    const bridgeLow = cemeteryGloom(cemeteryGateX, -10.5)
    const mid = cemeteryGloom(cemeteryGateX, -13.5)
    const bridgeHigh = cemeteryGloom(cemeteryGateX, -16)
    expect(bridgeLow).toBeGreaterThan(0)
    expect(mid).toBeGreaterThan(bridgeLow)
    expect(bridgeHigh).toBeGreaterThan(mid)
    expect(cemeteryGloom(cemeteryGateX, cemeteryGloomDeep)).toBeCloseTo(1, 5)
    const gate = cemeteryGloom(cemeteryGateX, cemeteryZone.z1 - 1)
    const walk = cemeteryGloom(cemeteryGateX, cemeteryPond.z)
    const house = cemeteryGloom(cemeteryGateX, cemeteryHallSolid.z1 + 1)
    expect(gate).toBeCloseTo(1, 5)
    expect(walk).toBeCloseTo(1, 5)
    expect(house).toBeCloseTo(1, 5)
    expect(mid).toBeLessThan(1)
    // Nowhere on the island, pressed to a wall or outside it, does it lift.
    const { x0, x1, z0, z1 } = cemeteryIsland
    for (let z = z0; z <= z1; z += 0.5) for (const x of [x0, x0 + 2.4, x1 - 2.4, x1]) {
      expect(cemeteryGloom(x, z), `${x} ${z}`).toBeGreaterThan(0.95)
      expect(nearbyCityStop({ x, z }), `${x} ${z}`).toBe('nghia-trang')
    }
    for (let x = x0; x <= x1; x += 0.5) for (const z of [z0, z0 + 2.4, z1]) expect(cemeteryGloom(x, z), `${x} ${z}`).toBeGreaterThan(0.95)
    // Off the bridge sideways, and over on the city land, there is no gloom.
    expect(cemeteryGloom(-120, -20)).toBe(0)
    expect(cemeteryGloom(-130, -13)).toBe(0)
    // It only ever rises walking south from the bridge foot into the plot.
    let last = 0
    for (let k = 0; k <= 44; k += 0.25) {
      const out = cemeteryGloom(cemeteryGateX, -10 - k)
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
    // At least one bank sits on the axis beyond the gate, so the view down it
    // reads as mist that the visitor then walks into.
    expect(cemeteryMistBanks.some((bank) => bank.x === cemeteryGateX && bank.z < cemeteryGate.z - 3 && bank.z > cemeteryHall.z)).toBe(true)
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

describe('cemetery controls', () => {
  const source = (name: string) => readFileSync(new URL(name, import.meta.url), 'utf8')

  it('steers exactly as the rest of the city does: mouse look and click-to-walk stay on', () => {
    const app = source('../../../App.tsx')
    expect(app).not.toMatch(/haunted[^\n]*(requestLobbyLook|releaseLobbyLook)/)
    // A click that pokes a ghost still walks there.
    expect(source('../../../lobby.ts')).not.toMatch(/cemetery\.tap\(x, y\)\) return/)
  })
})
