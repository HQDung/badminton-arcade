import { describe, expect, it } from 'vitest'
import { copyFor } from './i18n'
import {
  cemeteryBowl, cemeteryCatchLine, cemeteryFloatGap, cemeteryFloatLife, cemeteryFloatMax, cemeteryFloatNear,
  cemeteryFloatReach, cemeteryGateMouth, cemeteryGraveAt, cemeteryIncenseMask, cemeteryLine, cemeteryPlantReach,
  cemeteryPlantedFromMask, cemeteryReward, cemeteryRewardXu, cemeteryRites, cemeteryRitualGraves, cemeterySoulBowlSafe,
  cemeterySoulCatchRadius, cemeterySoulChaseSpeed, cemeterySoulGateSafe, cemeterySoulGraveReach, cemeterySoulHome,
  cemeterySoulProvoked, cemeterySoulSafe, cemeterySoulSight, cemeterySoulWanderSpeed, cemeteryWellLure,
  cemeteryWhisper, floatDrift, floatFade, floatsAfloat, floatsWait, lightIncense, newCemeteryFloats, newCemeteryState,
  newSoulState, plantIncense, releaseFloat, stepCemeterySoul, takeIncense, type CemeteryState, type SoulState,
} from './cemetery'
import {
  cemeteryCrypt, cemeteryCryptSolids, cemeteryDryWell, cemeteryFences, cemeteryFloatEnd, cemeteryFloatStart,
  cemeteryGateIn, cemeteryGatePosts, cemeteryGateX, cemeteryGraves, cemeteryIsland, cemeteryLand, cemeteryPath,
  cemeteryStele, cemeteryStoneFences, cemeteryTrees, cemeteryWalls, cemeteryWell, cemeteryZone, citySolids, walkSpeed,
} from './walkmap'
import type { Rect } from './walkmap'

const distTo = (x: number, z: number, rect: Rect) =>
  Math.hypot(Math.max(rect.x0 - x, 0, x - rect.x1), Math.max(rect.z0 - z, 0, z - rect.z1))

// Standing in front of the grave's headstone (south of the mound).
const inFront = (index: number) => {
  const grave = cemeteryRitualGraves[index]
  return { x: grave.x, z: grave.z - 2.4 }
}

