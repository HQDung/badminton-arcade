import { Matrix, Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector'
import { describe, expect, it } from 'vitest'
import { hitWindow, isPerfect, judge, makeFeeds, missAt, perfectWindow, perfectWindowFor, summarize, timingWindowFor } from './game'
import type { Feed, Side } from './game'
import { judgeTarget, makeTargetFeeds, targetChoices, targetMedal } from './targets'
import { clutchZoneRatio, contactSpacing, fireSmashExtraFlightMs, fireSmashHoldMs, goodWindowFloor, isClutchTiming, livesMax,
  makeRallyMatch, missReason, perfectWindowFloor, predictionFloorPoint, pressureStreakStart, rallyContact, rallyShuttle,
  rallySpeedFloor, rallySpeedScale, receiveDepth, receiveSpacing, receiveX, releaseAt, returnArc, returnLaunchAt, returnProgress,
  streakTimingWindows, swingRecoveryMs } from './rally'
import { makeCourtClock } from './courtClock'
import { canDragCourtX, courtSwipeAxes, courtSwipeDirection, courtTapSlop, resolveCourtGesture } from './courtGesture'
import { canTapRetry, isPressureRimActive, nearMissFreezeMs, nearMissFreezeRemaining, opponentTelegraph,
  shouldTriggerRecordFireworks, streakSignTier } from './feel'
import { nightFullStreak, nightStartStreak, nightTargetForStreak, stepNightFactor } from './atmosphere.hot'
import { juiceSipDurationMs, juiceSipProgress, lanternGlowLevel, lobbyIntroDurationMs, lobbyIntroState, sailboatX,
  visitorStateAt } from './outdoor'
import { advanceWalkRoute, cameraCeiling, cityEnterables, clipCamera, coastalLookout, constrain, courtyardStopIds, courtyardStops,
  dockSurfaceY, gangwayEndX, gangwayStartX, insideFoyer, nearbyStop, onShipDeck, regions, roofHeight, route,
  pierRails, shipDeck, shipDeckY, shipEntry, sideAisles, singlesGate, solids, startInside, startOutside, wallZ,
  walkSurfaceY } from './walkmap'
import type { Point, Rect } from './walkmap'
import { makeGovernor } from './perf'
import { capacity, stepParticles } from './voxelParticles.hot'
import type { HotParticle } from './voxelParticles.hot'
import { computeJoystick, joystickWorldMove } from './joystick'
import { lilacGrip, readGrip, trailPaletteForGrip } from './grip'
import { aimGiantShuttle } from './giantShuttle.hot'
import { clipShipRig, walkElevation } from './walkCamera.hot'
import { cameraBlend, presentationAge, smoothStep } from './highlight'
import { strokePhases } from './stroke'

// Same LCG family as makeFeeds, so every seeded run is reproducible.
const seeded = (seed: number) => {
  let state = seed >>> 0
  return () => {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0
    return state / 4294967296
  }
}

const allFeeds = (): Feed[] => [...makeFeeds(73129), ...makeTargetFeeds(makeFeeds(73129))]

const inWalkable = (point: Point, open: boolean) =>
  regions[open ? 'open' : 'closed'].some((rect) =>
    point.x >= rect.x0 - 1e-9 && point.x <= rect.x1 + 1e-9 &&
    point.z >= rect.z0 - 1e-9 && point.z <= rect.z1 + 1e-9)

const insideSolid = (point: Point) => solids.open.some((rect) =>
  point.x > rect.x0 - 0.299 && point.x < rect.x1 + 0.299 &&
  point.z > rect.z0 - 0.299 && point.z < rect.z1 + 0.299)

const otherSide = (side: Side): Side => side === 'left' ? 'right' : 'left'

describe('implicit invariants — timing windows (src/game.ts)', () => {
  it('sorts every contact instant into exactly one of early/hit/late/miss, symmetric, +20 on the covered corner (G1–G6)', () => {
    for (const feed of allFeeds()) {
      const window = timingWindowFor(feed)
      expect(perfectWindowFor(feed)).toBeLessThanOrEqual(window)
      expect(window).toBeLessThan(missAt(feed) - feed.contact)
      for (let offset = -620; offset <= 620; offset++) {
        const at = feed.contact + offset
        const shot = judge(feed, at, 'left')
        if (offset >= 480) {
          expect(shot.timing).toBe('miss')
          expect(shot.at).toBe(missAt(feed))
        } else if (offset < -window) expect(shot.timing).toBe('early')
        else if (offset > window) expect(shot.timing).toBe('late')
        else expect(shot.timing).toBe('hit')

        const target = judge(feed, at, feed.target)
        const covered = judge(feed, at, otherSide(feed.target))
        if (target.timing === 'hit') {
          expect(target.points).toBe(covered.points + 20)
          expect(target.points).toBeGreaterThanOrEqual(60)
          expect(target.points).toBeLessThanOrEqual(120)
          expect(covered.points).toBeGreaterThanOrEqual(60)
          expect(covered.points).toBeLessThanOrEqual(100)
        } else {
          expect(target.points).toBe(0)
          expect(covered.points).toBe(0)
        }

        if (-window <= offset && offset <= window) {
          const mirrored = judge(feed, feed.contact - offset, 'left')
          expect(mirrored.timing).toBe(shot.timing)
          expect(mirrored.points).toBe(shot.points)
        }
      }
      for (let offset = -200; offset <= 200; offset++) {
        const shot = judge(feed, feed.contact + offset, 'left')
        expect(isPerfect(feed, shot)).toBe(Math.abs(offset) <= perfectWindowFor(feed))
      }
    }
  })

  it('never scores more for a wider offset, and the perfect band stays inside the hit band (G6–G7)', () => {
    for (const feed of allFeeds()) {
      const window = timingWindowFor(feed)
      let previous = judge(feed, feed.contact, feed.target).points
      for (let offset = 0; offset < 99; offset++) {
        const points = judge(feed, feed.contact + offset + 1, feed.target).points
        expect(points).toBeLessThanOrEqual(previous)
        expect(points).toBeGreaterThanOrEqual(60)
        previous = points
      }
      expect(judge(feed, feed.contact + window, feed.target).timing).toBe('hit')
      expect(judge(feed, feed.contact - window, feed.target).timing).toBe('hit')
    }
  })

  it('counts corners and perfect hits without exceeding hits, and always picks one note (G8)', () => {
    const feeds = makeFeeds(73129)
    const perfect = feeds.map((feed) => ({ timing: 'hit' as const, points: 100, at: feed.contact, side: feed.target }))
    const all = summarize(feeds, perfect)
    expect(all).toMatchObject({ hits: 10, corners: 10, perfect: 10 })
    expect(all.note).toBe('10/10 hits had perfect timing.')

    const mixed = feeds.map((feed, index) => index < 4
      ? { timing: 'hit' as const, points: 100, at: feed.contact, side: feed.target }
      : index < 6 ? { timing: 'early' as const, points: 0, at: feed.contact - 200 }
        : index < 7 ? { timing: 'late' as const, points: 0, at: feed.contact + 200 }
          : { timing: 'miss' as const, points: 0, at: feed.contact + 480 })
    const report = summarize(feeds, mixed)
    expect(report.hits).toBe(4)
    expect(report.corners).toBe(4)
    expect(report.note).toBe('Missed shots: 3. Follow the shuttle\'s shadow on the court.')
  })
})

describe('implicit invariants — rally state machine (src/rally.ts)', () => {
  it('adds exactly lastPointsDelta, one streak step and a flight inside [392, 1180] ms (R3, R6)', () => {
    const match = makeRallyMatch()
    const offsets = [0, 65, 0, 40, 65, 0, 65, 0, 40, 0, 65, 0, 40, 65, 0, 40]
    for (const offset of offsets) {
      const before = match.state
      const lane = receiveX(before.receive)
      const ret = match.swing(before.feed.contact + offset, otherSide(before.cover), lane)
      if (ret.phase !== 'return') throw new Error(`swing ${before.stroke} did not return`)
      if (ret.lastPointsDelta === undefined) throw new Error('a return did not report its points delta')
      expect(ret.points).toBe(before.points + ret.lastPointsDelta)
      expect(ret.streak).toBe(before.streak + 1)
      expect(ret.bestStreak).toBe(Math.max(before.bestStreak, ret.streak))
      expect(ret.perfectCount).toBe(before.perfectCount + (isPerfect(before.feed, ret.shot) ? 1 : 0))
      expect(ret.until).toBeGreaterThan(ret.shot.at)
      const hold = ret.fireSmash ? fireSmashHoldMs + fireSmashExtraFlightMs : 0
      expect(returnLaunchAt(ret) - ret.shot.at).toBe(ret.fireSmash ? fireSmashHoldMs : 0)
      expect(ret.until - ret.shot.at - hold).toBeGreaterThanOrEqual(Math.round(740 * rallySpeedFloor))
      expect(ret.until - ret.shot.at - hold).toBeLessThanOrEqual(1180)
      expect(returnProgress(ret, ret.until)).toBe(1)
      expect(ret.score).toEqual({ player: ret.points, opponent: 0 })
      const next = match.advance(ret.until, lane)
      if (next.phase !== 'incoming') throw new Error(`rally ended at stroke ${before.stroke}`)
      expect(next.stroke).toBe(before.stroke + 1)
      expect(next.feed.start).toBe(ret.until)
    }
  })

  it('keeps clutchSave, openCorner and fireSmash mutually exclusive exactly as proved (R4–R5)', () => {
    const match = makeRallyMatch()
    for (let stroke = 0; stroke < 18; stroke++) {
      const before = match.state
      const lane = receiveX(before.receive)
      const perfect = stroke % 3 === 0
      const side = perfect && stroke % 2 === 0 ? before.cover : otherSide(before.cover)
      const ret = match.swing(before.feed.contact + (perfect ? 0 : 65), side, lane)
      if (ret.phase !== 'return') throw new Error(`swing ${before.stroke} did not return`)
      const shotPerfect = isPerfect(before.feed, ret.shot)
      expect(shotPerfect).toBe(perfect)
      expect(ret.clutchSave && shotPerfect).toBe(false)
      expect(ret.clutchSave && ret.openCorner).toBe(false)
      if (ret.openCorner) expect(ret.shot.side).not.toBe(before.cover)
      if (ret.fireSmash) expect(shotPerfect).toBe(true)
      if (ret.clutchSave) expect(ret.depth).toBe('deep')
      const multiplier = before.streak >= 10 ? 3 : before.streak >= 5 ? 2 : 1
      const cornerBonus = ret.openCorner ? 2 : 1
      const fireBonus = ret.fireSmash ? 2 : 1
      expect(ret.lastPointsDelta).toBe(cornerBonus * fireBonus * multiplier)
      expect(['short', 'deep']).toContain(ret.depth)
      match.advance(ret.until, lane)
    }
  })

  it('never ends the endless rally on a valid return, and the same script replays the same match (R7, R9)', () => {
    const script = [0, 65, 40, 0, 65, 65, 0, 40, 65, 0, 40, 65]
    const run = () => {
      const match = makeRallyMatch()
      for (const offset of script) {
        const before = match.state
        const lane = receiveX(before.receive)
        const ret = match.swing(before.feed.contact + offset, otherSide(before.cover), lane)
        if (ret.phase !== 'return') throw new Error('the rally ended early')
        expect(match.advance(ret.until, lane).phase).toBe('incoming')
      }
      return { state: match.state, review: match.review }
    }
    const first = run()
    const second = run()
    expect(JSON.stringify(second.state)).toBe(JSON.stringify(first.state))
    expect(JSON.stringify(second.review)).toBe(JSON.stringify(first.review))
  })

  it('always terminates, keeps finished absorbing every command, and blocks a second swing for 285 ms (R1–R2, R15)', () => {
    const match = makeRallyMatch()
    const serve = match.state
    const window = timingWindowFor(serve.feed)
    const missed = match.swing(serve.feed.contact - window - 30, 'left', receiveX(serve.receive))
    expect(match.lastSwing).toMatchObject({ miss: 'early' })
    expect(missed.phase).toBe('incoming')
    let finished = missed
    for (let lives = livesMax; lives > 0; lives--) {
      const drop = match.advance(releaseAt(finished.feed) + 1)
      if (drop.phase !== 'drop') throw new Error('expected a missed feed')
      expect(drop.lives).toBe(lives - 1)
      finished = match.advance(drop.until)
      expect(finished.phase).toBe(lives === 1 ? 'finished' : 'incoming')
    }
    expect(finished.phase).toBe('finished')
    expect(match.advance(1_000_000)).toBe(finished)
    expect(match.advance(0)).toBe(finished)
    expect(match.swing(2_000_000, 'left', 0)).toBe(finished)

    const gate = makeRallyMatch()
    const first = gate.state
    const lane = receiveX(first.receive)
    const recordedAt = first.feed.contact
    expect(gate.swing(recordedAt, first.cover, lane).phase).toBe('return')
    const recorded = gate.lastSwing
    expect(gate.swing(recordedAt + swingRecoveryMs - 1, first.cover, lane)).toBe(gate.state)
    expect(gate.lastSwing).toBe(recorded)
    gate.swing(recordedAt + swingRecoveryMs, first.cover, lane)
    expect(gate.lastSwing).toMatchObject({ miss: 'early' })
    expect(gate.state.phase).toBe('return')
  })

  it('reports the streak and the farthest open-corner highlight in review (R13)', () => {
    const match = makeRallyMatch()
    let bestStroke = 0
    let sawHighlight = false
    for (let stroke = 0; stroke < 10; stroke++) {
      const before = match.state
      const lane = receiveX(before.receive)
      const ret = match.swing(before.feed.contact, otherSide(before.cover), lane)
      if (ret.phase !== 'return') throw new Error('the swing did not return')
      const next = match.advance(ret.until, lane)
      if (next.phase !== 'incoming') throw new Error('the rally ended early')
      if (ret.openCorner) bestStroke = ret.stroke
      const review = match.review
      expect(review.returns).toBe(ret.streak)
      expect(review.score).toEqual({ player: ret.points, opponent: 0 })
      expect(review.bestStreak).toBe(ret.bestStreak)
      if (review.highlight) {
        sawHighlight = true
        expect(review.highlight.winner.openCorner).toBe(true)
        expect(review.highlight.winner.stroke).toBe(bestStroke)
      }
    }
    expect(sawHighlight).toBe(true)
    expect(bestStroke).toBeGreaterThan(0)
  })

  it('stamps the exact miss reason, reports untouched when never swinging, and carries it into review (R14)', () => {
    for (const reason of ['early', 'late', 'position', 'untouched'] as const) {
      const match = makeRallyMatch()
      for (let lives = livesMax; lives > 0; lives--) {
        const { feed, receive } = match.state
        const lane = receiveX(receive)
        const window = timingWindowFor(feed)
        const release = releaseAt(feed)
        if (reason === 'early') match.swing(feed.contact - window - 20, 'left', lane)
        if (reason === 'late') {
          match.advance(release + 5, lane)
          match.swing(release + 25, 'left', lane)
        }
        if (reason === 'position') {
          match.swing(feed.contact, 'left', receiveX(receive === 0 ? 1 : 0))
        }
        const drop = match.advance(release + 50, lane)
        if (drop.phase !== 'drop') throw new Error('expected a missed feed')
        const end = match.advance(drop.until, lane)
        expect(end.phase).toBe(lives === 1 ? 'finished' : 'incoming')
        expect(end.lastBreakReason).toBe(reason)
        expect(match.review.lastBreakReason).toBe(reason)
        expect(match.review.miss?.drop.attempt?.reason).toBe(reason === 'untouched' ? undefined : reason)
        expect(missReason(match.review.miss!.drop)).toBe(reason)
      }
    }
  })

  it('narrows windows from streak 10 toward floors 100/28 and clamps speed to 0.53 from stroke 10 (R10–R12)', () => {
    expect(streakTimingWindows(0)).toEqual({ goodWindow: hitWindow, perfectWindow })
    expect(streakTimingWindows(pressureStreakStart - 1)).toEqual({ goodWindow: hitWindow, perfectWindow })
    let previous = { goodWindow: hitWindow, perfectWindow }
    for (let streak = pressureStreakStart; streak <= 60; streak++) {
      const narrow = streakTimingWindows(streak)
      expect(narrow.goodWindow).toBeLessThan(previous.goodWindow)
      expect(narrow.perfectWindow).toBeLessThan(previous.perfectWindow)
      expect(narrow.goodWindow).toBeGreaterThanOrEqual(goodWindowFloor)
      expect(narrow.perfectWindow).toBeGreaterThanOrEqual(perfectWindowFloor)
      expect(narrow.perfectWindow).toBeLessThan(narrow.goodWindow)
      previous = narrow
    }
    const late = streakTimingWindows(10_000)
    expect(late.goodWindow).toBeGreaterThan(goodWindowFloor)
    expect(late.goodWindow).toBeLessThan(goodWindowFloor + 0.1)
    expect(late.perfectWindow).toBeGreaterThan(perfectWindowFloor)
    expect(late.perfectWindow).toBeLessThan(perfectWindowFloor + 0.1)

    expect(rallySpeedScale(0)).toBe(1)
    expect(rallySpeedScale(1)).toBe(1)
    expect(rallySpeedScale(10)).toBe(rallySpeedFloor)
    for (let stroke = 1; stroke <= 30; stroke++) {
      expect(rallySpeedScale(stroke)).toBeGreaterThanOrEqual(rallySpeedFloor)
      expect(rallySpeedScale(stroke)).toBeLessThanOrEqual(1)
      expect(rallySpeedScale(stroke + 1)).toBeLessThanOrEqual(rallySpeedScale(stroke))
    }

    const feed = makeRallyMatch().state.feed
    const window = timingWindowFor(feed)
    expect(isClutchTiming(feed, feed.contact)).toBe(false)
    expect(isClutchTiming(feed, feed.contact + 200)).toBe(false)
    expect(isClutchTiming(feed, feed.contact + 220)).toBe(true)
    expect(isClutchTiming(feed, feed.contact + window)).toBe(true)
    expect(isClutchTiming(feed, feed.contact + window + 1)).toBe(false)
    expect(isClutchTiming(feed, feed.contact - 220)).toBe(true)
    expect(window * clutchZoneRatio).toBeLessThan(window)
  })

  it('keeps the prediction floor beyond the contact and on the court (R16)', () => {
    const match = makeRallyMatch()
    for (let stroke = 1; stroke <= 10; stroke++) {
      const state = match.state
      const contact = rallyContact(state.receive, receiveDepth(state))
      const floor = predictionFloorPoint(state)
      expect(floor.y).toBe(0.026)
      expect(floor.z).toBeGreaterThanOrEqual(contact.z)
      expect(floor.z).toBeLessThanOrEqual(6.42)
      expect(Math.abs(floor.x)).toBeLessThanOrEqual(2.42 + 1e-9)
      const lane = receiveX(state.receive)
      const ret = match.swing(state.feed.contact + 65, state.cover, lane)
      if (ret.phase !== 'return') throw new Error('the swing did not return')
      match.advance(ret.until, lane)
    }
    expect(receiveSpacing).toBeLessThan(2.58)
    expect(contactSpacing).toBeLessThanOrEqual(2.58)
    expect(receiveDepth(match.state)).toBeGreaterThanOrEqual(-1.58)
    expect(receiveDepth(match.state)).toBeLessThanOrEqual(1.34)
  })

  it('holds the Fire Smash shuttle at from for 120 ms, then adds 250 ms of extra flight (R19–R20)', () => {
    const match = makeRallyMatch()
    let fireSmash: ReturnType<typeof match.swing> | undefined
    for (let stroke = 0; stroke < 12 && !fireSmash; stroke++) {
      const before = match.state
      const lane = receiveX(before.receive)
      const ret = match.swing(before.feed.contact, otherSide(before.cover), lane)
      if (ret.phase !== 'return') throw new Error('the swing did not return')
      const next = match.advance(ret.until, lane)
      if (next.phase !== 'incoming') throw new Error('the rally ended early')
      if (ret.fireSmash) fireSmash = ret
    }
    if (!fireSmash || fireSmash.phase !== 'return') throw new Error('no Fire Smash within 12 returns')
    expect(fireSmash.fireSmash).toBe(true)
    expect(returnLaunchAt(fireSmash) - fireSmash.shot.at).toBe(fireSmashHoldMs)
    expect(fireSmash.until - fireSmash.shot.at)
      .toBeGreaterThanOrEqual(fireSmashHoldMs + fireSmashExtraFlightMs + Math.round(740 * rallySpeedFloor))
    expect(rallyShuttle(fireSmash, fireSmash.shot.at + fireSmashHoldMs)).toEqual(fireSmash.from)
    expect(returnProgress(fireSmash, fireSmash.shot.at + fireSmashHoldMs)).toBe(0)
    expect(returnProgress(fireSmash, fireSmash.until)).toBe(1)
    expect(returnArc(fireSmash)).toBeGreaterThan(0)

    // The giant shuttle follows the derivative of the same quadratic as rallyShuttle.
    const at = fireSmash.shot.at + fireSmashHoldMs + 260
    const progress = returnProgress(fireSmash, at)
    const orientation = Quaternion.Identity()
    aimGiantShuttle(fireSmash, at, orientation)
    expect(orientation.length()).toBeCloseTo(1, 6)
    const tangent = new Vector3(
      fireSmash.to.x - fireSmash.from.x,
      fireSmash.to.y - fireSmash.from.y + returnArc(fireSmash) * (1 - 2 * progress),
      fireSmash.to.z - fireSmash.from.z,
    ).normalize()
    const cork = Vector3.TransformCoordinates(new Vector3(0, -1, 0), orientation.toRotationMatrix(Matrix.Identity()))
    expect(cork.x).toBeCloseTo(tangent.x, 3)
    expect(cork.y).toBeCloseTo(tangent.y, 3)
    expect(cork.z).toBeCloseTo(tangent.z, 3)
  })
})

describe('implicit invariants — court clock (src/courtClock.ts)', () => {
  it('subtracts hidden time only, stays monotone as time grows and accepts only after the last resume (K1–K4)', () => {
    const clock = makeCourtClock()
    expect(clock.accepts(0)).toBe(true)
    expect(clock.at(0)).toBe(0)
    expect(clock.at(500)).toBe(500)
    clock.setHidden(true, 1000)
    expect(clock.accepts(1000)).toBe(false)
    expect(clock.at(1000)).toBe(1000)
    expect(clock.at(4000)).toBe(1000)
    expect(clock.at(9000)).toBe(1000)
    clock.setHidden(false, 9000)
    expect(clock.accepts(8999)).toBe(false)
    expect(clock.accepts(9000)).toBe(true)
    expect(clock.at(9000)).toBe(1000)
    expect(clock.at(9500)).toBe(1500)
    clock.setHidden(true, 10_000)
    clock.setHidden(true, 12_000)
    clock.setHidden(false, 14_000)
    expect(clock.at(14_000)).toBe(2000)
    expect(clock.at(15_000)).toBe(3000)
    let previous = clock.at(0)
    for (let now = 0; now <= 20_000; now += 17) {
      const elapsed = clock.at(now)
      expect(elapsed).toBeGreaterThanOrEqual(previous)
      expect(now - elapsed).toBeGreaterThanOrEqual(0)
      previous = elapsed
    }
  })

  it('counterexample: at(t) is not a pure function of t — a timestamp inside a closed hidden span over-subtracts', () => {
    const clock = makeCourtClock()
    clock.setHidden(true, 100)
    clock.setHidden(false, 500)
    expect(clock.at(600)).toBe(200)
    expect(clock.at(300)).toBe(-100)
    expect(clock.accepts(300)).toBe(false)
  })
})

describe('implicit invariants — court gestures (src/courtGesture.ts)', () => {
  it('returns exactly one outcome, taps only under 10 px and swipes only past all three thresholds (S1–S3)', () => {
    for (let dx = -60; dx <= 60; dx += 3) {
      for (let dy = -60; dy <= 60; dy += 3) {
        const outcome = resolveCourtGesture(dx, dy)
        const distance = Math.hypot(dx, dy)
        if (distance < courtTapSlop) expect(outcome.kind).toBe('tap')
        else expect(outcome.kind).not.toBe('tap')
        if (outcome.kind === 'swipe') {
          expect(outcome.x).toBe(dx < 0 ? -1 : 1)
          expect(outcome.z).toBe(0)
          expect(Math.abs(dx)).toBeGreaterThanOrEqual(18)
          expect(Math.abs(dx)).toBeGreaterThanOrEqual(Math.abs(dy) * 0.85)
          expect(distance).toBeGreaterThanOrEqual(24)
        }
        if (canDragCourtX(dx, dy)) expect(Math.abs(dx)).toBeGreaterThanOrEqual(courtTapSlop)
      }
    }
    expect(canDragCourtX(courtTapSlop, 0)).toBe(true)
    expect(canDragCourtX(courtTapSlop - 0.01, 0)).toBe(false)
    expect(canDragCourtX(20, 0, 9)).toBe(false)
  })

  it('counterexample: a diagonal swipe needs only 18 px across, while courtSwipeDirection asks for 24 px', () => {
    expect(courtSwipeAxes(18, 16)).toEqual({ x: 1, z: 0 })
    expect(resolveCourtGesture(18, 16)).toEqual({ kind: 'swipe', x: 1, z: 0 })
    expect(courtSwipeDirection(18)).toBeUndefined()
    expect(courtSwipeDirection(24)).toBe(1)
  })
})

describe('implicit invariants — feel and atmosphere (feel, atmosphere.hot)', () => {
  it('bounds near-miss freeze, retry lock and streak lights, and ties the rim to the pressure tier (F1–F5)', () => {
    expect(nearMissFreezeRemaining(1000, 1000, false)).toBe(nearMissFreezeMs)
    expect(nearMissFreezeRemaining(1000, 999, false)).toBe(0)
    expect(nearMissFreezeRemaining(1000, 1050, true)).toBe(0)
    let previous = nearMissFreezeRemaining(1000, 1000, false)
    for (let now = 1000; now <= 1400; now += 7) {
      const freeze = nearMissFreezeRemaining(1000, now, false)
      expect(freeze).toBeLessThanOrEqual(previous)
      expect(freeze).toBeGreaterThanOrEqual(0)
      expect(freeze).toBeLessThanOrEqual(nearMissFreezeMs)
      previous = freeze
    }
    expect(canTapRetry(5000, 5299)).toBe(false)
    expect(canTapRetry(5000, 5300)).toBe(true)
    expect(canTapRetry(5000, 4999)).toBe(false)
    for (let streak = 0; streak <= 40; streak++) {
      expect(streakSignTier(streak)).toBe(streak >= 10 ? 2 : streak >= 5 ? 1 : 0)
      expect(isPressureRimActive(streak)).toBe(streakSignTier(streak) === 2)
    }
    expect(shouldTriggerRecordFireworks(9, 8, false)).toBe(true)
    expect(shouldTriggerRecordFireworks(8, 8, false)).toBe(false)
    expect(shouldTriggerRecordFireworks(10, 8, true)).toBe(false)
    expect(shouldTriggerRecordFireworks(5, 0, false)).toBe(false)

    expect(opponentTelegraph('drive', -700)).toEqual({ kind: 'standard', crouch: 0, lean: 0, swingOffset: 0, windupLift: 0 })
    expect(opponentTelegraph('lift', 200).kind).toBe('standard')
    for (let since = -560; since <= 90; since += 5) {
      for (const reply of ['drive', 'lift', 'short'] as const) {
        const telegraph = opponentTelegraph(reply, since)
        const bound = reply === 'drive' ? 0.24 : reply === 'lift' ? 0.22 : 0
        for (const key of ['crouch', 'lean', 'swingOffset', 'windupLift'] as const) {
          expect(Math.abs(telegraph[key])).toBeLessThanOrEqual(bound + 1e-12)
        }
      }
    }
  })

  it('bounds the night target to [0,1], monotone in the streak, and never overshoots in one step (A1–A3)', () => {
    expect(nightTargetForStreak(nightStartStreak - 1)).toBe(0)
    expect(nightTargetForStreak(nightStartStreak)).toBeCloseTo(1 / (nightFullStreak - nightStartStreak + 1), 12)
    expect(nightTargetForStreak(nightFullStreak)).toBe(1)
    let previous = 0
    for (let streak = 0; streak <= 40; streak++) {
      const target = nightTargetForStreak(streak)
      expect(target).toBeGreaterThanOrEqual(previous)
      expect(target).toBeLessThanOrEqual(1)
      previous = target
    }
    // Counterexample: a non-finite streak is treated as afternoon, not as full night.
    expect(nightTargetForStreak(Number.POSITIVE_INFINITY)).toBe(0)

    for (const current of [0, 0.2, 0.55, 1]) {
      for (const target of [0, 0.35, 1]) {
        for (const deltaMs of [1, 16, 250, 1000, 5200]) {
          const next = stepNightFactor(current, target, deltaMs, false)
          expect(next).toBeGreaterThanOrEqual(Math.min(current, target) - 1e-12)
          expect(next).toBeLessThanOrEqual(Math.max(current, target) + 1e-12)
          expect(Math.abs(next - current)).toBeLessThanOrEqual(Math.max(deltaMs / 5200, 0.0005) + 1e-12)
          if (Math.abs(next - target) > 0.0005) {
            expect(Math.sign(next - target)).toBe(Math.sign(current - target))
          }
        }
      }
    }
    expect(stepNightFactor(0.4, 1, 5200, false)).toBe(1)
    expect(stepNightFactor(0.4, 1, 1000, true)).toBe(1)
    expect(stepNightFactor(0.4, 1, 0, false)).toBe(0.4)
  })
})

describe('implicit invariants — outdoor ambience (src/outdoor.ts)', () => {
  it('ramps lanterns monotonically inside [0,1] and keeps sailboats inside ±halfSpan with a period (O1–O2)', () => {
    expect(lanternGlowLevel(0)).toBe(0)
    expect(lanternGlowLevel(0.15)).toBe(0)
    expect(lanternGlowLevel(0.45)).toBeCloseTo(0.5, 12)
    expect(lanternGlowLevel(1)).toBe(1)
    let previous = 0
    for (let step = 0; step <= 100; step++) {
      const factor = step / 100
      const glow = lanternGlowLevel(factor)
      expect(glow).toBeGreaterThanOrEqual(previous)
      expect(glow).toBeLessThanOrEqual(1)
      if (factor >= 0.15 && factor <= 0.75) expect(glow * 0.6 + 0.15).toBeCloseTo(factor, 12)
      previous = glow
    }
    for (const now of [0, 1000, 123_456.75, 9_999_999]) {
      const x = sailboatX(-18, 0.42, now)
      expect(x).toBeGreaterThanOrEqual(-42)
      expect(x).toBeLessThan(42)
    }
    expect(sailboatX(-18, 0.42, 10_000)).toBeCloseTo(sailboatX(-18, 0.42, 210_000), 6)
  })

  it('keeps visitors on their own path, continuous at walking speed, waiting or moving but never both (O3)', () => {
    const path = { x: -5.3, z: 26.8, dx: 7, dz: -1.4, pace: 1.2, pause: 2, faceHeading: 0 }
    const length = Math.hypot(path.dx, path.dz)
    let previous = visitorStateAt(0, path, 0)
    for (let now = 5; now <= 40_000; now += 5) {
      const pose = visitorStateAt(now, path, 0)
      const moved = Math.hypot(pose.x - previous.x, pose.z - previous.z)
      expect(moved).toBeLessThanOrEqual(path.pace * 0.005 * (1 + 1e-9) + 1e-9)
      const along = ((pose.x - path.x) * path.dx + (pose.z - path.z) * path.dz) / length
      expect(along).toBeGreaterThanOrEqual(-1e-9)
      expect(along).toBeLessThanOrEqual(length + 1e-9)
      expect(pose.bounceY).toBeGreaterThanOrEqual(0)
      expect(pose.moving && pose.waiting).toBe(false)
      previous = pose
    }
    const still = visitorStateAt(12_000, path, 0, false)
    expect(still.moving).toBe(false)
    expect(still.waiting).toBe(false)
    expect(still.x).toBeCloseTo(path.x + 0.45 * path.dx, 12)
  })

  it('overshoots the juice cup by up to 8% and keeps the lobby intro eased ≥ progress (O4–O5)', () => {
    const mid = juiceSipProgress(1000, 1000 + juiceSipDurationMs * 0.3)
    expect(mid.active).toBe(true)
    expect(mid.cupLift).toBeGreaterThan(1)
    expect(mid.cupLift).toBeLessThanOrEqual(1.08)
    for (let step = 0; step <= 100; step++) {
      const sip = juiceSipProgress(1000, 1000 + juiceSipDurationMs * step / 100)
      expect(sip.cupLift).toBeGreaterThanOrEqual(0)
      expect(sip.cupLift).toBeLessThanOrEqual(1.08)
      expect(sip.progress).toBeGreaterThanOrEqual(0)
      expect(sip.progress).toBeLessThanOrEqual(1)
    }
    expect(juiceSipProgress(undefined, 500)).toEqual({ active: false, progress: 0, cupLift: 0 })
    expect(juiceSipProgress(1000, 900)).toEqual({ active: false, progress: 0, cupLift: 0 })
    expect(juiceSipProgress(1000, 1000 + juiceSipDurationMs)).toEqual({ active: false, progress: 1, cupLift: 0 })

    expect(lobbyIntroState(2000, 2000, false, false)).toEqual({ active: true, progress: 0, eased: 0 })
    for (let step = 0; step <= 100; step++) {
      const intro = lobbyIntroState(2000, 2000 + lobbyIntroDurationMs * step / 100, false, false)
      expect(intro.eased).toBeGreaterThanOrEqual(intro.progress - 1e-12)
      expect(intro.eased).toBeGreaterThanOrEqual(0)
      expect(intro.eased).toBeLessThanOrEqual(1)
      if (!intro.active) {
        expect(intro.eased).toBe(1)
        expect(intro.progress).toBe(1)
      }
    }
  })
})

describe('implicit invariants — lobby, walkway and court geometry (src/walkmap.ts)', () => {
  it('always projects into a walkable rectangle and leaves the canonical spots fixed (W1–W3)', () => {
    const random = seeded(73129)
    for (let sample = 0; sample < 2000; sample++) {
      const start = { x: -26 + random() * 52, z: -16 + random() * 62 }
      expect(inWalkable(constrain({ ...start }, true), true)).toBe(true)
    }
    for (const [spot, open] of [[startInside, false], [startOutside, true], [singlesGate, true], [coastalLookout, true], [shipEntry, true]] as const) {
      expect(constrain({ ...spot }, open)).toEqual(spot)
    }
    expect(route(startOutside, singlesGate, false)).toEqual([singlesGate])
  })

  it('stands every prop on walkable floor and lets visitors only approach counters from the front (W4–W5)', () => {
    // Building wall frames and pier rails stand between a room or deck and the
    // drop, so their centre sits on the edge rather than on floor; call them out
    // by name instead of loosening the check for every solid.
    const edgeRails = new Set<Rect>([...cityEnterables.flatMap(({ walls }) => walls), ...pierRails])
    for (const rect of solids.open) {
      if (edgeRails.has(rect)) continue
      const centre = { x: (rect.x0 + rect.x1) / 2, z: (rect.z0 + rect.z1) / 2 }
      // A solid stands on floor: its centre must be walkable, not merely touch
      // a floor rect from the wall side, so a misplaced prop fails loudly.
      expect(inWalkable(centre, true), `solid ${rect.x0},${rect.z0}..${rect.x1},${rect.z1}`).toBe(true)
    }
    for (const id of courtyardStopIds) {
      const stop = courtyardStops[id]
      expect(stop.z).toBeGreaterThan(stop.bounds.z1)
      expect(nearbyStop({ x: stop.x, z: stop.z })).toBe(id)
      expect(constrain({ x: stop.x, z: stop.z }, true)).toEqual({ x: stop.x, z: stop.z })
    }
    expect(nearbyStop({ x: startOutside.x, z: startOutside.z })).toBeUndefined()
    const trip = { waypoints: route(startOutside, courtyardStops.strings, true), blockedFor: 0 }
    const at = { ...startOutside }
    for (let frame = 0; frame < 40 && trip.waypoints.length; frame++) {
      advanceWalkRoute(at, trip, 0.5, true)
      expect(insideSolid(at)).toBe(false)
    }
    expect(nearbyStop(at)).toBe('strings')
  })

  it('opens the facade only at the doorway line, and seals the door pane for the camera (W6–W7)', () => {
    const passage = regions.open.find((rect) => rect.z0 < wallZ && rect.z1 > wallZ && Math.abs((rect.x0 + rect.x1) / 2) < 2)
    if (!passage) throw new Error('missing the doorway passage')
    for (let step = -49; step <= 49; step++) {
      const x = step / 10
      expect(inWalkable({ x, z: wallZ }, true)).toBe(x >= passage.x0 && x <= passage.x1)
    }
    expect(insideFoyer(startInside.x, startInside.z)).toBe(true)
    expect(insideFoyer(0, wallZ)).toBe(false)
    expect(clipCamera({ x: 0, z: 12 }, { x: 0, z: 9 }, true, true)).toBeCloseTo(0.766, 2)
    expect(clipCamera({ x: 0, z: 12 }, { x: 0, z: 9 }, true)).toBe(1)
  })

  it('caps the camera under the canopy, clips inside [0,1] and never lengthens as the segment grows (W8)', () => {
    expect(cameraCeiling(0, 22, true)).toBe(roofHeight - 0.4)
    expect(cameraCeiling(10, 23, true)).toBe(2.55)
    expect(cameraCeiling(0, 30, true)).toBe(Infinity)
    expect(cameraCeiling(0, 22, false)).toBe(Infinity)
    const random = seeded(4409)
    for (let sample = 0; sample < 500; sample++) {
      const from = { x: -20 + random() * 40, z: -10 + random() * 50 }
      const delta = { x: (random() - 0.5) * 14, z: (random() - 0.5) * 14 }
      const clip = clipCamera(from, delta, true)
      expect(clip).toBeGreaterThanOrEqual(0)
      expect(clip).toBeLessThanOrEqual(1)
      expect(clipCamera(from, { x: delta.x * 4, z: delta.z * 4 }, true)).toBeLessThanOrEqual(clip + 1e-12)
    }
  })

  it('raises the gangway from dock to deck and keeps the ship entry walkable (W10–W11)', () => {
    const z = shipEntry.z - 3.4
    const mid = (gangwayStartX + gangwayEndX) / 2
    expect(walkSurfaceY(gangwayStartX - 0.01, z)).toBe(dockSurfaceY)
    expect(walkSurfaceY(mid, z)).toBeCloseTo((dockSurfaceY + shipDeckY) / 2)
    expect(walkSurfaceY(gangwayEndX, z)).toBeCloseTo(shipDeckY)
    let previous = dockSurfaceY
    for (let x = gangwayStartX; x <= gangwayEndX; x += 0.05) {
      const surface = walkSurfaceY(x, z)
      expect(surface).toBeGreaterThanOrEqual(previous - 1e-12)
      expect(surface).toBeLessThanOrEqual(shipDeckY + 1e-12)
      previous = surface
    }
    expect(onShipDeck(shipEntry)).toBe(true)
    expect(constrain({ ...shipEntry }, true)).toEqual(shipEntry)
    expect(constrain({ x: shipDeck.x1 + 2, z: shipEntry.z }, true)).toEqual({ x: shipDeck.x1, z: shipEntry.z })
  })

  it('counterexample: a teleported point between the waiting bench and the replay counter settles inside the bench (C6)', () => {
    const point = constrain({ x: 10.08, z: 22.5 }, true)
    expect(point.x).toBeCloseTo(10.08, 6)
    expect(point.z).toBeCloseTo(22.65, 2)
    expect(insideSolid(point)).toBe(true)
  })
})

describe('implicit invariants — walk camera and giant shuttle (hot modules)', () => {
  it('covers the full ±π/2 elevation range, stays at base for a level look and rises with look (V1)', () => {
    const vertical = Math.PI / 2
    expect(walkElevation(0.6, 0)).toBe(0.6)
    expect(walkElevation(0.6, 1)).toBeCloseTo(vertical, 12)
    expect(walkElevation(0.6, -1)).toBeCloseTo(-vertical, 12)
    let previous = walkElevation(0.6, -1)
    for (let step = -100; step <= 100; step++) {
      const elevation = walkElevation(0.6, step / 100)
      expect(elevation).toBeGreaterThanOrEqual(previous)
      expect(elevation).toBeGreaterThanOrEqual(-vertical - 1e-12)
      expect(elevation).toBeLessThanOrEqual(vertical + 1e-12)
      previous = elevation
    }
  })

  it('clips the ship rig inside [0,1], leaves free segments alone and never lengthens as the segment grows (V2)', () => {
    expect(clipShipRig(0, 2, 12, 0, 0, 0)).toBe(1)
    const random = seeded(313)
    for (let sample = 0; sample < 500; sample++) {
      const x = -24 + random() * 48
      const y = random() * 12
      const z = -10 + random() * 48
      const dx = (random() - 0.5) * 16
      const dy = (random() - 0.5) * 10
      const dz = (random() - 0.5) * 16
      const clip = clipShipRig(x, y, z, dx, dy, dz)
      expect(clip).toBeGreaterThanOrEqual(0)
      expect(clip).toBeLessThanOrEqual(1)
      expect(clipShipRig(x, y, z, dx * 4, dy * 4, dz * 4)).toBeLessThanOrEqual(clip + 1e-12)
    }
  })
})

describe('implicit invariants — frame budget (perf, voxelParticles.hot)', () => {
  it('steps one level down after 60 slow frames, never back up and stops at maxLevel (P1)', () => {
    const levels: number[] = []
    const governor = makeGovernor((level) => levels.push(level))
    for (let frame = 0; frame < 118; frame++) governor.frame(40)
    expect(governor.level).toBe(0)
    governor.frame(40)
    expect(governor.level).toBe(1)
    expect(levels).toEqual([1])
    for (let frame = 0; frame < 119; frame++) governor.frame(40)
    expect(levels).toEqual([1, 2])
    for (let frame = 0; frame < 500; frame++) governor.frame(40)
    expect(governor.level).toBe(3)
    expect(levels).toEqual([1, 2, 3])

    // The slow streak is judged on the smoothed frame time: one 5 ms frame only moves the EMA from 40 to ~38.9 ms,
    // still above slowMs, so it counts as slow and the streak continues. The 60th slow frame is the last one below.
    const patient = makeGovernor(() => {})
    for (let frame = 0; frame < 60; frame++) patient.frame(40)
    patient.frame(5)
    for (let frame = 0; frame < 57; frame++) patient.frame(40)
    expect(patient.level).toBe(0)
    patient.frame(40)
    expect(patient.level).toBe(1)

    const skipped = makeGovernor(() => {})
    for (let frame = 0; frame < 400; frame++) skipped.frame(600)
    skipped.frame(0)
    skipped.frame(-5)
    expect(skipped.level).toBe(0)
    for (let frame = 0; frame < 119; frame++) skipped.frame(40)
    expect(skipped.level).toBe(1)
  })

  it('keeps voxel particles above the floor, parks dead ones at alpha 0 and counts exactly the alive ones (P3)', () => {
    const pool: HotParticle[] = Array.from({ length: capacity }, (_, index) => ({
      active: index < 6, age: index < 3 ? 0.2 : 0, life: 0.5,
      x: 0, y: 0.4, z: 0, vx: 1, vy: -4, vz: 2, gravity: 9.8, size: 0.1, r: 1, g: 0.5, b: 0.25,
    }))
    const matrices = new Float32Array(capacity * 16)
    const colors = new Float32Array(capacity * 4)
    expect(stepParticles(pool, matrices, colors, 100)).toBe(6)
    expect(pool.every((particle) => particle.y >= 0.03)).toBe(true)
    for (let index = 6; index < capacity; index++) {
      expect(colors[index * 4 + 3]).toBe(0)
      expect(matrices[index * 16 + 13]).toBe(-10)
    }
    expect(colors[0 * 4 + 3]).toBe(1)
    for (let step = 0; step < 40; step++) stepParticles(pool, matrices, colors, 100)
    expect(stepParticles(pool, matrices, colors, 100)).toBe(0)
    expect([...colors].every((value, index) => index % 4 !== 3 || value === 0)).toBe(true)
  })
})

describe('implicit invariants — controls, rewards and display (joystick, grip, targets, stroke)', () => {
  it('keeps the joystick knob inside 48 px, the vector direction and length, and world speed at the stick magnitude (J1–J2)', () => {
    const random = seeded(97)
    for (let sample = 0; sample < 500; sample++) {
      const originX = 120
      const originY = 640
      const dx = (random() - 0.5) * 300
      const dy = (random() - 0.5) * 300
      const sample2 = computeJoystick(originX, originY, originX + dx, originY + dy)
      expect(Math.hypot(sample2.knobX, sample2.knobY)).toBeLessThanOrEqual(48 + 1e-9)
      expect(sample2.vector.magnitude).toBeGreaterThanOrEqual(0)
      expect(sample2.vector.magnitude).toBeLessThanOrEqual(1)
      expect(sample2.vector.active).toBe(sample2.vector.magnitude > 0)
      const length = Math.hypot(sample2.vector.x, sample2.vector.y)
      if (length > 1e-9) expect(length).toBeCloseTo(sample2.vector.magnitude, 9)
      expect(Math.abs(sample2.knobX * dy - sample2.knobY * dx)).toBeLessThan(1e-6)
    }
    for (const heading of [-2.4, -0.7, 0, 0.9, 3.1]) {
      const forward = joystickWorldMove(0, 1, heading)
      expect(forward.speed).toBeCloseTo(1, 9)
      expect(Math.hypot(forward.dx, forward.dz)).toBeCloseTo(1, 9)
      expect(forward.heading).toBeCloseTo(heading, 6)
      const right = joystickWorldMove(1, 0, heading)
      expect(Math.hypot(right.dx, right.dz)).toBeCloseTo(1, 9)
    }
    expect(joystickWorldMove(0, 0, 0.4)).toEqual({ dx: 0, dz: 0, speed: 0, heading: 0.4 })
    expect(joystickWorldMove(3, 4, 0)).toMatchObject({ dx: 0.6, dz: -0.8, speed: 1 })
  })

  it('keeps the grip on two settings, reads legacy data one way and bounds the trail palette (Q1–Q2)', () => {
    expect(readGrip(null, null)).toBe('original')
    expect(readGrip('lilac', null)).toBe('lilac')
    expect(readGrip('original', JSON.stringify({ status: 'equipped' }))).toBe('original')
    expect(readGrip('purple', null)).toBe('original')
    expect(readGrip(null, JSON.stringify({ status: 'equipped' }))).toBe('lilac')
    expect(readGrip(null, JSON.stringify({ status: 'ready' }))).toBe('original')
    expect(readGrip(null, JSON.stringify({ status: 'active' }))).toBe('original')
    expect(readGrip(null, 'not json')).toBe('original')
    expect(readGrip(null, 'null')).toBe('original')
    expect(readGrip(null, JSON.stringify({ status: 'equipped', corners: ['left'] }))).toBe('lilac')
    expect(readGrip('lilac', JSON.stringify({ status: 'ready' }))).toBe('lilac')

    expect(trailPaletteForGrip(undefined)).toBeUndefined()
    expect(trailPaletteForGrip('xyz')).toBeUndefined()
    expect(trailPaletteForGrip('#12')).toBeUndefined()
    const lilac = trailPaletteForGrip(lilacGrip)!
    expect(lilac.rim.every((value) => value >= 0 && value <= 1)).toBe(true)
    expect(lilac.core.every((value) => value >= 0 && value <= 1)).toBe(true)
    const random = seeded(613)
    for (let sample = 0; sample < 200; sample++) {
      const palette = trailPaletteForGrip(`#${Math.floor(random() * 0xffffff).toString(16).padStart(6, '0')}`)
      expect(palette).toBeDefined()
      expect(palette!.rim.every((value) => value >= 0 && value <= 1)).toBe(true)
      expect(palette!.core.every((value) => value >= 0 && value <= 1)).toBe(true)
    }
  })

  it('awards targets only for the offered choice and steps medals at 4 / 7 / 9 (T1–T2)', () => {
    const feeds = makeTargetFeeds(makeFeeds(73129))
    for (const index of [0, 1, 2, 3, 4, 7, 9]) {
      const feed = feeds[index]
      for (const side of ['left', 'right'] as const) {
        const shot = judge(feed, feed.contact, side)
        const outcome = judgeTarget(feed, shot, index)
        const choices = targetChoices(feed, index)
        const chosen = choices.some((choice) => choice.side === side)
        if (outcome === 'broken' || outcome === 'bonus') {
          expect(shot.timing).toBe('hit')
          expect(chosen).toBe(true)
        }
        if (outcome === 'wrong') expect(chosen).toBe(false)
        if (outcome === 'graze') expect(choices.some((choice) => choice.side === side && choice.kind !== 'regular')).toBe(true)
      }
    }
    expect(targetMedal(0)).toEqual({ medal: undefined, next: 'Bronze', needed: 4 })
    expect(targetMedal(3)).toEqual({ medal: undefined, next: 'Bronze', needed: 1 })
    expect(targetMedal(4)).toEqual({ medal: 'Bronze', next: 'Silver', needed: 3 })
    expect(targetMedal(6)).toEqual({ medal: 'Bronze', next: 'Silver', needed: 1 })
    expect(targetMedal(7)).toEqual({ medal: 'Silver', next: 'Gold', needed: 2 })
    expect(targetMedal(9)).toEqual({ medal: 'Gold', next: undefined, needed: 0 })
  })

  it('mirrors smoothStep, bounds cameraBlend, caps presentationAge and keeps stroke phases in [0,1] (D1–D2)', () => {
    for (let step = 0; step <= 100; step++) {
      const value = step / 100
      const eased = smoothStep(value)
      expect(eased).toBeGreaterThanOrEqual(0)
      expect(eased).toBeLessThanOrEqual(1)
      expect(eased + smoothStep(1 - value)).toBeCloseTo(1, 12)
    }
    expect(smoothStep(-1)).toBe(0)
    expect(smoothStep(2)).toBe(1)
    for (let elapsed = 0; elapsed <= 900; elapsed += 15) {
      const blend = cameraBlend(elapsed)
      expect(blend).toBeGreaterThanOrEqual(0)
      expect(blend).toBeLessThanOrEqual(1)
      const age = presentationAge(elapsed, false)
      expect(age).toBeGreaterThanOrEqual(0)
      expect(age).toBeLessThanOrEqual(260 + 1e-9)
      expect(presentationAge(elapsed, true)).toBe(elapsed)
    }
    for (const beforeContact of [-260, 0, 140]) {
      for (const sinceShot of [0, 40, 200, 800]) {
        const phases = strokePhases(beforeContact, 170, sinceShot, 'hit', 'jump')
        for (const key of ['load', 'recover', 'swing', 'jump', 'jumpAtStrike'] as const) {
          expect(phases[key]).toBeGreaterThanOrEqual(0)
          expect(phases[key]).toBeLessThanOrEqual(1)
        }
        expect(phases.jump).toBeLessThanOrEqual(phases.jumpAtStrike + 1e-12)
        const missed = strokePhases(beforeContact, 170, sinceShot, 'miss')
        expect(missed.swing).toBe(0)
        expect(missed.load).toBe(0)
        expect(missed.jump).toBe(0)
      }
    }
  })
})
