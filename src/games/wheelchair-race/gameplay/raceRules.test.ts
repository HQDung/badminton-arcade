import { describe, expect, it } from 'vitest'
import { grandPrixPath, pointAt, rockObstacles, streetHalfWidth, trackLength, turnDelta } from '../track/grandPrix'
import {
  applySteadyHands,
  BASE_RACE_SPEED,
  BELL_RANGE_M,
  BOOST_MULTIPLIER,
  CARVE_BOOST_MS,
  CARVE_ENGAGE_SEC,
  CARVE_LEVEL_SEC,
  CARVE_STEER_THRESHOLD,
  computeTopSpeed,
  createCarveState,
  decideBotItemUse,
  DRAFT_BOOST_MS,
  DRAFT_MULTIPLIER,
  DRAFT_REQUIRED_SEC,
  evaluatePushOff,
  startLightStateForCountdown,
  extendBoostUntil,
  hitsTailwindStrip,
  inSeabedShortcut,
  inTrickZone,
  isCatchUpItem,
  closestDraftTarget,
  driftBranchCount,
  shortcutCueState,
  isDraftingBehind,
  lanternRows,
  PUSH_OFF_WINDOW,
  RACER_PROFILES,
  resolveChairContact,
  stepChairContactMotion,
  ROCK_SPEED_FACTOR,
  rollRaceItem,
  rubberBandFactor,
  RUMBLE_SPEED_FACTOR,
  seabedShortcutRange,
  stepBotDecisionInto,
  stepCarve,
  stepDraft,
  stepEdgeRule,
  tailwindStrips,
  trickZones,
  XU_SPEED_CAP,
  type BotDecision,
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

  it('engages drift with moderate analog steer (0.6) and reaches tier 1 quickly', () => {
    const c = createCarveState()
    stepCarve(c, { steer: 0.6, speed: 9, dt: 0.24, onEdge: false, hitRock: false })
    expect(c.active).toBe(true)
    stepCarve(c, { steer: 0.6, speed: 9, dt: 0.36, onEdge: false, hitRock: false })
    expect(c.level).toBe(1)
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

  it('separates side-by-side pushing racers smoothly over multiple frames without ping-pong jitter', () => {
    const cooldowns = new Map<number, number>()
    const dt = 1 / 60
    const racers = [
      { total: 50, lat: -0.1, speed: 9, weight: 1, bumpVel: 0, bumpLean: 0, yieldLat: 0, yieldUntil: 0 },
      { total: 50, lat: 0.1, speed: 9, weight: 1, bumpVel: 0, bumpLean: 0, yieldLat: 0, yieldUntil: 0 },
    ]
    const deltas: number[] = []
    let prevLat0 = racers[0].lat
    for (let f = 0; f < 40; f++) {
      // Simulate both racers gently pressing inward toward center every frame.
      racers[0].lat += 0.015
      racers[1].lat -= 0.015
      resolveChairContact(racers, 3.4, { dt, nowMs: f * 16.67, pairCooldowns: cooldowns })
      stepChairContactMotion(racers[0], dt, 3.4)
      stepChairContactMotion(racers[1], dt, 3.4)
      deltas.push(racers[0].lat - prevLat0)
      prevLat0 = racers[0].lat
    }
    // Racer 0 separates cleanly left with zero huge single-frame teleport jumps.
    expect(Math.max(...deltas.map(Math.abs))).toBeLessThan(0.12)
    expect(racers[0].lat).toBeLessThan(-0.2)
    expect(racers[1].lat).toBeGreaterThan(0.2)
    // AI yield timestamp is set away from the contact.
    expect(racers[1].yieldLat).toBeGreaterThan(0)
    expect(racers[1].yieldUntil).toBeGreaterThan(0)
    // Edge-pin test: pushing into the right rail never bounces backward or exceeds bounds.
    const edgePair = [
      { total: 50, lat: 3.15, speed: 9, weight: 1, bumpVel: 0, bumpLean: 0, yieldLat: 0, yieldUntil: 0 },
      { total: 50, lat: 3.35, speed: 9, weight: 1, bumpVel: 0, bumpLean: 0, yieldLat: 0, yieldUntil: 0 },
    ]
    const edgeCooldowns = new Map<number, number>()
    for (let f = 0; f < 20; f++) {
      edgePair[0].lat += 0.01
      resolveChairContact(edgePair, 3.4, { dt, nowMs: f * 16.67, pairCooldowns: edgeCooldowns })
      stepChairContactMotion(edgePair[0], dt, 3.4)
      stepChairContactMotion(edgePair[1], dt, 3.4)
      expect(edgePair[1].lat).toBeLessThanOrEqual(3.4)
      expect(edgePair[1].lat).toBeGreaterThanOrEqual(-3.4)
    }
    expect(edgePair[1].bumpVel).toBe(0)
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

  it('syncs start-gate lights strictly to the 1350..1600ms push-off window', () => {
    expect(startLightStateForCountdown(2400, true)).toBe(1)
    expect(startLightStateForCountdown(1601, true)).toBe(1)
    expect(startLightStateForCountdown(1600, true)).toBe(3)
    expect(startLightStateForCountdown(1450, true)).toBe(3)
    expect(startLightStateForCountdown(1350, true)).toBe(3)
    expect(startLightStateForCountdown(1349, true)).toBe(1)
    expect(startLightStateForCountdown(0, true)).toBe(2)
    expect(startLightStateForCountdown(1450, false)).toBe(2)
  })

  it('picks the closest valid drafting rival and maps drift tiers to 1/2/3 spark branches', () => {
    const pack = [
      { total: 100, lat: 0 },
      { total: 106.5, lat: 0.2 }, // valid, farther
      { total: 103.0, lat: -0.4 }, // valid, closer -> must win
      { total: 101.0, lat: 0 }, // too close (< 1.5m)
      { total: 104.0, lat: 0.9 }, // too wide (|lat| > 0.75m)
      { total: 109.0, lat: 0 }, // too far (> 8.0m)
    ]
    expect(closestDraftTarget(100, 0, pack, 0)).toBe(2)
    expect(closestDraftTarget(100, 0, pack, 0, 2)).toBe(1)
    expect(closestDraftTarget(100, 2.0, pack, 0)).toBe(-1)
    expect(driftBranchCount(0)).toBe(0)
    expect(driftBranchCount(1)).toBe(1)
    expect(driftBranchCount(2)).toBe(2)
    expect(driftBranchCount(3)).toBe(3)
    expect(driftBranchCount(5)).toBe(3)
  })

  it('tracks seabed shortcut cue state (hollow without boost/kite, solid when active)', () => {
    const range = { startS: 660, endS: 686, minLat: 0.95 }
    expect(shortcutCueState(630, true, range).active).toBe(false)
    expect(shortcutCueState(644, false, range)).toEqual({ active: true, filled: false, distanceToStart: 16 })
    expect(shortcutCueState(644, true, range)).toEqual({ active: true, filled: true, distanceToStart: 16 })
    expect(shortcutCueState(654, false, range)).toEqual({ active: true, filled: false, distanceToStart: 6 })
    expect(shortcutCueState(654, true, range)).toEqual({ active: true, filled: true, distanceToStart: 6 })
    expect(shortcutCueState(665, true, range).active).toBe(false)
  })

  it('distinguishes drafter (draft then overtake) and lateBraker (charge drift then release)', () => {
    const drafter = RACER_PROFILES.find((p) => p.trait === 'drafter')!
    const lateBraker = RACER_PROFILES.find((p) => p.trait === 'lateBraker')!
    const out: BotDecision = { targetLat: 0, carveSteer: 0, action: 'cruise' }
    const pack = [
      { total: 105.5, lat: 0.1 }, // lead rival 5.5m ahead
      { total: 100, lat: -0.4 }, // self
    ]

    // Drafter tucks behind rival while building draft.
    stepBotDecisionInto(out, drafter, 100, -0.4, 750, [], pack, 1, 1000, [], { draftBoosting: false, seed: 42 })
    expect(out.action).toBe('draft')
    expect(out.targetLat).toBeCloseTo(0.1, 5)

    // Drafter pulls out to overtake when draft boost is active, reproducible per seed.
    stepBotDecisionInto(out, drafter, 100, 0.1, 750, [], pack, 1, 1000, [], { draftBoosting: true, seed: 42 })
    expect(out.action).toBe('overtake')
    const passA = out.targetLat
    expect(Math.abs(passA - 0.1)).toBeGreaterThanOrEqual(0.9)
    stepBotDecisionInto(out, drafter, 100, 0.1, 750, [], pack, 1, 1000, [], { draftBoosting: true, seed: 42 })
    expect(out.targetLat).toBeCloseTo(passA, 5)

    // Blocked on both sides by rock and rival -> drafter stays tucked safely in draft.
    const blockedRocks = [{ s: 104, lat: 1.45 }]
    const blockedPack = [
      { total: 102.2, lat: 0.1 },
      { total: 100, lat: 0.1 },
      { total: 101.2, lat: -1.25 },
    ]
    stepBotDecisionInto(out, drafter, 100, 0.1, 750, blockedRocks, blockedPack, 1, 1000, [], { draftBoosting: true, seed: 42 })
    expect(out.action).toBe('draft')

    // Late braker charges drift into corner and releases on exit.
    stepBotDecisionInto(out, lateBraker, 100, 0, 750, [], pack, 1, 1000, [], { carveActive: false, turnNow: 0.14, turnAhead: 0.18 })
    expect(out.action).toBe('driftCharge')
    expect(Math.abs(out.carveSteer)).toBeGreaterThanOrEqual(CARVE_STEER_THRESHOLD)

    stepBotDecisionInto(out, lateBraker, 120, 0.8, 750, [], pack, 1, 1000, [], { carveActive: true, turnNow: 0.02, turnAhead: 0.03 })
    expect(out.action).toBe('driftRelease')
    expect(out.carveSteer).toBe(0)

    // Rock ahead overrides corner drift so lateBraker never rams rocks to hold charge.
    stepBotDecisionInto(out, lateBraker, 100, 0, 750, [{ s: 104, lat: 0 }], pack, 1, 1000, [], { carveActive: true, turnNow: 0.16, turnAhead: 0.18 })
    expect(out.action).toBe('avoid')
    expect(out.carveSteer).toBe(0)
  })

  it('simulates a deterministic full lap with distinct AI styles, no teleporting, and no free speed', () => {
    const lapLength = trackLength(grandPrixPath)
    const rocks = rockObstacles(grandPrixPath)
    const rows = lanternRows(grandPrixPath)
    const drafter = RACER_PROFILES.find((p) => p.trait === 'drafter')!
    const lateBraker = RACER_PROFILES.find((p) => p.trait === 'lateBraker')!
    const steady = RACER_PROFILES.find((p) => p.trait === 'steady')!

    const runSim = (seed: number) => {
      const racers = [
        { profile: steady, total: 2, lat: 0, speed: 7, draftTimer: 0, draftBoostUntil: 0, boostUntil: 0, carve: createCarveState(), draftSteps: 0, overtakeSteps: 0, driftCharges: 0, driftReleases: 0, maxLatStep: 0 },
        { profile: drafter, total: 0, lat: -0.6, speed: 7, draftTimer: 0, draftBoostUntil: 0, boostUntil: 0, carve: createCarveState(), draftSteps: 0, overtakeSteps: 0, driftCharges: 0, driftReleases: 0, maxLatStep: 0 },
        { profile: lateBraker, total: 0, lat: 0.6, speed: 7, draftTimer: 0, draftBoostUntil: 0, boostUntil: 0, carve: createCarveState(), draftSteps: 0, overtakeSteps: 0, driftCharges: 0, driftReleases: 0, maxLatStep: 0 },
      ]
      const dt = 0.05
      const out: BotDecision = { targetLat: 0, carveSteer: 0, action: 'cruise' }
      let now = 0
      const maxSpeedCeil = computeTopSpeed({ slope: 1.08, xuCount: 0, boosting: true }) * 1.04
      let exceededSpeedCap = false

      for (let step = 0; step < 3000; step++) {
        now += dt * 1000
        for (let i = 0; i < racers.length; i++) {
          const r = racers[i]
          const wrappedS = ((r.total % lapLength) + lapLength) % lapLength
          const behind = closestDraftTarget(r.total, r.lat, racers, i) >= 0
          const draftStep = stepDraft(r.draftTimer, behind, dt)
          r.draftTimer = draftStep.nextTimer
          if (draftStep.triggered) r.draftBoostUntil = Math.max(r.draftBoostUntil, now + DRAFT_BOOST_MS)

          const yawHere = pointAt(r.total, grandPrixPath).yaw
          const turnNow = turnDelta(yawHere, pointAt(r.total + 5, grandPrixPath).yaw)
          const turnAhead = turnDelta(yawHere, pointAt(r.total + 11, grandPrixPath).yaw)
          stepBotDecisionInto(out, r.profile, wrappedS, r.lat, lapLength, rocks, racers, i, now, rows, {
            draftBoosting: now < r.draftBoostUntil,
            carveActive: r.carve.active,
            turnNow,
            turnAhead,
            seed,
          })
          if (out.action === 'draft') r.draftSteps++
          if (out.action === 'overtake') r.overtakeSteps++
          if (out.action === 'driftCharge') r.driftCharges++

          const prevLat = r.lat
          r.lat = Math.max(-streetHalfWidth + 0.35, Math.min(streetHalfWidth - 0.35, r.lat + (out.targetLat - r.lat) * Math.min(1, dt * 3.2)))
          r.maxLatStep = Math.max(r.maxLatStep, Math.abs(r.lat - prevLat))

          const carveRes = stepCarve(r.carve, {
            steer: out.carveSteer,
            speed: r.speed,
            dt,
            onEdge: Math.abs(r.lat) > streetHalfWidth - 0.3,
            hitRock: false,
          })
          if (carveRes.boostMs > 0) {
            r.boostUntil = extendBoostUntil(r.boostUntil, now, carveRes.boostMs)
            r.driftReleases++
          }

          const paceScale = r.profile.baseSpeed / BASE_RACE_SPEED
          const band = rubberBandFactor(r.total, racers[0].total)
          const target = computeTopSpeed({
            slope: 1,
            xuCount: 0,
            boosting: now < r.boostUntil,
            drafting: now < r.draftBoostUntil,
          }) * paceScale * band
          r.speed += (target - r.speed) * Math.min(1, dt * 3.4)
          if (r.speed > maxSpeedCeil + 1e-6) exceededSpeedCap = true
          r.total += r.speed * dt
        }
        if (racers.every((r) => r.total >= lapLength)) break
      }
      return { racers, exceededSpeedCap }
    }

    const runA = runSim(73129)
    const runB = runSim(73129)
    expect(runA.exceededSpeedCap).toBe(false)
    for (let i = 0; i < runA.racers.length; i++) {
      expect(runA.racers[i].total).toBeGreaterThanOrEqual(lapLength)
      expect(runA.racers[i].maxLatStep).toBeLessThan(0.6) // smooth steering, no teleport
      expect(runA.racers[i].total).toBeCloseTo(runB.racers[i].total, 6)
      expect(runA.racers[i].lat).toBeCloseTo(runB.racers[i].lat, 6)
    }
    const simDrafter = runA.racers[1]
    const simLateBraker = runA.racers[2]
    expect(simDrafter.draftSteps + simDrafter.overtakeSteps).toBeGreaterThan(0)
    expect(simLateBraker.driftCharges).toBeGreaterThan(0)
    expect(simLateBraker.driftReleases).toBeGreaterThan(0)
  })
})