describe('cemetery island under the fog', () => {
  it('is a large fenced plot that covers the island and is one stop zone', () => {
    expect(cemeteryLand.x1 - cemeteryLand.x0).toBeGreaterThanOrEqual(50)
    expect(cemeteryLand.z1 - cemeteryLand.z0).toBeGreaterThanOrEqual(30)
    expect(cemeteryLand.x0).toBeGreaterThanOrEqual(cemeteryIsland.x0)
    expect(cemeteryLand.x1).toBeLessThanOrEqual(cemeteryIsland.x1)
    expect(cemeteryLand.z0).toBeGreaterThanOrEqual(cemeteryIsland.z0)
    expect(cemeteryLand.z1).toBeLessThanOrEqual(cemeteryIsland.z1)
    // The stop zone hugs the inside of the fence and reaches the gate head.
    expect(cemeteryZone.x0).toBeGreaterThan(cemeteryLand.x0)
    expect(cemeteryZone.x1).toBeLessThan(cemeteryLand.x1)
    expect(cemeteryZone.z0).toBeGreaterThan(cemeteryLand.z0)
    expect(cemeteryZone.z1).toBeLessThanOrEqual(cemeteryIsland.z1)
    for (const fence of cemeteryFences) expect(citySolids).toContain(fence)
    // Only the gate gap opens the north fence, square-on to the bridge.
    expect(cemeteryFences.some((f) => cemeteryGateX >= f.x0 && cemeteryGateX <= f.x1
      && cemeteryLand.z1 >= f.z0 && cemeteryLand.z1 <= f.z1)).toBe(false)
  })

  it('places every grave inside the fenced plot on the island', () => {
    expect(cemeteryRitualGraves).toHaveLength(3)
    expect(cemeteryRites).toBe(3)
    for (const grave of cemeteryGraves) {
      expect(grave.x).toBeGreaterThanOrEqual(cemeteryLand.x0 + 1)
      expect(grave.x).toBeLessThanOrEqual(cemeteryLand.x1 - 1)
      expect(grave.z).toBeGreaterThanOrEqual(cemeteryLand.z0 + 1)
      expect(grave.z).toBeLessThanOrEqual(cemeteryLand.z1 - 1)
      expect(grave.x).toBeGreaterThanOrEqual(cemeteryIsland.x0)
      expect(grave.x).toBeLessThanOrEqual(cemeteryIsland.x1)
      expect(grave.z).toBeGreaterThanOrEqual(cemeteryIsland.z0)
      expect(grave.z).toBeLessThanOrEqual(cemeteryIsland.z1)
    }
  })

  it('keeps the crypt, the well, the stele and the low walls inside the plot as solids', () => {
    const inside = (rect: Rect) => rect.x0 > cemeteryLand.x0 && rect.x1 < cemeteryLand.x1
      && rect.z0 > cemeteryLand.z0 && rect.z1 < cemeteryLand.z1
    for (const solid of [cemeteryCrypt, cemeteryWell, cemeteryStele, ...cemeteryWalls]) {
      expect(inside(solid), JSON.stringify(solid)).toBe(true)
      expect(citySolids).toContain(solid)
    }
    for (const post of cemeteryGatePosts) {
      expect(citySolids).toContain(post)
      expect((post.z0 + post.z1) / 2).toBe(cemeteryLand.z1)
    }
    for (const tree of cemeteryTrees) {
      expect(tree.x).toBeGreaterThan(cemeteryLand.x0 + 1)
      expect(tree.x).toBeLessThan(cemeteryLand.x1 - 1)
      expect(tree.z).toBeGreaterThan(cemeteryLand.z0 + 1)
      expect(tree.z).toBeLessThan(cemeteryLand.z1 - 1)
    }
  })

  it('winds the dirt track inside the plot, clear of the tombs and walls', () => {
    for (const point of cemeteryPath) {
      expect(point.x).toBeGreaterThan(cemeteryLand.x0 + 1)
      expect(point.x).toBeLessThan(cemeteryLand.x1 - 1)
      expect(point.z).toBeGreaterThan(cemeteryLand.z0 + 1)
      expect(point.z).toBeLessThan(cemeteryLand.z1 - 1)
    }
    for (let leg = 1; leg < cemeteryPath.length; leg++) {
      const a = cemeteryPath[leg - 1]
      const b = cemeteryPath[leg]
      const steps = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.25)
      for (let step = 0; step <= steps; step++) {
        const t = step / steps
        const x = a.x + (b.x - a.x) * t
        const z = a.z + (b.z - a.z) * t
        expect(distTo(x, z, cemeteryCrypt), `track ${leg} hits the crypt`).toBeGreaterThan(1)
        expect(distTo(x, z, cemeteryWell), `track ${leg} hits the well`).toBeGreaterThan(0.9)
        expect(distTo(x, z, cemeteryStele), `track ${leg} hits the stele`).toBeGreaterThan(0.4)
        for (const wall of [...cemeteryWalls, ...cemeteryStoneFences, ...cemeteryCryptSolids, cemeteryDryWell]) {
          expect(distTo(x, z, wall), `track ${leg} hits a wall`).toBeGreaterThan(0.4)
        }
      }
    }
    const xs = cemeteryPath.map(({ x }) => x)
    const zs = cemeteryPath.map(({ z }) => z)
    expect(Math.max(...xs) - Math.min(...xs)).toBeGreaterThan(20)
    expect(Math.max(...zs) - Math.min(...zs)).toBeGreaterThan(15)
  })

  it('rotates whisper lines by seed in both locales', () => {
    const lines = new Set([0, 1, 2, 3].map((seed) => cemeteryWhisper(seed * 7)))
    expect(lines.size).toBeGreaterThan(1)
    expect(cemeteryWhisper(0)).toBe(copyFor.en.city.cemetery.whisper[0])
    expect(cemeteryWhisper(1, copyFor.vi)).toBe(copyFor.vi.city.cemetery.whisper[1])
    for (const line of copyFor.en.city.cemetery.whisper) expect(line).not.toBe('')
    for (const line of copyFor.vi.city.cemetery.whisper) expect(line).not.toBe('')
  })
})

