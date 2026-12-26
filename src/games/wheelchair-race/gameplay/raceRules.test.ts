import { describe, expect, it } from 'vitest'
import { grandPrixPath, rockObstacles, streetHalfWidth, trackLength } from '../track/grandPrix'
import {
  applySteadyHands,
  BASE_RACE_SPEED,
  BELL_RANGE_M,
  BOOST_MULTIPLIER,
  CARVE_BOOST_MS,
  CARVE_ENGAGE_SEC,
  CARVE_LEVEL_SEC,
  computeTopSpeed,
  createCarveState,
  decideBotItemUse,
  DRAFT_BOOST_MS,
  DRAFT_MULTIPLIER,
  DRAFT_REQUIRED_SEC,
  evaluatePushOff,
  extendBoostUntil,
  hitsTailwindStrip,
  inSeabedShortcut,
  inTrickZone,
  isCatchUpItem,
  isDraftingBehind,
  lanternRows,
  PUSH_OFF_WINDOW,
  RACER_PROFILES,
  resolveChairContact,
  ROCK_SPEED_FACTOR,
  rollRaceItem,
  rubberBandFactor,
  RUMBLE_SPEED_FACTOR,
  seabedShortcutRange,
  stepCarve,
  stepDraft,
  stepEdgeRule,
  tailwindStrips,
  trickZones,
  XU_SPEED_CAP,
} from './raceRules'

describe('Kart speed model and push-off start (K1)', () => {
  it('computes top speed with Xu cap 10, pace class, boosts, rumble edge, and wobble', () => {
    const base = computeTopSpeed({ slope: 1, xuCount: 0, paceClass: 'brisk' })
    expect(base).toBeCloseTo(BASE_RACE_SPEED, 5)

    // +1% per Xu capped at 10 (+10%).
    expect(computeTopSpeed({ slope: 1, xuCount: 10 })).toBeCloseTo(9 * 1.1, 5)
    expect(computeTopSpeed({ slope: 1, xuCount: 25 })).toBeCloseTo(9 * 1.1, 5)

    // Pace classes.
    expect(computeTopSpeed({ slope: 1, xuCount: 0, paceClass: 'stroll' })).toBeCloseTo(9 * 0.85, 5)
    expect(computeTopSpeed({ slope: 1, xuCount: 0, paceClass: 'express' })).toBeCloseTo(9 * 1.15, 5)

    // Boost and kite do not multiply each other.
    expect(computeTopSpeed({ slope: 1, xuCount: 0, boosting: true, kiteTow: true })).toBeCloseTo(9 * BOOST_MULTIPLIER, 5)
    expect(computeTopSpeed({ slope: 1, xuCount: 0, drafting: true })).toBeCloseTo(9 * DRAFT_MULTIPLIER, 5)

    // Soft edge rumble & rock wobble keep rolling instead of stopping dead.
    expect(computeTopSpeed({ slope: 1, xuCount: 0, rumbleEdge: true })).toBeCloseTo(9 * RUMBLE_SPEED_FACTOR, 5)
    expect(computeTopSpeed({ slope: 1, xuCount: 0, wobble: true })).toBeCloseTo(9 * ROCK_SPEED_FACTOR, 5)
    expect(computeTopSpeed({ slope: 1, xuCount: 0, classicStuck: true })).toBe(0)
  })

  it('stacks boosts by extending the deadline, never multiplying', () => {
    const now = 10_000
    const first = extendBoostUntil(0, now, 1000)
    expect(first).toBe(11_000)
    const stacked = extendBoostUntil(first, now + 200, 800)
    expect(stacked).toBe(11_800)
    const capped = extendBoostUntil(stacked, now + 200, 10_000)
    expect(capped).toBe(now + 200 + 4500)
  })

  it('evaluates the 0.25 s push-off start window on "2" and wobbles on early press', () => {
    expect(PUSH_OFF_WINDOW.maxMs - PUSH_OFF_WINDOW.minMs).toBe(250)
    expect(evaluatePushOff(2500)).toBe('wobble')
    expect(evaluatePushOff(1601)).toBe('wobble')
    expect(evaluatePushOff(1600)).toBe('boost')
    expect(evaluatePushOff(1450)).toBe('boost')
    expect(evaluatePushOff(1350)).toBe('boost')
    expect(evaluatePushOff(1349)).toBe('none')
    expect(evaluatePushOff(0)).toBe('none')
  })
})

