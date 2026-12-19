import { Matrix, Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { hitWindow, isPerfect, judge, makeFeeds, missAt, perfectWindow, perfectWindowFor, summarize, timingWindowFor } from './game'
import type { Feed, Side } from './game'
import { judgeTarget, makeTargetFeeds, targetChoices, targetMedal } from './targets'
import { clutchZoneRatio, contactSpacing, fireSmashExtraFlightMs, fireSmashHoldMs, isClutchTiming, livesMax,
  baseline, lineCallAt, makeRallyMatch, missReason, predictionFloorPoint, quickPlayGoal, rallyContact, rallyShuttle,
  rallySpeedFloor, rallySpeedScale, receiveDepth, receiveSpacing, receiveX, releaseAt, returnArc, returnLaunchAt, returnProgress,
  singlesSideline, swingRecoveryMs } from './rally'
import { goodWindowFloor, perfectWindowFloor, pressureStreakStart, shooterPerfectWindowMs, streakTimingWindows } from './timingWindows'
import { makeCourtClock } from './courtClock'
import { canDragCourtX, courtSwipeAxes, courtSwipeDirection, courtTapSlop, resolveCourtGesture } from './courtGesture'
import { canTapRetry, isPressureRimActive, nearMissFreezeMs, nearMissFreezeRemaining, opponentTelegraph,
  shouldTriggerRecordFireworks, streakSignTier } from './feel'
import { nightFullStreak, nightStartStreak, nightTargetForStreak, stepNightFactor, stepCourtBreeze, courtCloudOffset, gullPose } from './atmosphere.hot'
import type { GullPose } from './atmosphere.hot'
import { butterflyOffset, formatGateRecord, juiceSipDurationMs, juiceSipProgress, lanternGlowLevel, lobbyIntroDurationMs, lobbyIntroState, sailboatX,
  visitorStateAt } from './outdoor'
import { advanceWalkRoute, cameraCeiling, cityEnterables, clipCamera, coastalLookout, constrain, courtyardStopIds, courtyardStops,
  dockSurfaceY, gangwayEndX, gangwayStartX, insideFoyer, nearbyStop, onShipDeck, regions, roofHeight, route,
  pierRails, shipDeck, shipDeckY, shipEntry, shipMooring, sideAisles, singlesGate, solids, startInside, startOutside, wallZ,
  walkSurfaceY } from './walkmap'
import type { Point, Rect } from './walkmap'
import { makeGovernor } from './perf'
import { capacity, stepParticles } from './voxelParticles.hot'
import type { HotParticle } from './voxelParticles.hot'
import { computeJoystick, joystickWorldMove } from './joystick'
import { lilacGrip, readGrip, trailPaletteForGrip } from './grip'
import { aimGiantShuttle } from './giantShuttle.hot'
import { cityGateCameraHeight, clipShipRig, festivalGateCameraHeight, plazaGateCameraHeight, walkElevation } from './walkCamera.hot'
import { tripTurnRate } from './lobbyCamera.hot'
import { cameraBlend, presentationAge, smoothStep } from './highlight'
import { strokePhases } from './stroke'
import { approachDistance, bounceHeight, flightDistance, netWave, readyDip, recoil } from './courtMotion.hot'
import { buoyLift, leafProgress } from './seaBreeze.hot'
import { canLockLobby, lookDelta, lookTakesClick, resolveInputMode, shouldRequestLook } from './inputMode'
import {
  ARENA, BEACH_RAMP, BEACH_RAMP_EMERGE_X, SEA_Y, arenaDistanceAt, arenaSurfaceAt, beachRampY, boostHeld,
  chaseCamY, countdownSeconds, driftLat, formatBestTime, grandPrixPath, nextEdgeStuck, offStreet, parseBestTime,
  pitchAt, pointAt, raceCamHeight, racePrize, racePrizeFor, raceRecorded, raceReward, raceStickControls, rollAt,
  rockBlocks, rockObstacles, seaSurfaceAlpha, sectorAt, sectorCheckpoints, serializeBestTime, slopeFactor, streetHalfWidth,
  trackLength, turnDelta,
} from './grandPrix'
import type { TrackPoint } from './grandPrix'
import {
  advanceQuest, beatFinished, beatTap, buyItem, canAfford, createWallet, currentQuestStep, earn, fishRingProgress,
  fishZone, harvestAllowed, harvestCooldownMs, localDay, newQuest, npcLine, questProgress, questSteps,
  randomWish, resetQuestIfNewDay, smashTap, spend, stageBeats, stageMaxReward, walletDelta,
} from './cityGame'
import type { NpcId } from './cityGame'
import { copyFor, locales } from './i18n'
import { boardFor, choose, count as fiveCount, size as fiveSize, validHistory, winning } from './five'
import { floorWidth, land, newTower, position as skylinePosition, roundMs, verdict, wind } from './skyline'
import {
  ROOM_CODE_ALPHABET, ROOM_CODE_LENGTH, isValidRoomCode4, normalizeRoomCode4, parseClientMessage, parseServerMessage,
} from './multiplayer/protocol'
import { PVP_CONTACT_Y, PVP_FAR_Z, PVP_NEAR_Z, pvpCountdownLabel, pvpShuttlePoint, pvpTimingCue, viewCornerX, viewSide } from './multiplayer/pvpScene'
import {
  CLUB_MAX_PLAYERS, clubErrors, isValidClubCode, isValidPlayerName, normalizeClubCode, normalizePlayerName,
  parseClubClientMessage, parseClubServerMessage,
} from './multiplayer/clubProtocol'
import type { NextShot } from './multiplayer/protocol'
import { PvpRoomEngine } from '../server/roomCore.ts'
import type { PvpSocket } from '../server/roomCore.ts'
import {
  castFishing, catchTypes, fishingLandingPercent, fishingMultiplier, fishingRadius, fishingStars, frenzySeconds,
  hookEntry, hookRadius, isGiant, orderProgress, orderTarget, puffedAt, stepFishing,
} from './fishing.hot'
import { makeFishingRun, pondRun, readFestival } from './fishing'
import { pondCount, pondStars, precisionStars, pullCount, starTime } from './pond.hot'
import { fishLanded, finishTrip, objectives, readJournal, spots as journalSpots } from './fishingJournal'
import { gear, rodCells, rodIndex, rodProgress, rodRequirements, rods } from './fishingRods'
import {
  areaOf, areas, canPlay, nextAdventure, rewardStages, route as adventureRoute, stageNumber, visibleStars,
} from './adventure'
import { createFishingStore } from './fishingSave'
import { trackGroundHeight, trackTerrain } from './walkmap'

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
        expect(isPerfect(feed, shot)).toBe(shot.timing === 'hit' && Math.abs(offset) <= perfectWindowFor(feed))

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

  it('holds the camera under the nursing-home door header, the plaza-arch rule (W9)', () => {
    const nursing = cityEnterables.find((entry) => entry.id === 'nursing')!
    const inside = nursing.interior.x1 - 3.8
    const doorZ = nursing.door.at
    // Stepping in: the camera is still outside (east), the sightline crosses the
    // door plane inside the opening, so the camera drops under the lintel.
    expect(cityGateCameraHeight(inside, doorZ, 6.3, 0, 4.67)).toBeCloseTo(2.15, 9)
    // Crossing the facade away from the door belongs to the wall blockers.
    expect(cityGateCameraHeight(inside, doorZ - 5, 6.3, 0, 4.67)).toBe(4.67)
    // Far from every city door the rule changes nothing.
    expect(cityGateCameraHeight(-30, 29, 6.3, 0, 4.67)).toBe(4.67)
    // A camera already under the header keeps its height.
    expect(cityGateCameraHeight(inside, doorZ, 6.3, 0, 1.8)).toBe(1.8)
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

describe('implicit invariants — Grand Prix track and race rules (src/grandPrix.ts)', () => {
  it('keeps the loop closed and periodic, pitch bounded and chase camera above the deck (GP1–GP4)', () => {
    const length = trackLength(grandPrixPath)
    expect(Number.isFinite(length)).toBe(true)
    expect(length).toBeGreaterThan(0)
    const a = pointAt(12.3, grandPrixPath)
    const b = pointAt(12.3 + length, grandPrixPath)
    const c = pointAt(12.3 - length, grandPrixPath)
    expect(b).toMatchObject({ x: expect.closeTo(a.x, 6), y: expect.closeTo(a.y, 6), z: expect.closeTo(a.z, 6) })
    expect(c.z).toBeCloseTo(a.z, 6)
    for (let s = -length; s <= 2 * length; s += 79.37) {
      const p = pointAt(s, grandPrixPath)
      expect(Number.isFinite(p.x) && Number.isFinite(p.y) && Number.isFinite(p.z) && Number.isFinite(p.yaw)).toBe(true)
      expect(p.yaw).toBeGreaterThanOrEqual(-Math.PI - 1e-12)
      expect(p.yaw).toBeLessThanOrEqual(Math.PI + 1e-12)
      const pitch = pitchAt(s, grandPrixPath)
      expect(pitch).toBeGreaterThanOrEqual(-Math.PI / 2)
      expect(pitch).toBeLessThanOrEqual(Math.PI / 2)
      const chairY = p.y
      const camY = chaseCamY(s, 7, chairY, grandPrixPath)
      expect(camY).toBeGreaterThanOrEqual(chairY + raceCamHeight - 1e-9)
      for (const dist of [0, 3.5, 12]) {
        expect(chaseCamY(s, dist, chairY, grandPrixPath, 3.2, 1.6)).toBeGreaterThanOrEqual(chairY + 3.2 - 1e-9)
      }
    }
    const custom: TrackPoint[] = [{ x: 0, y: 0, z: 0 }, { x: 10, y: 2, z: 0 }, { x: 10, y: 2, z: 10 }]
    expect(pointAt(0, custom).x).toBe(0)
    expect(pointAt(trackLength(custom), custom)).toMatchObject({
      x: expect.closeTo(pointAt(0, custom).x, 6), z: expect.closeTo(pointAt(0, custom).z, 6),
    })
  })

  it('bounds slope, turn, drift, edge lock, rocks, beach ramp and arena terrain (GP5–GP10)', () => {
    let previousSlope = Infinity
    for (let deltaY = -100; deltaY <= 100; deltaY += 2.5) {
      const slope = slopeFactor(deltaY)
      expect(slope).toBeGreaterThanOrEqual(0.6)
      expect(slope).toBeLessThanOrEqual(1.5)
      expect(slope).toBeLessThanOrEqual(previousSlope + 1e-12)
      previousSlope = slope
    }
    const random = seeded(73129)
    for (let sample = 0; sample < 500; sample++) {
      const fromYaw = (random() - 0.5) * 20
      const toYaw = (random() - 0.5) * 20
      const delta = turnDelta(fromYaw, toYaw)
      expect(delta).toBeGreaterThanOrEqual(-Math.PI - 1e-12)
      expect(delta).toBeLessThanOrEqual(Math.PI + 1e-12)
      expect(turnDelta(fromYaw, fromYaw)).toBeCloseTo(0, 12)
      expect(turnDelta(toYaw, fromYaw)).toBeCloseTo(-delta, 9)
    }
    // A stationary chair cannot slide; steering inward on the edge always pulls it back.
    expect(driftLat(1.2, 0.4, 0, 1 / 60, 0)).toBe(1.2)
    expect(driftLat(1.0, 0.4, 1, 1 / 60, 0)).toBe(1.0)
    expect(Math.abs(driftLat(streetHalfWidth - 0.1, 0, -1, 0.1, 0))).toBeLessThan(streetHalfWidth - 0.1)
    expect(nextEdgeStuck(streetHalfWidth, 0, false)).toBe(true)
    expect(nextEdgeStuck(streetHalfWidth, -1, false)).toBe(true)
    expect(nextEdgeStuck(streetHalfWidth, -1, true)).toBe(true)
    expect(nextEdgeStuck(streetHalfWidth - 1e-5, 0, false)).toBe(false)
    expect(nextEdgeStuck(streetHalfWidth - 0.3, 1, true)).toBe(true)
    expect(nextEdgeStuck(streetHalfWidth - 0.3, 0, true)).toBe(true)
    expect(nextEdgeStuck(streetHalfWidth - 0.3, -1, true)).toBe(true)
    expect(nextEdgeStuck(0.9, -1, true)).toBe(false)
    expect(nextEdgeStuck(0.89, 0, true)).toBe(true)
    expect(nextEdgeStuck(0.89, 1, true)).toBe(true)
    expect(nextEdgeStuck(0.89, -1, true)).toBe(false)
    expect(offStreet(streetHalfWidth)).toBe(false)
    expect(offStreet(streetHalfWidth + 0.0001)).toBe(true)

    const rocks = rockObstacles(grandPrixPath)
    const length = trackLength(grandPrixPath)
    for (let i = 0; i < rocks.length; i++) {
      expect(rocks[i].s).toBeGreaterThan(0)
      expect(rocks[i].s).toBeLessThan(length)
      expect(Math.abs(rocks[i].lat)).toBeLessThan(streetHalfWidth)
      if (i > 0) expect(rocks[i].s).toBeGreaterThan(rocks[i - 1].s)
      expect(pointAt(rocks[i].s).y < SEA_Y && pointAt(rocks[i].s - 20).y >= SEA_Y).toBe(false)
    }
    const lap = 100
    const fixture = [{ s: 20, lat: 0 }]
    for (const wrapped of [-180, -80, 19, 20, 119, 120, 121, 250]) {
      expect(rockBlocks(wrapped, 0, fixture, lap)).toBe(rockBlocks(wrapped + lap, 0, fixture, lap))
    }
    expect(rockBlocks(20.99, 0, fixture, lap)).toBe(true)
    expect(rockBlocks(21.01, 0, fixture, lap)).toBe(false)
    expect(rockBlocks(20, 0.89, fixture, lap)).toBe(true)
    expect(rockBlocks(20, 0.91, fixture, lap)).toBe(false)
    expect(rockBlocks(20, 0, [], lap)).toBe(false)

    expect(arenaDistanceAt(ARENA.x, ARENA.z)).toBe(0)
    expect(arenaSurfaceAt(ARENA.x, ARENA.z)).toBe(ARENA.floorTop)
    for (let i = 0; i <= 100; i++) {
      const x = ARENA.x - 30 + i * 0.6
      const z = ARENA.z - 2
      const surface = arenaSurfaceAt(x, z)
      const distance = arenaDistanceAt(x, z)
      expect(distance).toBeGreaterThanOrEqual(0)
      if (distance > 1e-7) expect(surface).toBe(Number.NEGATIVE_INFINITY)
      if (distance === 0) expect(Number.isFinite(surface)).toBe(true)
    }
    let lastRamp = beachRampY(BEACH_RAMP.x1)
    expect(lastRamp).toBeLessThan(0)
    for (let x = BEACH_RAMP.x1; x >= BEACH_RAMP.x0; x -= 0.25) {
      const height = beachRampY(x)
      expect(height).toBeGreaterThanOrEqual(beachRampY(BEACH_RAMP.x1) - 1e-9)
      expect(height).toBeLessThanOrEqual(0 + 1e-9)
      expect(height).toBeGreaterThanOrEqual(lastRamp - 1e-9)
      lastRamp = height
    }
    expect(beachRampY(BEACH_RAMP.x0 - 5)).toBe(0)
    expect(beachRampY(BEACH_RAMP.x1 + 5)).toBe(beachRampY(BEACH_RAMP.x1))
    expect(beachRampY(BEACH_RAMP_EMERGE_X)).toBeCloseTo(SEA_Y, 9)
    expect(BEACH_RAMP_EMERGE_X).toBeGreaterThan(BEACH_RAMP.x0)
    expect(BEACH_RAMP_EMERGE_X).toBeLessThan(BEACH_RAMP.x1)
  })

  it('rolls only on the stunt drop, bounds bank and barrel angles, and pays and records only real finishes (GP11–GP14)', () => {
    const random = seeded(4410)
    const length = trackLength(grandPrixPath)
    for (let s = 0; s < length; s += 11.7) {
      const roll = rollAt(s)
      expect(roll).toBeGreaterThanOrEqual(-0.75 - 1e-9)
      expect(roll).toBeLessThanOrEqual(Math.PI * 2 + 1e-9)
      expect(rollAt(s + length)).toBeCloseTo(roll, 6)
    }
    expect(rollAt(0)).toBe(0)
    let lastBarrel = 0
    for (let s = 0; s < length; s += 0.25) if (rollAt(s) > 1) lastBarrel = s
    expect(rollAt(lastBarrel)).toBeGreaterThan(6)
    expect(rollAt(lastBarrel + 0.5)).toBe(0)

    for (const place of [1, 2, 3, 4, 9, 0, -1]) {
      for (const coins of [0, 7, -3, 12.9]) {
        const recorded = { seconds: 12.5, place, coins }
        const aborted = { seconds: 12.5, place, coins, aborted: true }
        const zero = { seconds: 0, place, coins }
        expect(raceRecorded(recorded)).toBe(true)
        expect(raceRecorded(aborted)).toBe(false)
        expect(raceRecorded(zero)).toBe(false)
        expect(racePrizeFor(aborted)).toBe(0)
        expect(racePrizeFor(zero)).toBe(0)
        expect(racePrizeFor(recorded)).toBe(racePrize(place) + Math.max(0, Math.floor(coins)))
        expect(racePrizeFor(recorded) > 0).toBe(true)
      }
    }
    for (const remaining of [-1000, 0, NaN]) expect(countdownSeconds(remaining)).toBe(0)
    for (const remaining of [1, 999, 1000, 1001, 2500, 5000]) {
      const seconds = countdownSeconds(remaining)
      expect(Number.isInteger(seconds)).toBe(true)
      expect(seconds).toBeGreaterThanOrEqual(1)
      expect(seconds).toBe(Math.ceil(remaining / 1000))
    }
    expect(countdownSeconds(99_999)).toBe(100)
    expect(raceStickControls(NaN, 0.9)).toEqual({ steer: 0, boost: true })
    expect(raceStickControls(3, -1)).toEqual({ steer: 1, boost: false })
    expect(raceStickControls(-9, NaN)).toEqual({ steer: -1, boost: false })
    expect(boostHeld(false, true)).toBe(true)
    expect(boostHeld(true, false)).toBe(true)
    expect(boostHeld(false, false)).toBe(false)
    expect(seaSurfaceAlpha(SEA_Y - 1, SEA_Y)).toBe(0)
    expect(seaSurfaceAlpha(SEA_Y - 1, SEA_Y - 0.1)).toBe(1)
    expect(seaSurfaceAlpha(SEA_Y, SEA_Y + 5)).toBe(1)

    expect(parseBestTime(null)).toBeNull()
    expect(parseBestTime('not json')).toBeNull()
    expect(parseBestTime('{"lap":"1","total":2}')).toBeNull()
    expect(parseBestTime('{"lap":-5,"total":3}')).toEqual({ lap: 0, total: 3 })
    const best = { lap: 61.23, total: 125.67 }
    expect(parseBestTime(serializeBestTime(best))).toEqual(best)
    expect(parseBestTime(serializeBestTime({ lap: NaN, total: 1 }))).toBeNull()
    expect(formatBestTime(null)).toBe('')
    expect(formatBestTime(best)).toBe('Vòng 1:01.2 · Tổng 2:05.7')
    expect(sectorCheckpoints(grandPrixPath, 4).map((checkpoint) => checkpoint.sector)).toEqual([0, 1, 2, 3])
    for (let sample = 0; sample < 100; sample++) {
      const s = (random() - 0.5) * length * 4
      const sector = sectorAt(s, grandPrixPath, 4)
      expect(sector).toBeGreaterThanOrEqual(0)
      expect(sector).toBeLessThan(4)
      expect(sectorAt(s + length, grandPrixPath, 4)).toBe(sector)
    }
  })

  it('counterexample: zero sectors, zero countdown step, mutated cached paths and empty paths break the ideal contract (C17)', () => {
    expect(sectorAt(10, grandPrixPath, 0)).toBe(-1)
    expect(sectorChunkZero()).toEqual([])
    expect(countdownSeconds(100, 0)).toBe(Infinity)
    const mutable: TrackPoint[] = [{ x: 0, y: 0, z: 0 }, { x: 10, y: 0, z: 0 }, { x: 10, y: 0, z: 10 }]
    const beforeLength = trackLength(mutable)
    const beforePoint = pointAt(5, mutable)
    mutable[0].x = 999
    expect(trackLength(mutable)).toBe(beforeLength)
    // The cached length is stale while pointAt reads the mutated vertices.
    expect(pointAt(5, mutable)).not.toEqual(beforePoint)
    expect(() => pointAt(0, [])).toThrow()
  })
})

function sectorChunkZero() {
  return sectorCheckpoints(grandPrixPath, 0)
}

describe('implicit invariants — Binh Minh City pure rules (src/cityGame.ts)', () => {
  it('keeps the wallet non-negative, total-preserving and spends only what is owned (CG1–CG5)', () => {
    const item = { id: 'banh-mi', name: 'Bánh mì', price: 8 }
    for (const xu of [0, 1, 5, 20, 100, 3.9, -4]) {
      const wallet = createWallet(xu)
      expect(Number.isInteger(wallet.xu)).toBe(true)
      expect(wallet.xu).toBeGreaterThanOrEqual(0)
      expect(wallet.xu).toBe(Math.max(0, Math.floor(xu)))
      const richer = earn(wallet, 7.8)
      expect(richer.xu).toBe(wallet.xu + 7)
      expect(walletDelta(wallet, richer)).toBe(7)
      expect(earn(wallet, -50)).toEqual(wallet)
      for (const price of [-3, 0, 1, 8, 25, 1000, 7.9]) {
        const cost = Math.floor(Math.max(0, price))
        const paid = spend(wallet, price)
        expect(canAfford(wallet, cost)).toBe(paid.ok)
        expect(paid.wallet.xu).toBe(paid.ok ? wallet.xu - cost : wallet.xu)
        expect(paid.wallet.xu).toBeGreaterThanOrEqual(0)
        if (!paid.ok) expect(paid.wallet).toBe(wallet)
        const bought = buyItem(wallet, { [item.id]: 2 }, item)
        expect(bought.ok).toBe(canAfford(wallet, item.price))
        expect(bought.wallet.xu).toBe(bought.ok ? wallet.xu - item.price : wallet.xu)
        expect(bought.owned[item.id]).toBe(bought.ok ? 3 : 2)
        expect(bought.wallet.xu).toBeGreaterThanOrEqual(0)
      }
    }
    for (let xu = 0; xu <= 100; xu++) {
      const wallet = { xu }
      expect(earn(wallet, xu).xu).toBe(2 * xu)
      const paid = spend(wallet, 8)
      expect(paid.ok).toBe(xu >= 8)
    }
  })

  it('advances the quest in order, finishes once and resets only on a new day (CG6–CG8)', () => {
    let state = newQuest('2026-12-15')
    expect(currentQuestStep(state)).toBe('bread')
    expect(advanceQuest(state, 'deliver')).toBe(state)
    expect(questProgress(state)).toBe('○'.repeat(questSteps.length))
    const seen = new Set<string>()
    for (let index = 0; index < questSteps.length; index++) {
      const step = questSteps[index]
      expect(seen.has(step.id)).toBe(false)
      seen.add(step.id)
      expect(state.step).toBe(index)
      expect(state.done).toBe(false)
      expect(currentQuestStep(state)).toBe(step.id)
      expect(questProgress(state)).toBe('✓'.repeat(index) + '○'.repeat(questSteps.length - index))
      expect(advanceQuest(state, step.id)).not.toBe(state)
      const wrong = questSteps[(index + 1) % questSteps.length].id
      if (wrong !== step.id) expect(advanceQuest(state, wrong)).toBe(state)
      state = advanceQuest(state, step.id)
    }
    expect(state).toMatchObject({ step: questSteps.length, done: true, day: '2026-12-15' })
    expect(currentQuestStep(state)).toBeUndefined()
    expect(questProgress(state)).toBe('✓'.repeat(questSteps.length))
    expect(advanceQuest(state, 'bread')).toBe(state)
    expect(resetQuestIfNewDay(state, '2026-12-15')).toBe(state)
    expect(resetQuestIfNewDay(state, '2026-12-16')).toEqual({ step: 0, done: false, day: '2026-12-16' })
    expect(newQuest('2026-12-16')).toEqual({ step: 0, done: false, day: '2026-12-16' })
    expect(localDay(new Date(2026, 11, 31))).toBe('2026-12-31')
    expect(localDay(new Date(2027, 0, 1))).toBe('2027-01-01')
    expect(localDay(new Date(2026, 0, 5))).toBe('2026-01-05')
  })

  it('clamps the timing ring, rewards only zone taps and cooldown harvests, and keeps text pools finite (CG9–CG13)', () => {
    expect(fishZone.start).toBeLessThan(fishZone.end)
    expect(fishZone.start).toBeGreaterThanOrEqual(0)
    expect(fishZone.end).toBeLessThanOrEqual(1)
    let previous = -1
    for (let elapsed = 0; elapsed <= 2000; elapsed += 20) {
      const progress = fishRingProgress(elapsed)
      expect(progress).toBeGreaterThanOrEqual(0)
      expect(progress).toBeLessThanOrEqual(1)
      expect(progress).toBeGreaterThanOrEqual(previous)
      previous = progress
    }
    expect(fishRingProgress(-100)).toBe(0)
    expect(fishRingProgress(99999)).toBe(1)
    expect(fishRingProgress(500, 1000)).toBe(0.5)
    const inside = (fishZone.start + fishZone.end) / 2
    for (const locale of locales) {
      const text = copyFor[locale]
      for (const progress of [-0.1, fishZone.start - 0.001, fishZone.end + 0.001, 2, NaN]) {
        expect(smashTap(progress, 4, text)).toEqual({ hit: false, line: text.city.smashMiss })
        expect(beatTap(progress, 0, 4, text)).toMatchObject({ hit: false, reward: 0 })
      }
      for (let seed = -5; seed <= 20; seed++) {
        const smashed = smashTap(inside, seed, text)
        expect(smashed.hit).toBe(true)
        expect(text.city.smash).toContain(smashed.line)
        for (let hits = 0; hits <= 8; hits++) {
          const beat = beatTap(inside, hits, seed, text)
          expect(beat.hit).toBe(true)
          expect(text.city.crowd).toContain(beat.line)
          expect(beat.reward).toBe(hits < stageMaxReward ? 1 : 0)
        }
        expect(smashTap(fishZone.start, seed, text).hit).toBe(true)
        expect(smashTap(fishZone.end, seed, text).hit).toBe(true)
      }
      for (let hits = 0; hits <= stageBeats; hits++) {
        const finished = beatFinished(hits, text)
        expect(finished.total).toBe(hits)
        expect(finished.text).toBe(text.city.beats(hits, stageBeats))
      }
      for (const npc of Object.keys(text.city.npc) as NpcId[]) {
        for (let turn = -3; turn <= 8; turn++) expect(text.city.npc[npc].lines).toContain(npcLine(npc, turn, text))
      }
      for (let seed = -4; seed <= 20; seed++) expect(text.city.wishes).toContain(randomWish(seed, text))
    }
    expect(harvestAllowed(0, harvestCooldownMs - 1)).toBe(false)
    expect(harvestAllowed(0, harvestCooldownMs)).toBe(true)
    expect(harvestAllowed(1000, 900)).toBe(false)
    expect(harvestAllowed(0, 3000, 3000)).toBe(true)
    expect(harvestAllowed(0, 2999.9, 3000)).toBe(false)
  })

  it('counterexample: fractional price splits canAfford and spend; non-finite seeds return undefined lines; out-of-range counts lie (C11, C12)', () => {
    const wallet = { xu: 4 }
    expect(canAfford(wallet, 4.9)).toBe(false)
    expect(spend(wallet, 4.9)).toEqual({ wallet: { xu: 0 }, ok: true })
    expect(beatFinished(10, copyFor.en)).toEqual({ total: stageMaxReward, text: `10/${stageBeats} beats` })
    expect(beatFinished(10, copyFor.vi)).toEqual({ total: stageMaxReward, text: `10/${stageBeats} nhịp` })
    expect(questProgress({ step: 99, done: false, day: '2026-12-15' })).toBe('✓'.repeat(questSteps.length))
    expect(fishRingProgress(0, 0)).toBeNaN()
    expect(createWallet(NaN).xu).toBeNaN()
    for (const text of [copyFor.en, copyFor.vi]) {
      expect(smashTap((fishZone.start + fishZone.end) / 2, NaN, text)).toEqual({ hit: true, line: undefined })
      expect(beatTap((fishZone.start + fishZone.end) / 2, 0, NaN, text).line).toBeUndefined()
      expect(npcLine('anh-ti', NaN, text)).toBeUndefined()
      expect(randomWish(NaN, text)).toBeUndefined()
    }
  })
})

describe('implicit invariants — board games and Skyline model (five.ts, skyline.ts)', () => {
  it('rejects illegal Five histories, keeps prefix legality and always chooses a legal empty cell (BG1–BG4)', () => {
    expect(fiveSize).toBe(15)
    expect(fiveCount).toBe(225)
    expect(validHistory([])).toBe(true)
    expect(validHistory([2, 3, 2])).toBe(false)
    expect(validHistory([fiveCount])).toBe(false)
    expect(validHistory([-1])).toBe(false)
    expect(validHistory([1.5])).toBe(false)
    expect(validHistory('x')).toBe(false)
    expect(winning(boardFor([]), 0)).toEqual([])
    const winMoves = [112, 0, 113, 1, 114, 2, 115, 3, 116]
    expect(validHistory(winMoves)).toBe(true)
    expect(validHistory([...winMoves, 200])).toBe(false)
    expect(winning(boardFor(winMoves), 114)).toHaveLength(5)
    expect(choose([], 'Easy')).toBe(112)
    expect(choose([], 'Hard')).toBe(112)
    expect(choose(Array.from({ length: fiveCount }, (_, i) => i), 'Normal')).toBe(-1)
    const random = seeded(555)
    for (let game = 0; game < 12; game++) {
      let history: number[] = []
      for (let turn = 0; turn < 24; turn++) {
        if (history.length >= 2) {
          expect(validHistory(history)).toBe(true)
          expect(validHistory(history.slice(0, -1))).toBe(true)
        }
        for (const level of ['Normal', 'Hard'] as const) {
          const move = choose(history, level)
          expect(Number.isInteger(move)).toBe(true)
          expect(move).toBeGreaterThanOrEqual(0)
          expect(move).toBeLessThan(fiveCount)
          expect(boardFor(history)[move]).toBe(0)
        }
        const open: number[] = []
        for (let cell = 0; cell < fiveCount; cell++) {
          if (boardFor(history)[cell]) continue
          const probe = [...history, cell]
          const board = boardFor(probe)
          if (winning(board, cell).length) continue
          if (!validHistory(probe)) continue
          open.push(cell)
        }
        if (!open.length) break
        history.push(open[Math.floor(random() * open.length)])
      }
    }
  })

  it('keeps Skyline towers monotone, lives clamped, floors counted and verdict antisymmetric (SK1–SK5)', () => {
    expect(floorWidth).toBe(100)
    expect(roundMs).toBe(4000)
    const base = newTower()
    expect(base).toEqual({ score: 0, lives: 3, centers: 0, combo: 0, floors: [0], last: 'Ready' })
    const random = seeded(808)
    let previous = base
    let built = 0
    for (let step = 0; step < 400; step++) {
      const x = step % 7 === 0 ? null : (random() - 0.5) * 240
      const next = land(previous, x)
      expect(previous.lives).toBeGreaterThanOrEqual(0)
      expect(next.lives).toBeLessThanOrEqual(previous.lives)
      expect(next.lives).toBeGreaterThanOrEqual(0)
      expect(next.score).toBeGreaterThanOrEqual(previous.score)
      expect(next.centers).toBeLessThanOrEqual(next.floors.length - 1)
      expect(next.combo).toBeGreaterThanOrEqual(0)
      if (x === null || Math.abs(x - previous.floors.at(-1)!) > floorWidth / 2) {
        expect(next.lives).toBe(Math.max(0, previous.lives - 1))
        expect(next.combo).toBe(0)
        expect(next.score).toBe(previous.score)
        expect(next.floors).toEqual(previous.floors)
        expect(next.last).toBe('Miss')
      } else {
        const offset = Math.abs(x - previous.floors.at(-1)!)
        const perfect = offset <= 5
        expect(next.lives).toBe(previous.lives)
        expect(next.floors).toEqual([...previous.floors, x])
        expect(next.centers).toBe(previous.centers + Number(perfect))
        expect(next.combo).toBe(perfect ? previous.combo + 1 : 0)
        expect(next.score).toBe(previous.score + (perfect ? 20 + Math.min(10, previous.combo * 2) : 10))
        expect(next.last.startsWith(perfect ? 'Perfect' : 'Built')).toBe(true)
        built++
      }
      previous = next
      expect(previous.floors.length).toBe(1 + built)
    }
    const t = newTower()
    expect(land(t, 50).lives).toBe(3)
    expect(land(t, 50.001).lives).toBe(2)
    expect(land(t, 5).centers).toBe(1)
    expect(land(t, 5.001).centers).toBe(0)
    const streak = Array.from({ length: 8 }).reduce<ReturnType<typeof newTower>>((tower, _, i) => land(tower, i * 5), t)
    expect(streak.combo).toBe(8)
    expect(streak.score).toBe(20 + 22 + 24 + 26 + 28 + 30 + 30 + 30)
    expect(land(streak, 1000).combo).toBe(0)
    for (let seed = -4; seed <= 20; seed++) {
      for (let round = 0; round < 20; round++) {
        expect(Math.abs(wind(seed, round))).toBeLessThanOrEqual(12 + 1e-12)
        expect(Math.abs(skylinePosition(seed, round, 1500))).toBeLessThanOrEqual(91 + 12 + 1e-9)
      }
    }
    const a = land(land(newTower(), 5), 10)
    const b = land(land(newTower(), 5), 20)
    expect(verdict(a, b)).toBe('Host wins')
    expect(verdict(b, a)).toBe('Guest wins')
    expect(verdict(a, a)).toBe('Draw')
    const moreCenters = { ...newTower(), score: 30, centers: 2 }
    const fewerCenters = { ...newTower(), score: 30, centers: 1 }
    expect(verdict(moreCenters, fewerCenters)).toBe('Host wins')
    expect(verdict(fewerCenters, moreCenters)).toBe('Guest wins')
  })

  it('counterexample: a NaN tower coordinate is scored as a built floor (C13)', () => {
    const bad = land(newTower(), NaN)
    expect(bad.score).toBe(10)
    expect(bad.floors).toEqual([0, NaN])
    expect(bad.last).toBe('Built +10')
  })
})

describe('implicit invariants — PvP protocol and scenes (multiplayer/protocol.ts, pvpScene.ts, clubProtocol.ts)', () => {
  it('normalizes room codes and round-trips valid client and server messages (MP1–MP3)', () => {
    expect(ROOM_CODE_LENGTH).toBe(4)
    expect(ROOM_CODE_ALPHABET).toHaveLength(32)
    for (const forbidden of ['I', 'O', '0', '1']) expect(ROOM_CODE_ALPHABET).not.toContain(forbidden)
    expect(normalizeRoomCode4(' ab-23cd ')).toBe('AB23')
    expect(normalizeRoomCode4(normalizeRoomCode4('ab-23cd'))).toBe('AB23')
    expect(isValidRoomCode4('AB23')).toBe(true)
    expect(isValidRoomCode4('AB12')).toBe(false)
    expect(isValidRoomCode4('ab23')).toBe(false)
    expect(isValidRoomCode4('AB1')).toBe(false)
    expect(isValidRoomCode4('AB0D')).toBe(false)
    expect(isValidRoomCode4('IIII')).toBe(false)
    expect(isValidRoomCode4('ABCDE')).toBe(false)
    expect(isValidRoomCode4(ROOM_CODE_ALPHABET.slice(0, 4))).toBe(true)
    const random = seeded(1203)
    const alphabet = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789- _'
    for (let sample = 0; sample < 300; sample++) {
      let raw = ''
      const length = Math.floor(random() * 10)
      for (let i = 0; i < length; i++) raw += alphabet[Math.floor(random() * alphabet.length)]
      const normalized = normalizeRoomCode4(raw)
      expect(normalized.length).toBeLessThanOrEqual(ROOM_CODE_LENGTH)
      expect(normalized).toBe(normalizeRoomCode4(normalized))
      if (isValidRoomCode4(normalized)) expect(normalizeRoomCode4(normalized)).toBe(normalized)
    }
    const clientMessages = [
      { type: 'create_room' }, { type: 'create_room', venue: 'ship' },
      { type: 'join_room', roomCode: 'ab-23' }, { type: 'ready' }, { type: 'ready', ready: false },
      { type: 'swing', shotId: 3, side: 'left', clientAt: 100 }, { type: 'ping', clientAt: 50 },
      { type: 'rematch' }, { type: 'leave' },
    ]
    for (const message of clientMessages) {
      const parsed = parseClientMessage(JSON.stringify(message))
      expect(parsed.ok).toBe(true)
      if (parsed.ok) expect(parseClientMessage(JSON.stringify(parsed.value)).ok).toBe(true)
    }
    const join = parseClientMessage(JSON.stringify({ type: 'join_room', roomCode: 'ab-23' }))
    expect(join).toEqual({ ok: true, value: { type: 'join_room', roomCode: 'AB23', reconnectToken: undefined } })
    expect(parseClientMessage(JSON.stringify({ type: 'join_room', roomCode: 'AB12' })).ok).toBe(false)
    for (const bad of [
      '', '[]', '{}', '{', JSON.stringify({ type: 'join_room', roomCode: 'III' }),
      JSON.stringify({ type: 'swing', shotId: -1, side: 'left', clientAt: 0 }),
      JSON.stringify({ type: 'swing', shotId: 1, side: 'up', clientAt: 0 }),
      JSON.stringify({ type: 'ready', ready: 'yes' }),
      JSON.stringify({ type: 'create_room', reconnectToken: 'abc' }),
      'x'.repeat(4097),
    ]) expect(parseClientMessage(bad).ok).toBe(false)
    const firstShot: NextShot = {
      shotId: 1, targetPlayer: 'host', side: 'left', launchedAt: 1000, contactAt: 2000,
      deadlineAt: 2270, perfectWindowMs: 80,
    }
    expect(parseServerMessage(JSON.stringify({ type: 'match_start', roomCode: 'AB23', seed: 1, serverStartAt: 900,
      firstTurn: 'host', firstShot })).ok).toBe(true)
    expect(parseServerMessage(JSON.stringify({ type: 'shot_result', shotId: 1, hitter: 'host', side: 'left',
      quality: 'perfect', nextShot: firstShot, streak: 1 })).ok).toBe(true)
    expect(parseServerMessage(JSON.stringify({ type: 'shot_result', shotId: 1, hitter: 'host', side: 'left',
      quality: 'great', nextShot: null, streak: 0 })).ok).toBe(false)
    expect(parseServerMessage(JSON.stringify({ type: 'match_end', winner: 'host', reason: 'timeout', streak: 0 })).ok).toBe(false)
    expect(parseServerMessage('null').ok).toBe(false)
  })

  it('keeps sides involutive, the shuttle continuous with a mirrored guest view, and timing cues inside the deadline (MP4–MP7)', () => {
    for (const side of ['left', 'right'] as const) {
      expect(viewSide(side, 'host')).toBe(side)
      expect(viewSide(side, 'guest')).toBe(side === 'left' ? 'right' : 'left')
      for (const role of ['host', 'guest'] as const) expect(viewSide(viewSide(side, role), role)).toBe(side)
      expect(viewCornerX(side, 'host')).toBe(side === 'left' ? -2.25 : 2.25)
      expect(viewCornerX(side, 'guest')).toBe(-viewCornerX(side, 'host'))
    }
    const shot: NextShot = {
      shotId: 1, targetPlayer: 'host', side: 'right', launchedAt: 1000, contactAt: 2000,
      deadlineAt: 2270, perfectWindowMs: 80,
    }
    const hostAtContact = pvpShuttlePoint(shot, 'host', shot.contactAt)
    const guestAtContact = pvpShuttlePoint(shot, 'guest', shot.contactAt)
    expect(hostAtContact.x).toBeCloseTo(viewCornerX(shot.side, 'host'), 9)
    expect(hostAtContact.y).toBeCloseTo(PVP_CONTACT_Y, 9)
    expect(hostAtContact.z).toBeCloseTo(PVP_NEAR_Z, 9)
    expect(guestAtContact.x).toBeCloseTo(-hostAtContact.x, 9)
    expect(guestAtContact.y).toBeCloseTo(hostAtContact.y, 9)
    expect(guestAtContact.z).toBeCloseTo(-hostAtContact.z, 9)
    const far: NextShot = { ...shot, targetPlayer: 'guest', side: 'left' }
    expect(pvpShuttlePoint(far, 'host', shot.contactAt).z).toBeCloseTo(PVP_FAR_Z, 9)
    expect(pvpShuttlePoint(far, 'guest', shot.contactAt).z).toBeCloseTo(PVP_NEAR_Z, 9)
    for (const now of [0, 999, 1000, 1500, 1999, 2000, 2001, 2500, 5000]) {
      for (const role of ['host', 'guest'] as const) {
        const point = pvpShuttlePoint(shot, role, now)
        expect(Number.isFinite(point.x) && Number.isFinite(point.y) && Number.isFinite(point.z)).toBe(true)
        expect(point.y).toBeGreaterThanOrEqual(0.1 - 1e-12)
      }
    }
    const before = pvpShuttlePoint(shot, 'host', shot.contactAt - 1e-5)
    const after = pvpShuttlePoint(shot, 'host', shot.contactAt + 1e-5)
    expect(Math.hypot(after.x - before.x, after.y - before.y, after.z - before.z)).toBeLessThan(1e-3)

    expect(pvpTimingCue(null, 'host', 1500)).toBe('closed')
    expect(pvpTimingCue(shot, 'guest', 2000)).toBe('closed')
    expect(pvpTimingCue(shot, 'host', 999)).toBe('closed')
    for (let now = 1000; now <= 2400; now += 10) {
      const cue = pvpTimingCue(shot, 'host', now)
      const offset = Math.abs(now - shot.contactAt)
      if (offset <= shot.perfectWindowMs!) expect(cue).toBe('precise')
      else if (offset <= shot.deadlineAt - shot.contactAt) expect(cue).toBe('open')
      else expect(cue).toBe('closed')
      if (cue !== 'closed') expect(now).toBeLessThanOrEqual(shot.deadlineAt)
    }
    expect(pvpCountdownLabel(null, 0)).toBeNull()
    expect(pvpCountdownLabel(1000, 1000)).toBe('START!')
    expect(pvpCountdownLabel(1000, 1699)).toBe('START!')
    expect(pvpCountdownLabel(1000, 300)).toBe('1')
    expect(pvpCountdownLabel(1000, 200)).toBe('1')
    expect(pvpCountdownLabel(1000, 0)).toBe('1')
    expect(pvpCountdownLabel(1000, -4000)).toBe('5')
    expect(pvpCountdownLabel(1000, -9000)).toBe('5')
    expect(pvpCountdownLabel(1000, 1700)).toBeNull()
    expect(pvpCountdownLabel(1000, 1800)).toBeNull()
  })

  it('validates club names, codes and poses without trusting server snapshots blindly (MP8–MP10)', () => {
    expect(CLUB_MAX_PLAYERS).toBe(8)
    expect(Object.keys(clubErrors)).toHaveLength(6)
    expect(isValidClubCode('ABCD')).toBe(true)
    expect(isValidClubCode('ABCDEF')).toBe(true)
    expect(isValidClubCode('ABC')).toBe(false)
    expect(isValidClubCode('ABCDEFG')).toBe(false)
    expect(isValidClubCode('ABCD1')).toBe(false)
    expect(normalizeClubCode(' ab-cd ')).toBe('AB-CD')
    expect(normalizePlayerName('  A\u0301  ')).toBe('\u00c1')
    expect(isValidPlayerName('Alex')).toBe(true)
    expect(isValidPlayerName('A1')).toBe(true)
    expect(isValidPlayerName(' A ')).toBe(true)
    expect(isValidPlayerName('A')).toBe(false)
    expect(isValidPlayerName(' '.repeat(4))).toBe(false)
    expect(isValidPlayerName('\u200b\u200b')).toBe(false)
    expect(isValidPlayerName('A\u0000B')).toBe(false)
    expect(isValidPlayerName('A\u202eB')).toBe(false)
    expect(isValidPlayerName('A'.repeat(16))).toBe(true)
    expect(isValidPlayerName('A'.repeat(17))).toBe(false)
    const pose = { x: 1, z: 2, yaw: 0.5, moving: true, action: 'sipJuice', sipSeq: 4 }
    expect(parseClubClientMessage(JSON.stringify({ type: 'club_state', ...pose, playerId: 'spoof', name: 'spoof' })))
      .toEqual({ type: 'club_state', ...pose })
    for (const bad of [
      { type: 'club_state', ...pose, x: NaN }, { type: 'club_state', ...pose, x: 1001 },
      { type: 'club_state', ...pose, action: 'dance' }, { type: 'club_state', ...pose, sipSeq: -1 },
      { type: 'club_state', ...pose, moving: 'yes' },
    ]) expect(parseClubClientMessage(JSON.stringify(bad))).toBeNull()
    // The parser keeps invalid names/codes so the engine can return field-specific errors.
    expect(parseClubClientMessage(JSON.stringify({ type: 'club_join', code: 'AB', name: 'Al' })))
      .toEqual({ type: 'club_join', code: 'AB', name: 'Al', reconnectToken: undefined })
    const client = parseClubClientMessage(JSON.stringify({ type: 'club_join', code: ' abcd ', name: '  Alex  ' }))
    expect(client).toEqual({ type: 'club_join', code: 'ABCD', name: 'Alex', reconnectToken: undefined })
    const players = [{ playerId: 'me', name: 'Alex', ...pose }]
    expect(parseClubServerMessage(JSON.stringify({ type: 'club_joined', code: 'ABCD', selfId: 'me', reconnectToken: 'tok', players }))).not.toBeNull()
    expect(parseClubServerMessage(JSON.stringify({ type: 'club_joined', code: 'ABCD', selfId: 'other', reconnectToken: 'tok', players }))).toBeNull()
    expect(parseClubServerMessage(JSON.stringify({ type: 'club_player_state', playerId: 'me', ...pose }))).not.toBeNull()
    // Unknown error codes still reach the UI so it can show the server sentence.
    expect(parseClubServerMessage(JSON.stringify({ type: 'club_error', code: 'UNKNOWN', message: 'x' })))
      .toEqual({ type: 'club_error', code: 'UNKNOWN', message: 'x' })
    expect(parseClubServerMessage(JSON.stringify({ type: 'club_error', code: '', message: 'x' }))).toBeNull()
    expect(parseClubServerMessage(JSON.stringify({ type: 'club_error', code: 7, message: 'x' }))).toBeNull()
  })

  it('counterexample: cross-field validation is missing from protocol parsers and malformed shots fool the timing cue (C14)', () => {
    expect(parseServerMessage(JSON.stringify({ type: 'room_created', roomCode: '', role: 'host', reconnectToken: '' })))
      .toMatchObject({ ok: true })
    const players = Array.from({ length: 7 }, (_, i) => ({ role: i % 2 ? 'host' : 'guest', connected: true, ready: false, rematch: false }))
    expect(parseServerMessage(JSON.stringify({ type: 'room_state', roomCode: 'x', state: 'waiting', players, streak: 0, currentShot: null })))
      .toMatchObject({ ok: true })
    const malformed: NextShot = { shotId: 1, targetPlayer: 'host', side: 'left', launchedAt: 100, contactAt: 50, deadlineAt: 0, perfectWindowMs: 500 }
    expect(parseServerMessage(JSON.stringify({ type: 'match_start', roomCode: 'ABCD', seed: 1, serverStartAt: 0,
      firstTurn: 'host', firstShot: malformed }))).toMatchObject({ ok: true })
    expect(pvpTimingCue(malformed, 'host', 100)).toBe('precise')
    const serverPose = { x: 1, z: 2, yaw: 0.5, moving: true, action: 'sipJuice' }
    const duplicatePlayers = [{ playerId: 'a', name: 'Alex', ...serverPose }, { playerId: 'a', name: 'Alex', ...serverPose }]
    expect(parseClubServerMessage(JSON.stringify({ type: 'club_joined', code: 'ABCD', selfId: 'a',
      reconnectToken: 'tok', players: duplicatePlayers }))).not.toBeNull()
  })
})

describe('implicit invariants — PvP room engine state machine (server/roomCore.ts)', () => {
  afterEach(() => { vi.useRealTimers() })

  function fakeClient() {
    const messages: any[] = []
    let open = true
    return {
      messages,
      socket: { isOpen: () => open, send: (raw: string) => messages.push(JSON.parse(raw)), close: () => { open = false } } as PvpSocket,
      close() { open = false },
      send(engine: PvpRoomEngine, message: object) { engine.handleRawMessage(this.socket, JSON.stringify(message)) },
      last(type?: string) {
        return type ? [...messages].reverse().find((m) => m.type === type) : messages.at(-1)
      },
    }
  }

  it('starts from alternating first serves, mirrors every good return, ends on miss/timeout and cleans up rooms (MR1–MR6)', () => {
    vi.useFakeTimers()
    let now = 1000
    const engine = new PvpRoomEngine({
      now: () => now, reconnectGraceMs: 400, countdownMs: 500, firstShotFlightMs: 1000,
      baseShotFlightMs: 1000, minShotFlightMs: 500, networkCompensationMs: 100,
    })
    const host = fakeClient()
    const guest = fakeClient()
    host.send(engine, { type: 'create_room' })
    const created = host.last('room_created')
    expect(isValidRoomCode4(created.roomCode)).toBe(true)
    expect(created.role).toBe('host')
    expect(engine.getRoomCount()).toBe(1)
    guest.send(engine, { type: 'join_room', roomCode: created.roomCode })
    const joined = guest.last('room_joined')
    expect(joined).toMatchObject({ roomCode: created.roomCode, role: 'guest' })
    expect(host.last('room_state')).toMatchObject({ state: 'ready', streak: 0, currentShot: null })
    host.send(engine, { type: 'ready', ready: true })
    expect(host.messages.some((m) => m.type === 'match_start')).toBe(false)
    guest.send(engine, { type: 'ready', ready: true })
    const hostStart = host.last('match_start')
    const guestStart = guest.last('match_start')
    expect(hostStart).toEqual(guestStart)
    expect(hostStart).toMatchObject({ firstTurn: 'host', venue: 'stadium', roomCode: created.roomCode })
    expect(hostStart.firstShot).toMatchObject({ shotId: 1, targetPlayer: 'host', side: hostStart.seed % 2 === 0 ? 'left' : 'right' })
    const wellFormed = (shot: NextShot, id: number, target: 'host' | 'guest') => {
      expect(shot.shotId).toBe(id)
      expect(shot.targetPlayer).toBe(target)
      expect(shot.deadlineAt).toBeGreaterThanOrEqual(shot.contactAt)
      expect(shot.contactAt).toBeGreaterThanOrEqual(shot.launchedAt)
      expect(shot.perfectWindowMs).toBeGreaterThanOrEqual(0)
      expect(shot.perfectWindowMs!).toBeLessThanOrEqual(shot.deadlineAt - shot.contactAt)
    }
    const firstShot: NextShot = hostStart.firstShot
    wellFormed(firstShot, 1, 'host')
    expect(firstShot.launchedAt).toBe(now + 500)
    expect(firstShot.contactAt).toBe(firstShot.launchedAt + 1000)

    now = firstShot.contactAt
    host.send(engine, { type: 'swing', shotId: 1, side: 'left', clientAt: now })
    const firstResult = guest.last('shot_result')
    expect(firstResult).toMatchObject({ shotId: 1, hitter: 'host', side: 'left', quality: 'perfect', streak: 1 })
    expect(firstResult.nextShot.targetPlayer).toBe('guest')
    wellFormed(firstResult.nextShot, 2, 'guest')
    expect(firstResult.nextShot.side).toBe('left')
    expect(firstResult.nextShot.from).toEqual(pvpShuttlePoint(firstShot, 'host', now))
    // The wrong shooter or a stale shot id is ignored.
    const beforeIgnored = host.messages.length
    host.send(engine, { type: 'swing', shotId: 2, side: 'right', clientAt: now })
    host.send(engine, { type: 'swing', shotId: 99, side: 'right', clientAt: now })
    expect(host.messages.length).toBe(beforeIgnored)

    const secondShot: NextShot = firstResult.nextShot
    now = secondShot.contactAt
    guest.send(engine, { type: 'swing', shotId: 2, side: 'right', clientAt: now })
    const secondResult = host.last('shot_result')
    expect(secondResult).toMatchObject({ shotId: 2, hitter: 'guest', side: 'right', quality: 'perfect', streak: 2 })
    expect(secondResult.nextShot.targetPlayer).toBe('host')
    wellFormed(secondResult.nextShot, 3, 'host')
    expect(secondResult.nextShot.side).toBe('left') // guest's right mirrored into host coordinates

    const thirdShot: NextShot = secondResult.nextShot
    now = thirdShot.deadlineAt + 5
    host.send(engine, { type: 'swing', shotId: 3, side: 'left', clientAt: now })
    const missResult = guest.last('shot_result')
    expect(missResult).toMatchObject({ shotId: 3, hitter: 'host', quality: 'late', nextShot: null, streak: 2 })
    expect(host.last('match_end')).toMatchObject({ winner: 'guest', reason: 'miss', streak: 2 })
    expect(host.last('room_state')).toMatchObject({ state: 'finished', currentShot: null, streak: 2 })
    expect(host.last('room_state').players.every((p: any) => !p.ready && !p.rematch)).toBe(true)

    // Rematch flips the first server and resets the shot sequence and streak.
    host.send(engine, { type: 'rematch' })
    expect(host.messages.some((m) => m.type === 'match_start' && m.firstTurn === 'guest')).toBe(false)
    guest.send(engine, { type: 'rematch' })
    const rematch = host.last('match_start')
    expect(rematch).toMatchObject({ firstTurn: 'guest', roomCode: created.roomCode })
    expect(rematch.firstShot).toMatchObject({ shotId: 1, targetPlayer: 'guest' })
    expect(rematch.firstShot.targetPlayer).toBe('guest')
    expect(host.last('room_state')).toMatchObject({ state: 'playing', streak: 0 })

    // Disconnect during play: reconnect within grace keeps the live shot; a timeout awards the match.
    engine.handleClose(guest.socket)
    expect(host.last('room_state')).toMatchObject({ state: 'playing' })
    expect(host.last('room_state').players.find((p: any) => p.role === 'guest')).toMatchObject({ connected: false })
    now += 100
    vi.advanceTimersByTime(100)
    const guestAgain = fakeClient()
    guestAgain.send(engine, { type: 'join_room', roomCode: created.roomCode, reconnectToken: joined.reconnectToken })
    expect(guestAgain.last('room_joined')).toMatchObject({ role: 'guest', reconnectToken: joined.reconnectToken })
    expect(host.last('room_state')).toMatchObject({ state: 'playing', currentShot: rematch.firstShot })
    expect(host.messages.filter((m) => m.type === 'match_end')).toHaveLength(1)
    engine.handleClose(guestAgain.socket)
    now += 399
    vi.advanceTimersByTime(399)
    expect(host.last('match_end').reason).toBe('miss')
    now += 1
    vi.advanceTimersByTime(1)
    expect(host.last('match_end')).toMatchObject({ winner: 'host', reason: 'disconnect' })
    expect(host.last('room_state')).toMatchObject({ state: 'finished', currentShot: null })
    expect(host.last('room_state').players.map((p: any) => p.role)).toEqual(['host'])
    host.send(engine, { type: 'leave' })
    expect(engine.getRoomCount()).toBe(0)
    engine.dispose()
  })

  it('starts the match when a reconnect makes both connected players ready (C9, TLC ReadyStartsMatch)', () => {
    vi.useFakeTimers()
    const next = seeded(0xc9e11)
    for (let trial = 0; trial < 30; trial++) {
      let now = 1000 + trial * 17
      const engine = new PvpRoomEngine({ now: () => now, reconnectGraceMs: 400, countdownMs: 500 })
      const host = fakeClient()
      const guest = fakeClient()
      host.send(engine, { type: 'create_room' })
      const code = host.last('room_created').roomCode
      const hostToken = host.last('room_created').reconnectToken
      guest.send(engine, { type: 'join_room', roomCode: code })
      const guestToken = guest.last('room_joined').reconnectToken
      const reconnectingRole = next() < 0.5 ? 'host' : 'guest'
      const otherRole = reconnectingRole === 'host' ? 'guest' : 'host'
      const reconnecting = reconnectingRole === 'host' ? host : guest
      const other = otherRole === 'host' ? host : guest
      const token = reconnectingRole === 'host' ? hostToken : guestToken
      const wasReady = next() < 0.75
      const toggles = Math.floor(next() * 3)

      if (wasReady) reconnecting.send(engine, { type: 'ready', ready: true })
      reconnecting.close()
      engine.handleClose(reconnecting.socket)
      const readyBefore = toggles % 2 === 0
      other.send(engine, { type: 'ready', ready: readyBefore })
      if (toggles > 0) {
        other.send(engine, { type: 'ready', ready: !readyBefore })
        other.send(engine, { type: 'ready', ready: true })
      }
      expect(other.last('room_state').state).toBe('ready')
      expect(host.messages.some((m) => m.type === 'match_start')).toBe(false)

      const again = fakeClient()
      again.send(engine, { type: 'join_room', roomCode: code, reconnectToken: token })
      expect(again.last('room_joined')).toMatchObject({ roomCode: code, role: reconnectingRole, reconnectToken: token })
      if (wasReady) {
        expect(other.messages.filter((m) => m.type === 'match_start')).toHaveLength(1)
        expect(again.messages.filter((m) => m.type === 'match_start')).toHaveLength(1)
        const start = other.last('match_start')
        expect(again.last('match_start')).toEqual(start)
        expect(start).toMatchObject({ roomCode: code, firstTurn: 'host', venue: 'stadium' })
        expect(start.firstShot).toMatchObject({ shotId: 1, targetPlayer: 'host' })
        expect(other.last('room_state')).toMatchObject({ state: 'playing', currentShot: start.firstShot })
        expect(other.last('room_state').players.every((p: any) => p.connected && !p.ready && !p.rematch)).toBe(true)
      } else {
        expect(host.messages.some((m) => m.type === 'match_start')).toBe(false)
        expect(other.last('room_state').state).toBe('ready')
        expect(other.last('room_state').players.every((p: any) => p.connected)).toBe(true)
        again.send(engine, { type: 'ready', ready: true })
        expect(other.last('match_start')).toEqual(again.last('match_start'))
        expect(other.last('room_state').state).toBe('playing')
      }
      engine.dispose()
      vi.clearAllTimers()
    }
  })

  it('restarts the match when a reconnect completes both rematch flags (C10, TLC RematchStartsMatch)', () => {
    vi.useFakeTimers()
    const next = seeded(0xc10e11)
    for (let trial = 0; trial < 30; trial++) {
      let now = 1000 + trial * 19
      const engine = new PvpRoomEngine({
        now: () => now, reconnectGraceMs: 400, countdownMs: 500, firstShotFlightMs: 1000,
      })
      const host = fakeClient()
      const guest = fakeClient()
      host.send(engine, { type: 'create_room' })
      const code = host.last('room_created').roomCode
      const hostToken = host.last('room_created').reconnectToken
      guest.send(engine, { type: 'join_room', roomCode: code })
      const guestToken = guest.last('room_joined').reconnectToken
      host.send(engine, { type: 'ready', ready: true })
      guest.send(engine, { type: 'ready', ready: true })
      const firstShot: NextShot = host.last('match_start').firstShot

      const oneShotMiss = next() < 0.5
      let lastShot = firstShot
      if (oneShotMiss) {
        now = firstShot.deadlineAt + 200
        host.send(engine, { type: 'swing', shotId: 1, side: next() < 0.5 ? 'left' : 'right', clientAt: now })
        expect(host.last('match_end')).toMatchObject({ winner: 'guest', reason: 'miss' })
      } else {
        now = firstShot.contactAt
        host.send(engine, { type: 'swing', shotId: 1, side: 'left', clientAt: now })
        lastShot = guest.last('shot_result').nextShot
        expect(lastShot).toMatchObject({ shotId: 2, targetPlayer: 'guest' })
        now = lastShot.deadlineAt + 200
        guest.send(engine, { type: 'swing', shotId: 2, side: next() < 0.5 ? 'left' : 'right', clientAt: now })
        expect(host.last('match_end')).toMatchObject({ winner: 'host', reason: 'miss' })
      }
      expect(host.last('room_state').state).toBe('finished')

      const reconnectingRole = next() < 0.5 ? 'host' : 'guest'
      const otherRole = reconnectingRole === 'host' ? 'guest' : 'host'
      const reconnecting = reconnectingRole === 'host' ? host : guest
      const other = otherRole === 'host' ? host : guest
      const token = reconnectingRole === 'host' ? hostToken : guestToken
      const hadRematch = next() < 0.75

      if (hadRematch) reconnecting.send(engine, { type: 'rematch' })
      reconnecting.close()
      engine.handleClose(reconnecting.socket)
      now += 50
      vi.advanceTimersByTime(50)
      other.send(engine, { type: 'rematch' })
      expect(host.messages.filter((m) => m.type === 'match_start')).toHaveLength(1)

      const again = fakeClient()
      again.send(engine, { type: 'join_room', roomCode: code, reconnectToken: token })
      expect(again.last('room_joined')).toMatchObject({ roomCode: code, role: reconnectingRole, reconnectToken: token })
      if (hadRematch) {
        expect(other.messages.filter((m) => m.type === 'match_start')).toHaveLength(2)
        expect(again.messages.filter((m) => m.type === 'match_start')).toHaveLength(1)
        const restarted = other.last('match_start')
        expect(restarted).toMatchObject({ roomCode: code, firstTurn: 'guest' })
        expect(restarted.firstShot).toMatchObject({ shotId: 1, targetPlayer: 'guest' })
        expect(again.last('match_start')).toEqual(restarted)
        expect(other.last('room_state')).toMatchObject({ state: 'playing', currentShot: restarted.firstShot })
        expect(other.last('room_state').players.every((p: any) => p.connected && !p.ready && !p.rematch)).toBe(true)
      } else {
        expect(other.messages.filter((m) => m.type === 'match_start')).toHaveLength(1)
        expect(other.last('room_state').state).toBe('finished')
        expect(other.last('room_state').players.every((p: any) => p.connected)).toBe(true)
        again.send(engine, { type: 'rematch' })
        expect(other.last('match_start')).toEqual(again.last('match_start'))
        expect(other.last('match_start')).toMatchObject({ firstTurn: 'guest' })
        expect(other.last('room_state').state).toBe('playing')
      }
      engine.dispose()
      vi.clearAllTimers()
    }
  })

  it('replies already_in_room and keeps a member in the room when they join their own code (C18)', () => {
    vi.useFakeTimers()
    const next = seeded(0xc18e11)
    for (let trial = 0; trial < 30; trial++) {
      let now = 1000 + trial * 13
      const engine = new PvpRoomEngine({
        now: () => now, reconnectGraceMs: 400, countdownMs: 500, firstShotFlightMs: 1000,
      })
      const host = fakeClient()
      host.send(engine, { type: 'create_room' })
      const code = host.last('room_created').roomCode
      const hostToken = host.last('room_created').reconnectToken
      const selfIsHost = next() < 0.5
      const otherPresent = next() < 0.5
      const guest = fakeClient()
      let guestToken = ''
      let self = host
      let other: ReturnType<typeof fakeClient> | null = otherPresent ? guest : null
      if (selfIsHost) {
        if (otherPresent) {
          guest.send(engine, { type: 'join_room', roomCode: code })
          guestToken = guest.last('room_joined').reconnectToken
        }
      } else {
        guest.send(engine, { type: 'join_room', roomCode: code })
        guestToken = guest.last('room_joined').reconnectToken
        self = guest
        if (otherPresent) {
          other = host
        } else {
          host.send(engine, { type: 'leave' })
        }
      }
      const selfToken = selfIsHost ? hostToken : guestToken
      const tokenChoice = Math.floor(next() * 3)
      const token = tokenChoice === 1 ? selfToken : tokenChoice === 2 ? 'deadbeef' : undefined
      const joinsBefore = self.messages.filter((m) => m.type === 'room_joined').length

      self.send(engine, { type: 'join_room', roomCode: code, ...(token ? { reconnectToken: token } : {}) })
      expect(self.last('error')).toMatchObject({ code: 'already_in_room', message: 'You are already in this room.' })
      expect(self.messages.filter((m) => m.type === 'room_joined')).toHaveLength(joinsBefore)
      expect(engine.getRoomCount()).toBe(1)

      if (otherPresent) {
        self.send(engine, { type: 'ready', ready: true })
        other!.send(engine, { type: 'ready', ready: true })
        expect(self.last('match_start')).toEqual(other!.last('match_start'))
        expect(self.last('room_state').state).toBe('playing')
      } else {
        const newcomer = fakeClient()
        newcomer.send(engine, { type: 'join_room', roomCode: code })
        expect(newcomer.last('room_joined')).toMatchObject({ roomCode: code, role: selfIsHost ? 'guest' : 'host' })
        expect(newcomer.last('room_state').state).toBe('ready')
        self.send(engine, { type: 'ready', ready: true })
        newcomer.send(engine, { type: 'ready', ready: true })
        expect(self.last('match_start')).toEqual(newcomer.last('match_start'))
        expect(self.last('room_state').state).toBe('playing')
      }
      expect(engine.getRoomCount()).toBe(1)
      engine.dispose()
      vi.clearAllTimers()
    }
  })

  it('resets a finished room to let a newcomer ready into a new match (C19)', () => {
    vi.useFakeTimers()
    const next = seeded(0xc19e11)
    for (let trial = 0; trial < 30; trial++) {
      let now = 1000 + trial * 23
      const engine = new PvpRoomEngine({
        now: () => now, reconnectGraceMs: 400, countdownMs: 500, firstShotFlightMs: 1000,
      })
      const host = fakeClient()
      const guest = fakeClient()
      host.send(engine, { type: 'create_room' })
      const code = host.last('room_created').roomCode
      guest.send(engine, { type: 'join_room', roomCode: code })
      host.send(engine, { type: 'ready', ready: true })
      guest.send(engine, { type: 'ready', ready: true })
      expect(host.last('match_start')).toEqual(guest.last('match_start'))
      expect(host.last('room_state').state).toBe('playing')

      const leaverIsHost = next() < 0.5
      const byTimeout = next() < 0.5
      const staleRematch = next() < 0.5
      const leaver = leaverIsHost ? host : guest
      const survivor = leaverIsHost ? guest : host
      const leaverRole = leaverIsHost ? 'host' : 'guest'
      const survivorRole = leaverIsHost ? 'guest' : 'host'

      if (byTimeout) {
        leaver.close()
        engine.handleClose(leaver.socket)
        now += 400
        vi.advanceTimersByTime(400)
      } else {
        leaver.send(engine, { type: 'leave' })
      }
      expect(survivor.last('match_end')).toMatchObject({ winner: survivorRole, reason: 'disconnect' })
      expect(survivor.last('room_state')).toMatchObject({ state: 'finished', currentShot: null })
      expect(survivor.last('room_state').players.map((p: any) => p.role)).toEqual([survivorRole])
      expect(engine.getRoomCount()).toBe(1)
      if (staleRematch) {
        survivor.send(engine, { type: 'rematch' })
        expect(survivor.last('room_state').players.find((p: any) => p.role === survivorRole)).toMatchObject({ rematch: true })
      }
      const startsBefore = survivor.messages.filter((m) => m.type === 'match_start').length

      const newcomer = fakeClient()
      newcomer.send(engine, { type: 'join_room', roomCode: code })
      expect(newcomer.last('room_joined')).toMatchObject({ roomCode: code, role: leaverRole })
      expect(newcomer.last('room_state')).toMatchObject({ state: 'ready', currentShot: null, streak: 0 })
      expect(newcomer.last('room_state').players).toHaveLength(2)
      expect(newcomer.last('room_state').players.every((p: any) => p.connected && !p.ready && !p.rematch)).toBe(true)

      const survivorFirst = next() < 0.5
      const first = survivorFirst ? survivor : newcomer
      const second = survivorFirst ? newcomer : survivor
      first.send(engine, { type: 'ready', ready: true })
      expect(survivor.messages.filter((m) => m.type === 'match_start')).toHaveLength(startsBefore)
      second.send(engine, { type: 'ready', ready: true })
      expect(survivor.messages.filter((m) => m.type === 'match_start')).toHaveLength(startsBefore + 1)
      const restarted = survivor.last('match_start')
      expect(restarted).toEqual(newcomer.last('match_start'))
      expect(restarted).toMatchObject({ roomCode: code, firstTurn: 'guest' })
      expect(restarted.firstShot).toMatchObject({ shotId: 1, targetPlayer: 'guest' })
      expect(survivor.last('room_state')).toMatchObject({ state: 'playing', currentShot: restarted.firstShot, streak: 0 })
      expect(survivor.last('room_state').players.every((p: any) => p.connected && !p.ready && !p.rematch)).toBe(true)
      engine.dispose()
      vi.clearAllTimers()
    }
  })

  it('keeps the PvP server\'s timing windows identical to the solo curve (C20 resolved)', () => {
    vi.useFakeTimers()
    // Exact parity with zero compensation: zero-length flights keep contactAt at 0,
    // so deadlineAt - contactAt is the shared good window itself with no float drift.
    let now = 0
    const exact = new PvpRoomEngine({
      now: () => now, countdownMs: 0, firstShotFlightMs: 0, baseShotFlightMs: 0, minShotFlightMs: 0,
      reconnectGraceMs: 400, networkCompensationMs: 0,
    })
    try {
      const host = fakeClient()
      const guest = fakeClient()
      host.send(exact, { type: 'create_room' })
      const code = host.last('room_created').roomCode
      guest.send(exact, { type: 'join_room', roomCode: code })
      host.send(exact, { type: 'ready', ready: true })
      guest.send(exact, { type: 'ready', ready: true })
      let shot: NextShot = host.last('match_start').firstShot
      for (let streak = 1; streak <= 11; streak++) {
        now = shot.contactAt
        const hitter = shot.targetPlayer === 'host' ? host : guest
        hitter.send(exact, { type: 'swing', shotId: shot.shotId, side: 'left', clientAt: now })
        const result = host.last('shot_result')
        expect(result.quality).toBe('perfect')
        expect(result.nextShot).not.toBeNull()
        shot = result.nextShot
      }
      expect(shot.shotId).toBe(12)
      const solo11 = streakTimingWindows(11)
      // Closed-form values pin R10 independently of the shared implementation.
      expect(solo11.goodWindow).toBeCloseTo(100 + 70 / (1 + 2 / 9), 12)
      expect(solo11.perfectWindow).toBeCloseTo(28 + 17 / (1 + 2 / 7.5), 12)
      expect(shot.deadlineAt - shot.contactAt).toBe(solo11.goodWindow)
      expect(shot.perfectWindowMs).toBe(shooterPerfectWindowMs(solo11.perfectWindow, 0))
      const tierOne = streakTimingWindows(10)
      expect(tierOne.goodWindow).toBeCloseTo(163, 12)
      expect(tierOne.perfectWindow).toBeCloseTo(43, 12)
    } finally {
      exact.dispose()
      vi.clearAllTimers()
    }

    // With compensation, the server reports the rounded perfect boundary it grades against.
    // At streak 20 the curve is 34.8919..., so round (70 with compensation) and floor (69) differ.
    now = 1000
    const compensated = new PvpRoomEngine({
      now: () => now, countdownMs: 0, firstShotFlightMs: 1000,
      reconnectGraceMs: 400, networkCompensationMs: 100,
    })
    try {
      const host = fakeClient()
      const guest = fakeClient()
      host.send(compensated, { type: 'create_room' })
      const code = host.last('room_created').roomCode
      guest.send(compensated, { type: 'join_room', roomCode: code })
      host.send(compensated, { type: 'ready', ready: true })
      guest.send(compensated, { type: 'ready', ready: true })
      let shot: NextShot = host.last('match_start').firstShot
      for (let streak = 1; streak <= 20; streak++) {
        now = shot.contactAt
        const hitter = shot.targetPlayer === 'host' ? host : guest
        hitter.send(compensated, { type: 'swing', shotId: shot.shotId, side: 'left', clientAt: now })
        const result = host.last('shot_result')
        expect(result.quality).toBe('perfect')
        shot = result.nextShot
      }
      expect(shot.shotId).toBe(21)
      const solo20 = streakTimingWindows(20)
      const compensation = 35
      const expectedPerfect = Math.max(0, Math.round(solo20.perfectWindow + compensation))
      expect(expectedPerfect).toBe(70)
      expect(shot.perfectWindowMs).toBe(expectedPerfect)
      expect(shot.deadlineAt - shot.contactAt).toBeCloseTo(solo20.goodWindow + 100, 9)

      // Swinging at the posted window grades perfect; one ms beyond grades good.
      now = shot.contactAt + expectedPerfect
      const hitter = shot.targetPlayer === 'host' ? host : guest
      hitter.send(compensated, { type: 'swing', shotId: shot.shotId, side: 'left', clientAt: now })
      const atWindow = host.last('shot_result')
      expect(atWindow).toMatchObject({ shotId: 21, quality: 'perfect', streak: 21 })
      const next: NextShot = atWindow.nextShot
      const nextPerfect = Math.max(0, Math.round(streakTimingWindows(21).perfectWindow + compensation))
      expect(next.perfectWindowMs).toBe(nextPerfect)
      now = next.contactAt + nextPerfect + 1
      const nextHitter = next.targetPlayer === 'host' ? host : guest
      nextHitter.send(compensated, { type: 'swing', shotId: next.shotId, side: 'left', clientAt: now })
      expect(host.last('shot_result')).toMatchObject({ shotId: 22, quality: 'good' })
    } finally {
      compensated.dispose()
      vi.clearAllTimers()
    }
  })
})

describe('implicit invariants — Sunset Catch, adventure and saves (fishing.hot.ts, fishing.ts, pond.hot.ts, fishingCharms.ts, fishingJournal.ts, fishingSave.ts, adventure.ts)', () => {
  it('keeps scores, orders, hook geometry, puff cycles and landing meters bounded (SC1–SC7)', () => {
    const scores = [-1, 0, 499, 500, 799, 800, 1199, 1200, 100000]
    expect(scores.map(fishingStars)).toEqual([0, 0, 0, 1, 1, 2, 2, 3, 3])
    let previousStars = 0
    for (let score = 0; score <= 1300; score += 10) {
      const stars = fishingStars(score)
      expect(stars).toBeGreaterThanOrEqual(previousStars)
      previousStars = stars
    }
    expect(fishingStars(NaN)).toBe(0)
    expect(orderProgress(makeFishingRun(42))).toBe(0)
    expect(orderTarget('giant')).toBe(1)
    expect(orderTarget('gold')).toBe(2)
    for (const order of ['minnow', 'puffer', 'gold', 'combo'] as const) expect(orderTarget(order)).toBeGreaterThanOrEqual(order === 'gold' ? 2 : 3)
    expect([-1, 0, 1, 2, 3, 10].map(fishingMultiplier)).toEqual([1, 1, 1, 1.5, 2, 2])
    const frenzy = makeFishingRun(42)
    frenzy.frenzyUntil = 5000
    frenzy.elapsed = 0
    expect(frenzySeconds(frenzy)).toBe(5)
    frenzy.elapsed = 1500
    expect(frenzySeconds(frenzy)).toBe(4)
    frenzy.elapsed = 5000
    expect(frenzySeconds(frenzy)).toBe(0)
    frenzy.elapsed = 9000
    expect(frenzySeconds(frenzy)).toBe(0)

    const random = seeded(9012)
    for (let sample = 0; sample < 500; sample++) {
      const x = (random() - 0.5) * 400
      const y = (random() - 0.5) * 400
      const dx = (random() - 0.5) * 200
      const dy = (random() - 0.5) * 200
      const radius = 5 + random() * 80
      const entry = hookEntry(x, y, dx, dy, radius)
      if (x * x + y * y <= radius * radius) expect(entry).toBe(0)
      else if (x * dx + y * dy >= 0) expect(entry).toBe(Infinity)
      else if (entry !== Infinity) {
        expect(entry).toBeGreaterThanOrEqual(0)
        expect(entry).toBeLessThanOrEqual(1)
        expect(Math.hypot(x + dx * entry, y + dy * entry)).toBeCloseTo(radius, 8)
      }
    }
    const puffer = makeFishingRun(42).fish.find((fish) => fish.kind === 'puffer')!
    expect(makeFishingRun(42).fish.find((fish) => fish.kind === 'minnow')!.kind).toBe('minnow')
    puffer.offset = 0
    let puffedSamples = 0
    for (let elapsed = 0; elapsed < 4000; elapsed += 20) {
      const a = puffedAt(puffer, elapsed)
      const b = puffedAt(puffer, elapsed + 4000)
      expect(a).toBe(b)
      if (a) puffedSamples++
    }
    expect(puffedSamples).toBeGreaterThan(0)
    expect(puffedSamples).toBeLessThan(200)
    const minnow = makeFishingRun(42).fish.find((fish) => fish.kind === 'minnow')!
    const run = makeFishingRun(42)
    run.stage = 0
    expect(fishingRadius(minnow, 0)).toBeGreaterThan(fishingRadius(minnow, 20_000))
    expect(fishingRadius(minnow, 20_001)).toBe(fishingRadius(minnow, 50_000))
    expect(fishingRadius(puffer, 0)).toBeGreaterThan(0)
    expect(hookRadius(run, minnow, 0)).toBe(fishingRadius(minnow, 0))
    for (let pulled = 0; pulled <= 2600; pulled += 100) {
      for (let clean = 0; clean <= 4; clean++) {
        run.pulled = pulled
        run.cleanBeats = clean
        const percent = fishingLandingPercent(run)
        expect(Number.isInteger(percent)).toBe(true)
        expect(percent).toBeGreaterThanOrEqual(0)
        expect(percent).toBeLessThanOrEqual(100)
        expect(percent).toBe(Math.floor(50 * (Math.min(1, pulled / 1150) + Math.min(1, clean / pullCount(run)))))
      }
    }
    expect(pullCount(run)).toBe(2)
  })

  it('keeps pond targets, stars, precision rules and every stage definition inside 1..120 (SC8–SC10)', () => {
    const fresh = { motor: false, album: 0 }
    for (let stage = 1; stage <= 120; stage++) {
      const run = pondRun(17, fresh, stage)
      expect(run.stage).toBe(stage)
      expect(run.limit).toBeGreaterThan(0)
      expect(run.limit % 1000).toBe(0)
      expect(starTime(run, 2)).toBeGreaterThan(0)
      expect(starTime(run, 3)).toBeGreaterThanOrEqual(starTime(run, 2))
      expect(Number.isInteger(precisionStars(stage))).toBe(true)
      expect(precisionStars(stage)).toBeGreaterThanOrEqual(0)
      expect(pullCount(run)).toBeGreaterThanOrEqual(2)
      expect(pondCount(run)).toBeGreaterThanOrEqual(0)
      expect([0, 1, 2, 3]).toContain(pondStars(run))
      if (run.voyage) expect(run.fish.length).toBeGreaterThan(0)
      if (stage === 120) expect(() => pondRun(17, fresh, stage + 1)).toThrow()
    }
    const run = pondRun(42, fresh, 1)
    run.count.minnow = 2
    expect(pondStars(run)).toBe(0)
    run.count.minnow = 3
    run.elapsed = 0
    expect(pondStars(run)).toBe(3)
    run.elapsed = run.limit - 5000
    expect(pondStars(run)).toBe(2)
    run.elapsed = run.limit - 4999
    expect(pondStars(run)).toBe(1)
    run.elapsed = 0
    run.lostGrip = true
    expect(pondStars(run)).toBe(2)
    run.elapsed = run.limit - 4999
    expect(pondStars(run)).toBe(1)
  })

  it('keeps journal routes, daily resets, trips and medals additive without mutating inputs (SC11–SC14)', () => {
    expect(journalSpots).toEqual(['pond', 'sea', 'river', 'night'])
    const sanitized = readJournal({
      counts: { minnow: 3, puffer: -1, gold: 1.5, tuna: 2, shark: 0, whale: 4 },
      marks: [1, -2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 99],
      daily: [2, 0, 5, 8],
      day: 20000, medals: 1, prisms: 2,
    })
    expect(sanitized.counts).toEqual({ minnow: 3, tuna: 2, whale: 4 })
    expect(sanitized.marks).toEqual([1, 0, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12])
    expect(sanitized.daily).toEqual([2, 0, 5])
    expect(sanitized.day).toBe(20000)
    const spotObjectives = journalSpots.flatMap((spot) => objectives(sanitized, 20000, spot))
    expect(spotObjectives).toHaveLength(12)
    expect(new Set(spotObjectives.map((task) => task.index)).size).toBe(12)
    for (const task of spotObjectives) {
      expect(task.value).toBeGreaterThanOrEqual(0)
      expect(task.value).toBeLessThanOrEqual(task.target)
      expect(task.done).toBe(task.value >= task.target)
    }
    const dailyTasks = objectives(sanitized, 20000)
    expect(dailyTasks).toHaveLength(3)
    for (const task of dailyTasks) expect(task.done).toBe(task.value >= task.target)
    expect(objectives(sanitized, 20001).every((task) => task.value === 0 && !task.done)).toBe(true)

    const run = makeFishingRun(42, undefined, 'pond')
    Object.assign(run.count, { minnow: 6, puffer: 2, gold: 1, whale: 1, boot: 2, shield: 1 })
    expect(fishLanded(run)).toBe(9)
    run.count.whale = 0
    run.bestCombo = 5
    run.score = 1200
    run.rareCaught = true
    const book = readJournal()
    const snapshot = JSON.stringify(book)
    const first = finishTrip(book, run, 20000)
    expect(JSON.stringify(book)).toBe(snapshot)
    expect(first).not.toBe(book)
    expect(first.counts).toEqual({ minnow: 6, puffer: 2, gold: 1 })
    expect(first.prisms).toBe(book.prisms + 1)
    expect(first.marks[0]).toBe(6)
    expect(first.medals).toBe(book.medals + 1)
    const second = finishTrip(first, run, 20000)
    expect(second.counts.minnow).toBe(12)
    expect(second.marks[0]).toBe(6)
    expect(second.medals).toBe(first.medals)
    const nextDay = finishTrip(first, { ...run, count: { ...run.count, minnow: 0, puffer: 0, gold: 0 }, score: 0, bestCombo: 0 }, 20001)
    expect(nextDay.day).toBe(20001)
    expect(nextDay.daily).toEqual([0, 0, 0])
    expect(nextDay.medals).toBe(first.medals)
  })

  it('keeps the adventure route, rewards and rod progression consistent (SC15–SC18)', () => {
    expect(areas).toHaveLength(15)
    expect(adventureRoute).toHaveLength(120)
    expect(new Set(adventureRoute).size).toBe(120)
    for (let index = 0; index < adventureRoute.length; index++) {
      const id = adventureRoute[index]
      expect(id).toBeGreaterThanOrEqual(1)
      expect(id).toBeLessThanOrEqual(120)
      expect(stageNumber(id)).toBe(index + 1)
      expect(areaOf(id)).toBe(Math.floor(index / 8))
    }
    expect(areas[0]).toMatchObject({ spot: 'pond' })
    expect(stageNumber(8)).toBe(8)
    expect(stageNumber(121)).toBe(0)
    expect(rewardStages).toHaveLength(30)
    expect(new Set(rewardStages).size).toBe(30)
    expect(rods).toHaveLength(6)
    expect(rodCells).toHaveLength(rods.length)
    expect(new Set(rodCells).size).toBe(rods.length)
    expect(rodCells.every((cell) => Number.isInteger(cell) && cell >= 0 && cell <= 26)).toBe(true)
    for (let index = 1; index < rodRequirements.length; index++) expect(rodRequirements[index]).toBeGreaterThanOrEqual(rodRequirements[index - 1])
    for (let count = 0; count <= rewardStages.length + 1; count++) {
      const kit = gear(count)
      expect(kit.count).toBe(count)
      expect(kit.rod).toBe(rods[kit.rodId])
      expect(kit.rodCell).toBe(rodCells[kit.rodId])
      expect(rodRequirements[kit.rodId]).toBeLessThanOrEqual(count)
      expect(gear(count, 99)).toEqual(gear(count, 0))
      expect(gear(count, kit.rodId)).toEqual(kit)
    }
    for (const value of [-1, 1.5, rods.length, NaN, '1', undefined]) expect(rodIndex(value, 99)).toBe(0)
    expect(rodIndex(1, rodRequirements[1] - 1)).toBe(0)
    expect(rodIndex(1, rodRequirements[1])).toBe(1)
    expect(rodIndex(rods.length - 1, 99)).toBe(rods.length - 1)
    expect(nextAdventure(emptyPond)).toBe(1)
    expect(canPlay(emptyPond, 1)).toBe(true)
    expect(canPlay(emptyPond, 9)).toBe(false)
    expect(canPlay(emptyPond, 8)).toBe(false)
    const progressed = emptyPond.slice(); progressed[0] = 1
    expect(canPlay(progressed, adventureRoute[1])).toBe(true)
    expect(nextAdventure(progressed)).toBe(adventureRoute[1])
    for (let index = 0; index < adventureRoute.length; index++) {
      const partial = emptyPond.slice()
      for (let i = 0; i < index; i++) partial[adventureRoute[i] - 1] = 3
      expect(nextAdventure(partial)).toBe(adventureRoute[index])
    }
    const all = emptyPond.slice()
    for (const stage of rewardStages) all[stage - 1] = 3
    expect(rodProgress(all)).toBe(rewardStages.length)
    expect(gear(rodProgress(all), rods.length - 1).rod).toBe(rods.at(-1))
    expect(visibleStars(all)).toHaveLength(adventureRoute.length)
    expect(visibleStars(all).every((stars) => stars === 0 || stars === 3)).toBe(true)
  })

  it('keeps every fishing run inside its timers and phase set while stepping and casting (SC19–SC20)', () => {
    const validPhases = new Set(['aim', 'cast', 'reel', 'fight', 'land', 'celebrate', 'splash', 'rescue', 'done'])
    for (const stage of [1, 2, 6, 17, 34, 100]) {
      const run = stage <= 16 ? pondRun(77, { motor: false, album: 0 }, stage) : pondRun(77, { motor: true, album: 31 }, stage)
      const deltas = [16, 7, 50, 3.3, 100, 0, 33.3]
      for (let step = 0; step < 300; step++) {
        if (run.phase === 'aim' && step % 5 === 0) castFishing(run)
        run.held = step % 9 < 4
        if (run.phase === 'done') break
        stepFishing(run, deltas[step % deltas.length])
        expect(validPhases.has(run.phase)).toBe(true)
        expect(run.elapsed).toBeGreaterThanOrEqual(0)
        expect(run.elapsed).toBeLessThanOrEqual(run.limit + 1e-6)
        expect(Number.isFinite(run.motion) && run.motion >= 0).toBe(true)
        expect(Number.isFinite(run.score) && run.score >= 0).toBe(true)
        expect(Number.isFinite(run.distance) && run.distance >= 0).toBe(true)
        if ((run.phase as string) === 'done') break
        expect(run.carry).toBeGreaterThanOrEqual(0)
        expect(run.carry).toBeLessThan(10 + 1e-9)
        expect(Number.isFinite(run.hookX) && Number.isFinite(run.hookY)).toBe(true)
        expect(run.combo).toBeGreaterThanOrEqual(0)
        expect(run.cleanBeats).toBeGreaterThanOrEqual(0)
        expect(run.pulled).toBeGreaterThanOrEqual(0)
        for (const count of Object.values(run.count)) expect(Number.isInteger(count) && count >= 0).toBe(true)
      }
    }
  })

  it('keeps the save loader bounded, with counterexamples: negative masks unlock everything, pre-init updates vanish, failed re-init keeps old storage, NaN step freezes fishing (SC21; C15, C16)', async () => {
    expect(readFestival(JSON.stringify({ album: -1, motor: false }))).toEqual({ motor: false, album: 31 })
    expect(readFestival(JSON.stringify({ album: 99, motor: 'yes' }))).toEqual({ motor: false, album: 3 })
    const damaged = JSON.stringify({
      version: 2,
      fishing: {
        best: -5, curios: -1, festival: { album: -1, motor: false },
        pond: Array.from({ length: 130 }, (_, i) => [1, 2, 3][i % 3]),
        ranks: Array.from({ length: 25 }, (_, i) => [0, 1, 2, 3, 9][i % 5]),
        setup: { spot: 'moon', rod: 'laser' },
        photos: { grouper: 'data:image/jpeg;base64,AAAA', whale: 'http://evil', tuna: 7 },
      },
    })
    const store = createFishingStore()
    await store.init({ load: async () => damaged, save: async () => {} })
    expect(store.read().best).toBe(0)
    expect(store.read().curios).toBe(7)
    expect(store.read().festival).toEqual({ motor: false, album: 31 })
    expect(store.read().pond).toHaveLength(120)
    expect(store.read().rodProgress).toBeGreaterThanOrEqual(0)
    expect(store.read().rodProgress).toBeLessThanOrEqual(rewardStages.length)
    expect(store.read().setup).toEqual({ spot: undefined, rod: undefined })
    expect(Object.keys(store.read().photos)).toEqual(['grouper'])

    const preInit = createFishingStore()
    preInit.update({ best: 5 })
    await preInit.init({ load: async () => null, save: async () => {} })
    expect(preInit.read().best).toBe(0)
    expect(preInit.pending()).toBe(false)

    const writes: string[] = []
    const good = { load: async () => null, save: async (text: string) => { writes.push(text) } }
    const reInit = createFishingStore()
    await reInit.init(good)
    await reInit.init({ load: async () => '{', save: async () => {} }).catch(() => {})
    writes.length = 0
    reInit.update({ best: 9 })
    await Promise.resolve()
    expect(writes).toHaveLength(1)

    const run = pondRun(5, { motor: false, album: 0 }, 1)
    castFishing(run)
    stepFishing(run, 20)
    const motionBefore = run.motion
    stepFishing(run, NaN)
    stepFishing(run, 50)
    stepFishing(run, 50)
    expect(Number.isNaN(run.carry)).toBe(true)
    expect(run.motion).toBe(motionBefore)
  })
})

const emptyPond = Array(100).fill(0)

describe('implicit invariants — input, camera gates and animation helpers', () => {
  it('resolves pointer modes, gate cameras, turn rate, breeze, clouds, birds, motion and sea drift (V3–V7)', () => {
    expect(resolveInputMode(true, true)).toBe('desktop')
    for (const [fine, hover] of [[true, false], [false, true], [false, false]] as const) expect(resolveInputMode(fine, hover)).toBe('touch')
    for (const mode of ['desktop', 'touch'] as const) {
      for (const menuOpen of [false, true]) {
        expect(canLockLobby(mode, menuOpen)).toBe(mode === 'desktop' && !menuOpen)
        for (const locked of [false, true]) for (const supported of [false, true]) {
          for (const [retryAt, now] of [[100, 99], [100, 100], [100, 120]]) {
            expect(shouldRequestLook(mode, menuOpen, locked, supported, retryAt, now))
              .toBe(supported && !locked && now >= retryAt && canLockLobby(mode, menuOpen))
          }
        }
      }
    }
    for (const granted of [false, true]) for (const requested of [false, true]) for (const failed of [false, true]) {
      expect(lookTakesClick(granted, requested, failed)).toBe(granted || (requested && !failed))
    }
    expect(lookDelta(12.5, -4)).toEqual({ dx: 12.5, dy: -4 })
    for (const bad of [NaN, Infinity, -Infinity]) expect(lookDelta(bad, bad)).toEqual({ dx: 0, dy: 0 })

    const random = seeded(2026)
    for (let sample = 0; sample < 400; sample++) {
      const x = -40 + random() * 80
      const z = -20 + random() * 90
      const dx = (random() - 0.5) * 30
      const dz = (random() - 0.5) * 30
      const height = random() * 6
      for (const value of [plazaGateCameraHeight(x, z, dx, dz, height), festivalGateCameraHeight(x, z, dx, dz, height)]) {
        expect(Number.isFinite(value)).toBe(true)
        expect(value).toBeGreaterThanOrEqual(Math.min(height, 2.15) - 1e-9)
        expect(value).toBeLessThanOrEqual(height + 1e-9)
      }
    }
    expect(plazaGateCameraHeight(0, 20, 0, 10, 4)).toBeCloseTo(2.15, 9)

    for (let sample = 0; sample < 500; sample++) {
      const current = (random() - 0.5) * 20
      const target = (random() - 0.5) * 20
      const rate = (random() - 0.5) * 4.8
      const dt = 1 + random() * 0.1
      const next = tripTurnRate(current, target, rate, dt)
      expect(Number.isFinite(next)).toBe(true)
      expect(Math.abs(next)).toBeLessThanOrEqual(2.4 + 1e-9)
    }
    expect(tripTurnRate(0.5, Math.PI / 2, 0, 0)).toBe(0)
    expect(tripTurnRate(0.5, 1, 0.3, -1)).toBeLessThan(-2.4)

    expect(stepCourtBreeze(2, 50, true)).toBe(2)
    expect(stepCourtBreeze(2, 50, false)).toBeCloseTo(2.05, 12)
    expect(stepCourtBreeze(2, -10, false)).toBe(2)
    expect(stepCourtBreeze(2, 5000, false)).toBeCloseTo(2.1, 12)
    expect(stepCourtBreeze(2, 10, false)).toBeGreaterThanOrEqual(2)
    for (let seconds = -50; seconds <= 50; seconds += 0.5) expect(Math.abs(courtCloudOffset(seconds))).toBeLessThanOrEqual(6)
    const bird: GullPose = { x: 0, y: 0, z: 0, yaw: 0, bank: 0 }
    for (let seed = 0; seed <= 10; seed++) {
      for (let seconds = 0; seconds <= 40; seconds += 2.5) {
        gullPose(bird, seed, seconds)
        expect(Number.isFinite(bird.x) && Number.isFinite(bird.y) && Number.isFinite(bird.z)).toBe(true)
        expect(bird.y).toBeGreaterThan(0)
        expect(bird.bank).toBeGreaterThanOrEqual(0.06 - 1e-9)
        expect(bird.bank).toBeLessThanOrEqual(0.3 + 1e-9)
      }
    }
    const butterfly = butterflyOffset(3, 1200)
    expect(Math.abs(butterfly.dx)).toBeLessThanOrEqual(0.55)
    expect(butterfly.dy).toBeGreaterThanOrEqual(0.32)
    expect(butterfly.dy).toBeLessThanOrEqual(0.64)
    expect(Math.abs(butterfly.dz)).toBeLessThanOrEqual(0.48)
    expect(Math.abs(butterfly.flap)).toBeLessThanOrEqual(0.65)
    expect(formatGateRecord(0)).toBe('BEST STREAK · NONE YET')
    expect(formatGateRecord(-3)).toBe('BEST STREAK · NONE YET')
    expect(formatGateRecord(14)).toBe('BEST STREAK ×14')
    expect(formatGateRecord(Infinity)).toBe('BEST STREAK ×Infinity')

    let previousFlight = -1
    let previousApproach = -1
    for (let step = 0; step <= 20; step++) {
      const t = step / 20
      const flight = flightDistance(t, 0.46)
      expect(flight).toBeGreaterThanOrEqual(previousFlight)
      expect(flight).toBeGreaterThanOrEqual(0)
      expect(flight).toBeLessThanOrEqual(1)
      previousFlight = flight
      const approach = approachDistance(t, 0.7, 0.62)
      expect(approach).toBeGreaterThanOrEqual(t - 1e-12)
      expect(approach).toBeGreaterThanOrEqual(previousApproach - 1e-12)
      previousApproach = approach
    }
    expect(flightDistance(0, 0.4)).toBe(0)
    expect(flightDistance(1, 0.4)).toBe(1)
    expect(approachDistance(0, 0.7, 0.5)).toBe(0)
    expect(approachDistance(0.9, 0.7, 0.5)).toBe(0.9)
    for (let age = -20; age <= 1000; age += 5) {
      const bounce = bounceHeight(age)
      expect(bounce).toBeGreaterThanOrEqual(0)
      expect(bounce).toBeLessThanOrEqual(0.13 + 1e-12)
      const wave = netWave(age)
      expect(Math.abs(wave)).toBeLessThanOrEqual(0.06 + 1e-12)
      if (age < 0 || age > 400) expect(wave).toBe(0)
    }
    for (let age = 0; age <= 190; age += 2) {
      const value = recoil(age)
      expect(Math.abs(value)).toBeLessThanOrEqual(0.21 + 1e-12)
    }
    expect(recoil(190)).toBe(0)
    for (const until of [-1000, 0, 35, 250, 10000]) for (const at of [-1000, 0, 1.5]) {
      const dip = readyDip(until, at)
      expect(dip).toBeGreaterThanOrEqual(0.09 - 1e-12)
      expect(dip).toBeLessThanOrEqual(0.96 + 1e-12)
    }
    for (let index = 0; index < 8; index++) {
      for (let seconds = 0; seconds <= 30; seconds += 0.25) {
        expect(Math.abs(buoyLift(seconds, index))).toBeLessThanOrEqual(0.11 + 1e-12)
        const leaf = leafProgress(seconds, index)
        expect(leaf).toBeGreaterThanOrEqual(0)
        expect(leaf).toBeLessThan(1)
      }
    }
  })
})

describe('implicit invariants — expanded walkmap and race terrain', () => {
  it('keeps every walkable rect, door and surface valid across the expanded city map (W12–W15)', () => {
    for (const rect of [...regions.open, ...solids.open]) {
      expect(Number.isFinite(rect.x0) && Number.isFinite(rect.x1) && Number.isFinite(rect.z0) && Number.isFinite(rect.z1)).toBe(true)
      expect(rect.x0).toBeLessThan(rect.x1)
      expect(rect.z0).toBeLessThan(rect.z1)
    }
    for (const enterable of cityEnterables) {
      const { interior, outer, doorway, walls } = enterable
      expect(interior.x0).toBeGreaterThan(outer.x0)
      expect(interior.x1).toBeLessThan(outer.x1)
      expect(interior.z0).toBeGreaterThan(outer.z0)
      expect(interior.z1).toBeLessThan(outer.z1)
      expect(inWalkable({ x: (interior.x0 + interior.x1) / 2, z: (interior.z0 + interior.z1) / 2 }, true)).toBe(true)
      const center = { x: (doorway.x0 + doorway.x1) / 2, z: (doorway.z0 + doorway.z1) / 2 }
      expect(constrain({ ...center }, true)).toEqual(center)
      expect(inWalkable(center, true)).toBe(true)
      for (const wall of walls) {
        expect(wall.x1 <= interior.x0 + 1e-9 || wall.x0 >= interior.x1 - 1e-9 || wall.z1 <= interior.z0 + 1e-9 || wall.z0 >= interior.z1 - 1e-9).toBe(true)
      }
    }
    expect(trackGroundHeight(ARENA.x, ARENA.z)).toBeCloseTo(ARENA.floorTop, 12)
    expect(trackTerrain.isWaterColumn(ARENA.x, ARENA.z)).toBe(false)
    expect(trackTerrain.distanceToLand(ARENA.x, ARENA.z)).toBe(0)
    expect(trackGroundHeight(-50, 20)).toBeGreaterThanOrEqual(0)
    expect(trackTerrain.distanceToLand(-50, 20)).toBe(0)
    const random = seeded(404)
    for (let sample = 0; sample < 500; sample++) {
      const x = -190 + random() * 260
      const z = -25 + random() * 140
      const ground = trackGroundHeight(x, z)
      expect(Number.isFinite(ground)).toBe(true)
      expect(trackTerrain.isWaterColumn(x, z)).toBe(ground < SEA_Y)
      const distance = trackTerrain.distanceToLand(x, z)
      expect(Number.isFinite(distance)).toBe(true)
      expect(distance).toBeGreaterThanOrEqual(0)
    }
    for (let x = -10; x <= 45; x += 1.25) for (let z = 20; z <= 45; z += 1.25) {
      const surface = walkSurfaceY(x, z)
      expect(surface).toBeGreaterThanOrEqual(0)
      expect(surface).toBeLessThanOrEqual(shipDeckY)
    }
    expect(onShipDeck(shipEntry)).toBe(true)
    expect(walkSurfaceY(shipEntry.x, shipEntry.z)).toBe(shipDeckY)
    let previous = walkSurfaceY(gangwayStartX, shipMooring.z)
    expect(previous).toBe(dockSurfaceY)
    for (let x = gangwayStartX; x <= shipDeck.x0; x += 0.05) {
      const surface = walkSurfaceY(x, shipMooring.z)
      expect(surface).toBeGreaterThanOrEqual(previous - 1e-12)
      expect(surface).toBeLessThanOrEqual(shipDeckY + 1e-12)
      previous = surface
    }
    expect(walkSurfaceY(shipDeck.x0, shipMooring.z)).toBe(shipDeckY)
  })

  it('counterexample: the expanded map still has teleport pockets whose projection ends inside an expanded obstacle (C6 class)', () => {
    const point = constrain({ x: -27.6, z: 17.17 }, true)
    expect(point.z).toBeCloseTo(25.45, 6)
    expect(insideSolid(point)).toBe(true)
    const random = seeded(1881)
    let trapped = 0
    for (let sample = 0; sample < 5000; sample++) {
      const input = { x: -185 + random() * 235, z: -20 + random() * 110 }
      const projected = constrain({ ...input }, true)
      if (insideSolid(projected)) trapped++
    }
    expect(trapped).toBeGreaterThan(0)
  })
})

describe('implicit invariants — generated rally feeds, quick play and line calls', () => {
  it('keeps every generated rally feed inside timing bounds, lane/depth domains and lesson windows (G10, R17–R18)', () => {
    for (const opponent of ['kiki', 'bruno'] as const) {
      for (const options of [{}, { quickPlaySeed: 918273 }] as const) {
        const match = makeRallyMatch(opponent, options)
        let lastFeedNumber = 0
        for (let stroke = 0; stroke < 120; stroke++) {
          const before = match.state
          if (before.phase !== 'incoming') throw new Error(`expected incoming, got ${before.phase}`)
          expect([-1, 0, 1]).toContain(before.receive)
          expect([-1.58, 0, 1.34]).toContain(receiveDepth(before))
          expect(before.feedNumber).toBeGreaterThan(lastFeedNumber)
          lastFeedNumber = before.feedNumber
          const feed = before.feed
          expect(Number.isFinite(feed.start) && Number.isFinite(feed.contact) && Number.isFinite(feed.originX) && Number.isFinite(feed.arc)).toBe(true)
          expect(feed.contact).toBeGreaterThanOrEqual(feed.start)
          const good = timingWindowFor(feed)
          const perfect = perfectWindowFor(feed)
          expect(good).toBeGreaterThan(0)
          expect(perfect).toBeGreaterThan(0)
          expect(perfect).toBeLessThanOrEqual(good)
          expect(good).toBeLessThan(missAt(feed) - feed.contact)
          if (before.feedNumber === 1) expect(feed.lessonWindow).toBe(255)
          if (before.feedNumber === 2) expect(feed.lessonWindow).toBe(225)
          if (before.feedNumber === 3) expect(feed.lessonWindow).toBe(205)
          const lane = receiveX(before.receive)
          const ret = match.swing(feed.contact, otherSide(before.cover), lane)
          if (ret.phase !== 'return') throw new Error(`rally ended at stroke ${stroke}`)
          const next = match.advance(ret.until, lane)
          if (next.phase !== 'incoming') throw new Error(`rally did not continue at stroke ${stroke}`)
        }
      }
    }
    for (let best = -5; best <= 15; best++) {
      const goal = quickPlayGoal(best)
      expect(goal).toBeGreaterThanOrEqual(4)
      expect(goal).toBeGreaterThan(best)
    }
  })

  it('marks line calls only near the baseline and inside exactly when within both court lines (R21)', () => {
    expect(baseline).toBe(6.68)
    expect(singlesSideline).toBe(2.58)
    for (const point of [
      { x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 6.0 }, { x: 0, y: 0, z: -7.2 }, { x: 0, y: 0, z: 6.2 }, { x: 0, y: 0, z: -7.15 },
    ]) expect(lineCallAt(point)).toBeUndefined()
    for (let z = -8; z <= 8; z += 0.2) {
      for (let x = -3; x <= 3; x += 0.25) {
        const call = lineCallAt({ x, y: 0, z })
        if (!call) continue
        expect(Math.abs(Math.abs(z) - baseline)).toBeLessThanOrEqual(0.46 + 1e-12)
        expect(call.end).toBe(z > 0 ? 'near' : 'far')
        expect(call.inside).toBe(Math.abs(z) <= baseline && Math.abs(x) <= singlesSideline)
      }
    }
    expect(lineCallAt({ x: 2.58, y: 0, z: 6.68 })).toEqual({ end: 'near', inside: true })
    expect(lineCallAt({ x: 2.59, y: 0, z: 6.68 })).toEqual({ end: 'near', inside: false })
    expect(lineCallAt({ x: 0, y: 0, z: 7.1 })).toEqual({ end: 'near', inside: false })
    expect(lineCallAt({ x: 0, y: 0, z: -6.68 })).toEqual({ end: 'far', inside: true })
  })
})