describe('incense rite', () => {
  it('takes, lights and plants one stick per ritual grave', () => {
    let state = newCemeteryState()
    expect(state).toMatchObject({ phase: 'take', lit: 0 })
    for (let grave = 0; grave < cemeteryRites; grave++) {
      const taken = takeIncense(state)
      expect(taken.phase).toBe('light')
      expect(taken.lit).toBe(grave)
      state = taken
      const lit = lightIncense(state)
      expect(lit.phase).toBe('plant')
      state = lit
      const beat = plantIncense(state, grave)
      expect(beat.planted).toBe(true)
      state = beat.state
      expect(state.lit).toBe(grave + 1)
      expect(state.planted).toEqual(Array.from({ length: grave + 1 }, (_, i) => i))
    }
    expect(state.phase).toBe('done')
    expect(cemeteryReward(state)).toBe(cemeteryRewardXu)
    // Completed beats are no-ops and the reward cannot double-pay.
    expect(takeIncense(state)).toBe(state)
    expect(lightIncense(state)).toBe(state)
    expect(plantIncense(state, 0).state).toBe(state)
  })

  it('only advances in the right order and only at an unplanted grave', () => {
    const start = newCemeteryState()
    expect(lightIncense(start)).toBe(start)
    expect(plantIncense(start, 0).planted).toBe(false)
    const lit = lightIncense(takeIncense(start))
    expect(plantIncense(lit, -1).planted).toBe(false)
    expect(plantIncense(lit, cemeteryRites).planted).toBe(false)
    const first = plantIncense(lit, 1)
    expect(first.planted).toBe(true)
    // The same grave cannot take a second stick.
    const again = lightIncense(takeIncense(first.state))
    expect(plantIncense(again, 1).state).toBe(again)
    // And a planted grave no longer offers a face.
    expect(cemeteryGraveAt(inFront(1).x, inFront(1).z, first.state.planted)).toBe(-1)
  })

  it('finds the ritual grave the visitor stands in front of', () => {
    for (let grave = 0; grave < cemeteryRites; grave++) {
      const spot = inFront(grave)
      expect(cemeteryGraveAt(spot.x, spot.z)).toBe(grave)
      // Well clear of the headstone the visitor is in the fog, not at a face.
      expect(cemeteryGraveAt(spot.x, spot.z - cemeteryPlantReach - 0.2)).toBe(-1)
      expect(cemeteryGraveAt(spot.x + cemeteryPlantReach + 0.2, spot.z)).toBe(-1)
    }
    // Standing by the old stone in the middle is not in front of a grave.
    expect(cemeteryGraveAt(-140, -34.5)).toBe(-1)
  })

  it('marks the planted graves for the 3D smoke and rotates the beat lines', () => {
    expect(cemeteryIncenseMask([])).toBe(0)
    expect(cemeteryIncenseMask([0])).toBe(1)
    expect(cemeteryIncenseMask([0, 1, 2])).toBe(7)
    for (const kind of ['take', 'light', 'plant'] as const) {
      expect(cemeteryLine(kind, 0)).not.toBe('')
      expect(cemeteryLine(kind, 1, copyFor.vi)).not.toBe('')
      expect(copyFor.en.city.cemetery[kind]).not.toBe('')
    }
    expect(new Set([0, 1, 2].map((seed) => cemeteryLine('take', seed))).size).toBeGreaterThan(1)
    expect(copyFor.en.city.cemetery.doneLine(cemeteryRewardXu)).toContain('15')
  })
})