describe('Carve drift, edge rules, steady hands, and track features (K1)', () => {
  it('engages after 0.35 s above 0.7 steer, steps 3 levels, and releases corresponding boost', () => {
    const c = createCarveState()
    // Below engage time: not active yet.
    stepCarve(c, { steer: 0.85, speed: 9, dt: 0.2, onEdge: false, hitRock: false })
    expect(c.active).toBe(false)
    stepCarve(c, { steer: 0.85, speed: 9, dt: CARVE_ENGAGE_SEC - 0.15, onEdge: false, hitRock: false })
    expect(c.active).toBe(true)
    expect(c.level).toBe(0)

    // Level 1 -> 2 -> 3.
    stepCarve(c, { steer: 0.85, speed: 9, dt: CARVE_LEVEL_SEC[0], onEdge: false, hitRock: false })
    expect(c.level).toBe(1)
    stepCarve(c, { steer: 0.85, speed: 9, dt: CARVE_LEVEL_SEC[1] - CARVE_LEVEL_SEC[0], onEdge: false, hitRock: false })
    expect(c.level).toBe(2)
    stepCarve(c, { steer: 0.85, speed: 9, dt: CARVE_LEVEL_SEC[2] - CARVE_LEVEL_SEC[1], onEdge: false, hitRock: false })
    expect(c.level).toBe(3)

    const release = stepCarve(c, { steer: 0.1, speed: 9, dt: 0.05, onEdge: false, hitRock: false })
    expect(release.releasedLevel).toBe(3)
    expect(release.boostMs).toBe(CARVE_BOOST_MS[3])
    expect(c.active).toBe(false)
  })

  it('cancels carve charge on edge touch, rock hit, slow speed, or steadyHands', () => {
    for (const bad of [
      { onEdge: true, hitRock: false, speed: 9, steadyHands: false },
      { onEdge: false, hitRock: true, speed: 9, steadyHands: false },
      { onEdge: false, hitRock: false, speed: 4, steadyHands: false },
      { onEdge: false, hitRock: false, speed: 9, steadyHands: true },
    ]) {
      const c = createCarveState()
      stepCarve(c, { steer: -0.9, speed: 9, dt: 0.4, onEdge: false, hitRock: false })
      stepCarve(c, { steer: -0.9, speed: 9, dt: 0.7, onEdge: false, hitRock: false })
      expect(c.level).toBe(1)
      const res = stepCarve(c, { steer: -0.9, dt: 0.05, ...bad })
      expect(res.canceled).toBe(true)
      expect(res.boostMs).toBe(0)
      expect(c.active).toBe(false)
    }
  })

  it('keeps default edge soft (rumble, never stuck) and allows classic stop-dead when enabled', () => {
    expect(stepEdgeRule(streetHalfWidth, 0, false, false)).toEqual({ stuck: false, rumble: true })
    expect(stepEdgeRule(0, 0, false, false)).toEqual({ stuck: false, rumble: false })
    expect(stepEdgeRule(streetHalfWidth, 0, true, false)).toEqual({ stuck: true, rumble: false })
  })

  it('pulls away from edges and rocks under steady hands assist', () => {
    const L = trackLength(grandPrixPath)
    const rocks = rockObstacles(grandPrixPath)
    const nearEdge = streetHalfWidth - 0.1
    const pulled = applySteadyHands(nearEdge, rocks[0].s - 3, rocks, L, 0.1)
    expect(pulled).toBeLessThan(nearEdge)
  })

  it('places 3 tailwind strips, 5 trick zones, 4 lantern rows, and an inside seabed shortcut', () => {
    const L = trackLength(grandPrixPath)
    const strips = tailwindStrips(grandPrixPath)
    const tricks = trickZones(grandPrixPath)
    const lanterns = lanternRows(grandPrixPath)
    const shortcut = seabedShortcutRange(grandPrixPath)

    expect(strips).toHaveLength(3)
    expect(tricks).toHaveLength(5)
    expect(lanterns).toHaveLength(4)
    expect(hitsTailwindStrip(strips[0].s, 0, strips, L)).toBe(0)
    expect(hitsTailwindStrip(strips[0].s, 1.4, strips, L)).toBe(-1)
    expect(inTrickZone(tricks[4].s, tricks, L)).toBe(4)
    expect(inSeabedShortcut((shortcut.startS + shortcut.endS) / 2, 1.0, true, shortcut)).toBe(true)
    expect(inSeabedShortcut((shortcut.startS + shortcut.endS) / 2, 1.0, false, shortcut)).toBe(false)
  })
})