describe('wandering soul', () => {
  it('keeps the gate mouth, the incense bowl and a marked grave safe', () => {
    // Dropped back at the gate the visitor is out of the soul's reach.
    expect(cemeterySoulSafe(cemeteryGateIn.x, cemeteryGateIn.z, -1)).toBe(true)
    expect(cemeteryGateIn.x).toBeGreaterThanOrEqual(cemeteryZone.x0)
    expect(cemeteryGateIn.x).toBeLessThanOrEqual(cemeteryZone.x1)
    expect(cemeteryGateIn.z).toBeGreaterThanOrEqual(cemeteryZone.z0)
    expect(cemeteryGateIn.z).toBeLessThanOrEqual(cemeteryZone.z1)
    expect(Math.hypot(cemeteryGateIn.x - cemeteryGateMouth.x, cemeteryGateIn.z - cemeteryGateMouth.z))
      .toBeLessThanOrEqual(cemeterySoulGateSafe)
    expect(cemeterySoulSafe(cemeteryGateMouth.x, cemeteryGateMouth.z, -1)).toBe(true)
    expect(cemeterySoulSafe(cemeteryGateMouth.x + cemeterySoulGateSafe + 0.2, cemeteryGateMouth.z, -1)).toBe(false)
    // The bowl at the foot of the old stone is the safe spot in the middle.
    expect(cemeteryBowl.x).toBeCloseTo((cemeteryStele.x0 + cemeteryStele.x1) / 2)
    expect(cemeteryBowl.z).toBeLessThan((cemeteryStele.z0 + cemeteryStele.z1) / 2 - 0.4)
    expect(cemeterySoulSafe(cemeteryBowl.x, cemeteryBowl.z, -1)).toBe(true)
    expect(cemeterySoulSafe(cemeteryBowl.x + cemeterySoulBowlSafe + 0.2, cemeteryBowl.z, -1)).toBe(false)
    // Standing in front of an unplanted ritual grave is safe too; open ground is not.
    for (let grave = 0; grave < cemeteryRites; grave++) {
      const spot = inFront(grave)
      expect(cemeterySoulSafe(spot.x, spot.z, cemeteryGraveAt(spot.x, spot.z))).toBe(true)
      expect(cemeterySoulSafe(spot.x, spot.z, -1)).toBe(false)
    }
  })

  it('wakes only near a grave or down by the old well', () => {
    expect(cemeterySoulProvoked(cemeteryPath[0].x, cemeteryPath[0].z)).toBe(false)
    for (const grave of cemeteryGraves) {
      expect(cemeterySoulProvoked(grave.x, grave.z + cemeterySoulGraveReach - 0.1)).toBe(true)
    }
    // The track runs down to the well inside the lured corner of the plot.
    const byWell = cemeteryPath.find((point) => point.x >= cemeteryWellLure.x0 && point.x <= cemeteryWellLure.x1
      && point.z >= cemeteryWellLure.z0 && point.z <= cemeteryWellLure.z1)
    expect(byWell).toBeDefined()
    expect(cemeterySoulProvoked(byWell!.x, byWell!.z)).toBe(true)
  })

  it('starts over its central grave and drifts at a walk along the track', () => {
    expect(cemeterySoulHome).toEqual({ x: -140, z: -38 })
    expect(cemeteryGraves).toContainEqual({ x: -140, z: -38, ritual: false })
    expect(cemeterySoulWanderSpeed).toBeLessThan(cemeterySoulChaseSpeed)
    expect(cemeterySoulChaseSpeed).toBeLessThan(walkSpeed)
    const start = newSoulState()
    expect(start).toMatchObject({ x: cemeterySoulHome.x, z: cemeterySoulHome.z, mode: 'wander', caught: false })
    expect(start.node).toBeGreaterThanOrEqual(0)
    expect(start.node).toBeLessThan(cemeteryPath.length)
    // Nobody stirs the graves: the soul follows the dirt track the whole time.
    let soul: SoulState = start
    let node = soul.node
    for (let step = 0; step < 240; step++) {
      soul = stepCemeterySoul(soul, cemeteryGateMouth.x, cemeteryGateMouth.z, 0.05, { graveAt: -1 })
      expect(soul.mode).toBe('wander')
      expect(soul.caught).toBe(false)
      expect(soul.x).toBeGreaterThan(cemeteryZone.x0)
      expect(soul.x).toBeLessThan(cemeteryZone.x1)
      expect(soul.z).toBeGreaterThan(cemeteryZone.z0)
      expect(soul.z).toBeLessThan(cemeteryZone.z1)
      node = soul.node
    }
    expect(Math.hypot(soul.x - start.x, soul.z - start.z)).toBeGreaterThan(1)
    expect(node).not.toBe(start.node)
  })

  it('lunges when a grave is stirred and catches within arm\'s reach', () => {
    const player = { x: -143.0, z: -31.0 }
    expect(cemeterySoulProvoked(player.x, player.z)).toBe(true)
    expect(cemeterySoulSafe(player.x, player.z, cemeteryGraveAt(player.x, player.z))).toBe(false)
    let soul: SoulState = { x: -143.0, z: -33.5, mode: 'wander', node: 0, caught: false }
    let gap = Math.hypot(player.x - soul.x, player.z - soul.z)
    expect(gap).toBeGreaterThan(cemeterySoulCatchRadius)
    expect(gap).toBeLessThanOrEqual(cemeterySoulSight)
    const lunge = stepCemeterySoul(soul, player.x, player.z, 0.05, { graveAt: -1 })
    expect(lunge.mode).toBe('chase')
    expect(lunge.caught).toBe(false)
    const closer = Math.hypot(player.x - lunge.x, player.z - lunge.z)
    expect(closer).toBeLessThan(gap)
    expect(gap - closer).toBeLessThanOrEqual(cemeterySoulChaseSpeed * 0.05 + 1e-6)
    expect(gap - closer).toBeGreaterThan(cemeterySoulWanderSpeed * 0.05)
    soul = lunge
    // It keeps closing until it grabs the visitor, then lets go and drifts back.
    let caught = false
    for (let step = 0; step < 120 && !caught; step++) {
      const next = stepCemeterySoul(soul, player.x, player.z, 0.05, { graveAt: -1 })
      if (next.caught) {
        expect(next.mode).toBe('wander')
        expect(Math.hypot(player.x - next.x, player.z - next.z)).toBeLessThanOrEqual(cemeterySoulCatchRadius)
        caught = true
      }
      soul = next
    }
    expect(caught).toBe(true)
    // Far away with nothing stirred it drops the chase on the spot.
    const far = stepCemeterySoul({ x: -143.0, z: -33.5, mode: 'chase', node: 0, caught: false }, -165.0, -40.0, 0.05, { graveAt: -1 })
    expect(far.mode).toBe('wander')
  })

  it('stays quiet with the motion reduced or the rite done', () => {
    const player = { x: -143.0, z: -31.0 }
    const start: SoulState = { x: -143.0, z: -33.5, mode: 'wander', node: 0, caught: false }
    let quiet = start
    for (let step = 0; step < 120; step++) {
      quiet = stepCemeterySoul(quiet, player.x, player.z, 0.05, { graveAt: -1, still: true })
      expect(quiet.mode).toBe('wander')
      expect(quiet.caught).toBe(false)
    }
    const done = stepCemeterySoul(start, player.x, player.z, 0.05, { graveAt: -1, done: true })
    expect(done.mode).toBe('wander')
    // Safe at the bowl, an ongoing chase breaks off without a catch.
    const atBowl = stepCemeterySoul({ ...start, mode: 'chase' }, cemeteryBowl.x, cemeteryBowl.z, 0.05, { graveAt: -1 })
    expect(atBowl.mode).toBe('wander')
    expect(atBowl.caught).toBe(false)
  })

  it('marks planted graves from the mask and rotates the catch lines', () => {
    expect(cemeteryPlantedFromMask(0)).toEqual([])
    expect(cemeteryPlantedFromMask(5)).toEqual([0, 2])
    expect(cemeteryPlantedFromMask(cemeteryIncenseMask([0, 1, 2]))).toEqual([0, 1, 2])
    expect(cemeteryCatchLine(0)).toBe(copyFor.en.city.cemetery.catchLine[0])
    expect(cemeteryCatchLine(1, copyFor.vi)).toBe(copyFor.vi.city.cemetery.catchLine[1])
    for (const line of copyFor.en.city.cemetery.catchLine) expect(line).not.toBe('')
    for (const line of copyFor.vi.city.cemetery.catchLine) expect(line).not.toBe('')
    expect(new Set([0, 1, 2].map((seed) => cemeteryCatchLine(seed))).size).toBeGreaterThan(1)
  })
})