describe('Rivals, drafting, contact, and items (K2 & K3)', () => {
  it('defines 6 unique racer profiles with gentle rubber-banding in [0.96, 1.04]', () => {
    expect(RACER_PROFILES).toHaveLength(6)
    expect(new Set(RACER_PROFILES.map((r) => r.number)).size).toBe(6)
    expect(rubberBandFactor(150, 100)).toBe(0.96)
    expect(rubberBandFactor(100, 100)).toBe(1.0)
    expect(rubberBandFactor(50, 100)).toBe(1.04)
  })

  it('separates overlapping chairs laterally without stopping them', () => {
    const racers = [
      { total: 40, lat: 0, speed: 9, weight: 1 },
      { total: 40.4, lat: 0.1, speed: 9.5, weight: 1 },
    ]
    expect(resolveChairContact(racers)).toBe(true)
    expect(Math.abs(racers[0].lat - racers[1].lat)).toBeGreaterThan(0.25)
    expect(racers[0].speed).toBe(9)
    expect(racers[1].speed).toBe(9.5)
  })

  it('triggers a 1 s draft boost after 1.2 s behind a rival', () => {
    const pack = [{ total: 20, lat: 0 }, { total: 24, lat: 0.2 }]
    expect(isDraftingBehind(pack[0].total, pack[0].lat, pack, 0)).toBe(true)
    let timer = 0
    let triggered = false
    for (let i = 0; i < 12; i++) {
      const step = stepDraft(timer, true, 0.1)
      timer = step.nextTimer
      if (step.triggered) triggered = true
    }
    expect(triggered).toBe(true)
    expect(DRAFT_REQUIRED_SEC).toBe(1.2)
    expect(DRAFT_BOOST_MS).toBe(1000)
  })

  it('rolls position-weighted items deterministically and grants >= 60% catch-up items in 3rd-6th', () => {
    let seed = 73129
    let catchUpCount = 0
    const rolls = 200
    for (let i = 0; i < rolls; i++) {
      const rolled = rollRaceItem(seed, 3 + (i % 4), 6, 0.4)
      seed = rolled.nextSeed
      if (isCatchUpItem(rolled.item)) catchUpCount++
    }
    expect(catchUpCount / rolls).toBeGreaterThanOrEqual(0.6)

    // 1st place never rolls kiteTow.
    let s1 = 12345
    for (let i = 0; i < 100; i++) {
      const rolled = rollRaceItem(s1, 1, 6, 0.3)
      s1 = rolled.nextSeed
      expect(rolled.item).not.toBe('kiteTow')
    }

    // Kite tow does not roll in the final 15% of the lap.
    let sLate = 99999
    for (let i = 0; i < 100; i++) {
      const rolled = rollRaceItem(sLate, 6, 6, 0.9)
      sLate = rolled.nextSeed
      expect(rolled.item).not.toBe('kiteTow')
    }
  })

  it('decides bot item usage based on rivals and threats', () => {
    const pack = [
      { total: 50, lat: 0 },
      { total: 44, lat: 0 },
      { total: 48, lat: 0.1 },
    ]
    expect(decideBotItemUse('shuttlecock', 1, pack, 750, false, false)).toBe(true)
    expect(decideBotItemUse('mangoPeel', 0, pack, 750, false, false)).toBe(true)
    expect(decideBotItemUse('bicycleBell', 2, pack, 750, false, false)).toBe(true)
    expect(BELL_RANGE_M).toBe(4)
    expect(XU_SPEED_CAP).toBe(10)
  })
})