describe('floating lanterns', () => {
  it('lets one lantern go at a time from the bridge head', () => {
    const t0 = 1_000_000
    let floats = newCemeteryFloats()
    expect(floats.total).toBe(0)
    expect(floatsAfloat(floats, t0)).toBe(0)
    expect(floatsWait(floats, t0)).toBe(0)
    const first = releaseFloat(floats, t0)
    expect(first.released).toBe(true)
    floats = first.state
    expect(floats.total).toBe(1)
    expect(floatsAfloat(floats, t0)).toBe(1)
    expect(floatsWait(floats, t0)).toBeCloseTo(cemeteryFloatGap)
    // A second tap inside the gap is refused and the state does not move.
    const early = releaseFloat(floats, t0 + 300)
    expect(early.released).toBe(false)
    expect(early.state).toBe(floats)
    // Once the gap has passed the next one is let go.
    const second = releaseFloat(floats, t0 + cemeteryFloatGap * 1000)
    expect(second.released).toBe(true)
    expect(second.state.total).toBe(2)
    expect(floatsAfloat(second.state, t0 + cemeteryFloatGap * 1000)).toBe(2)
  })

  it('caps how many lanterns float on the channel at once', () => {
    const t0 = 1_000_000
    let floats = newCemeteryFloats()
    let released = 0
    for (let tap = 0; tap < cemeteryFloatMax + 3; tap++) {
      const beat = releaseFloat(floats, t0 + tap * cemeteryFloatGap * 1000)
      if (beat.released) released++
      floats = beat.state
    }
    expect(released).toBe(cemeteryFloatMax)
    expect(floats.total).toBe(cemeteryFloatMax)
    expect(floatsAfloat(floats, t0 + cemeteryFloatMax * cemeteryFloatGap * 1000)).toBe(cemeteryFloatMax)
    // Once that batch has faded out the channel takes a new one.
    const cleared = t0 + cemeteryFloatLife * 1000 + cemeteryFloatGap * 1000 * 8
    expect(floatsAfloat(floats, cleared)).toBe(0)
    const next = releaseFloat(floats, cleared)
    expect(next.released).toBe(true)
    expect(next.state.total).toBe(cemeteryFloatMax + 1)
    expect(floatsAfloat(next.state, cleared)).toBe(1)
  })

  it('drifts each lantern out from the shore and fades it into the fog', () => {
    const at = 2_000_000
    expect(floatDrift(at, at)).toBe(0)
    expect(floatDrift(at, at + cemeteryFloatLife * 1000)).toBe(1)
    expect(floatDrift(at, at + cemeteryFloatLife * 500)).toBeGreaterThan(0.5)
    expect(floatDrift(at, at + cemeteryFloatLife * 500)).toBeLessThan(1)
    expect(floatFade(at, at)).toBe(0)
    expect(floatFade(at, at + 1200)).toBe(1)
    expect(floatFade(at, at + cemeteryFloatLife * 500)).toBe(1)
    expect(floatFade(at, at + cemeteryFloatLife * 1000 - 1000)).toBeLessThan(0.3)
    expect(floatFade(at, at + cemeteryFloatLife * 1000)).toBe(0)
    let last = 0
    for (let k = 0; k <= 40; k++) {
      const out = floatDrift(at, at + (cemeteryFloatLife * 1000 * k) / 40)
      expect(out).toBeGreaterThanOrEqual(last - 1e-9)
      last = out
    }
  })

  it('offers the lantern button at the cemetery bridge head', () => {
    expect(cemeteryFloatNear(cemeteryFloatStart.x, cemeteryFloatStart.z)).toBe(true)
    expect(cemeteryFloatNear(cemeteryFloatStart.x, cemeteryFloatStart.z + cemeteryFloatReach - 0.1)).toBe(true)
    expect(cemeteryFloatNear(cemeteryFloatStart.x, cemeteryFloatStart.z + cemeteryFloatReach + 0.1)).toBe(false)
    expect(cemeteryFloatNear(cemeteryGateIn.x, cemeteryGateIn.z)).toBe(true)
    expect(cemeteryFloatNear(cemeteryGateX, -35)).toBe(false)
    // The lanterns drift out into the sea channel between the island and the
    // west land, clear of both shores, heading away from the bridge head.
    expect(cemeteryFloatStart.z).toBeGreaterThan(cemeteryIsland.z1)
    expect(cemeteryFloatStart.z).toBeLessThan(-10.0)
    expect(cemeteryFloatEnd.z).toBeGreaterThan(cemeteryIsland.z1)
    expect(cemeteryFloatEnd.z).toBeLessThan(-10.0)
    expect(cemeteryFloatEnd.x).toBeGreaterThan(cemeteryFloatStart.x)
    expect(cemeteryFloatGap).toBeLessThan(cemeteryFloatLife)
  })
})
