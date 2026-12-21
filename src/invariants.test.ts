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
  ARENA, BEACH_RAMP, BEACH_RAMP_EMERGE_X, SEA_Y, arenaDistanceAt, arenaSurfaceAt, beachRampY, boostHeld, bankRoll,
  chaseCamY, countdownSeconds, driftLat, formatBestTime, formatRaceClock, grandPrixPath, nextEdgeStuck, offStreet,
  parseBestTime, pitchAt, pointAt, raceCamBack, raceCamHeight, raceFov, raceFovCap, raceFovKickMax, raceFovMax, racePrize,
  racePrizeFor, raceRecorded, raceReward, raceStickControls, rockBlocks, rockFreeAfterSplash, rockObstacles, rollAt,
  seaSurfaceAlpha, sectorAt, sectorCheckpoints, serializeBestTime, slopeFactor, startBeaconOffset, streetHalfWidth,
  trackLength, turnDelta,
} from './grandPrix'
import type { TrackPoint } from './grandPrix'
import {
  advanceQuest, beatFinished, beatTap, buyItem, canAfford, claimStampReward, collectStamp, createWallet,
  currentQuestStep, earn, fishRingProgress, fishZone, groceryItems, hasStamp, harvestAllowed, harvestCooldownMs,
  itemName, localDay, newQuest, newStampBook, npcLine, onboardedStorageKey, parseStampBook, questChipText,
  questProgress, questSteps, randomWish, readOnboardStep, resetQuestIfNewDay, serializeStampBook, smashTap, spend,
  stageBeats, stageMaxReward, stampIds, stampRewardXu, stampsComplete, stampsStorageKey, vegetableReward, walletDelta,
} from './cityGame'
import type { NpcId } from './cityGame'
import { cityMapDistance, cityMapGroups, cityMapRows, questMarks, questTargetStop, walkPastStops } from './cityMap'
import { activityStops, cityStopHasAction, npcStops, shopStops } from './cityStops'
import { bossCelebrationText, fishAudio, fishPersonality, fishWeight, grantsArcadeProgress } from './fishPersonality'
import {
  allowsHairAccessory, appearanceKey, availableStyles, changeGender, clearIncompatibleHairAccessory, colorPalettes,
  compatibleHair, defaults as appearanceDefaults, encodeAppearance, genders, normalizeAppearance, normalizePresenceLook,
  randomAppearance, readAppearance, selectClothingStyle, styleId, styles,
} from './characterAppearance'
import type { Appearance, ColorField, StyleField } from './characterAppearance'
import { applySteadyHands, BASE_RACE_SPEED, BELL_RANGE_M, BOOST_MULTIPLIER, CARVE_BOOST_MS, CARVE_ENGAGE_SEC,
  CARVE_LEVEL_SEC, CARVE_MIN_SPEED, CARVE_STEER_THRESHOLD, computeTopSpeed, createCarveState, decideBotItemUse,
  DRAFT_MULTIPLIER, DRAFT_REQUIRED_SEC, evaluatePushOff, extendBoostUntil, hitsTailwindStrip, inSeabedShortcut, inTrickZone,
  isCatchUpItem, isDraftingBehind, isInRumbleZone, isPushOffWindowOpen, lanternRows, nextRaceSeed, PACE_CLASS_MULTIPLIERS,
  PUSH_OFF_WINDOW, RACER_PROFILES, resolveChairContact, ROCK_SPEED_FACTOR, rollRaceItem, rubberBandFactor, RUMBLE_SPEED_FACTOR,
  seabedShortcutRange, stepCarve, stepDraft, stepEdgeRule, tailwindStrips, trickZones, wrappedDist, XU_SPEED_CAP,
} from './raceRules'
import {
  buyChairPart, CHAIR_PARTS, checkDailyChallenge, CUP_POINTS, createCupStandings, cupOverallPlace,
  cupPointsForPlace, dailyChallengeFor, defaultChairParts, defaultRacePrefs, defaultRaceProgress, FESTIVAL_CUP_RACES,
  GHOST_INTERVAL_SEC, isPaceUnlocked, isRaceExtraKey, parseChairParts, parseDailyState, parseGhostRun,
  parseRacePrefs, parseRaceProgress, recordCupRace, recordCupWin, sampleGhostAt, serializeChairParts,
  serializeDailyState, serializeGhostRun, serializeRacePrefs, serializeRaceProgress, toggleChairPart,
} from './raceModes'
import { fullscreenLabel, fullscreenMessage, fullscreenState } from './fullscreen'
import { requestedOverlays, shellChrome } from './shellUi'
import type { ShellState } from './shellUi'
import {
  arcadeEndText, arcadeStatusText, clubErrorText, copyFor, defaultLocale, localeLoaded, localeNames,
  localeStorageKey, locales, pvpServerErrorText, readLocale,
} from './i18n'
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
import { powerAvailable, powers, swimTime, takePower, usePower } from './fishingPowers.hot'
import { pondCount, pondStages, pondStars, precisionStars, pullCount, starTime } from './pond.hot'
import { fishLanded, finishTrip, objectives, readJournal, spots as journalSpots } from './fishingJournal'
import { gear, rodCells, rodIndex, rodProgress, rodRequirements, rods } from './fishingRods'
import {
  areaOf, areas, canPlay, nextAdventure, rewardStages, route as adventureRoute, stageNumber, visibleStars,
} from './adventure'
import { createFishingStore } from './fishingSave'
import { cityDoorwayAt, cityStops, cityZones, trackGroundHeight, trackTerrain } from './walkmap'
import type { CityStop } from './walkmap'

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



describe('implicit invariants — post-pin wheelchair race rules (src/raceRules.ts)', () => {
  it('keeps top speed inside its bounds, never stacks boost with kite or draft, and honours the stuck overrides (RR1)', () => {
    const random = seeded(0x7721)
    for (let i = 0; i < 500; i++) {
      const p = {
        slope: 0.6 + random() * 0.9,
        xuCount: random() * 40 - 5,
        paceClass: (['stroll', 'brisk', 'express'] as const)[Math.floor(random() * 3)],
        boosting: random() < 0.5,
        kiteTow: random() < 0.5,
        drafting: random() < 0.5,
        rumbleEdge: random() < 0.2,
        wobble: random() < 0.2,
      }
      const speed = computeTopSpeed(p)
      expect(speed).toBeGreaterThan(0)
      expect(speed).toBeLessThanOrEqual(BASE_RACE_SPEED * 1.5 * 1.1 * PACE_CLASS_MULTIPLIERS.express * BOOST_MULTIPLIER + 1e-9)
      expect(computeTopSpeed({ ...p, xuCount: 99 })).toBeGreaterThanOrEqual(speed - 1e-9)
      const plain = computeTopSpeed({ ...p, boosting: false, kiteTow: false, drafting: false, rumbleEdge: false, wobble: false })
      expect(computeTopSpeed({ ...p, boosting: true, kiteTow: true, drafting: true, rumbleEdge: false, wobble: false })).toBeCloseTo(plain * BOOST_MULTIPLIER, 9)
      expect(computeTopSpeed({ ...p, boosting: false, kiteTow: false, drafting: true, rumbleEdge: false, wobble: false })).toBeCloseTo(plain * DRAFT_MULTIPLIER, 9)
      expect(computeTopSpeed({ ...p, boosting: false, kiteTow: false, drafting: false, rumbleEdge: true, wobble: false })).toBeCloseTo(plain * RUMBLE_SPEED_FACTOR, 9)
      expect(computeTopSpeed({ ...p, boosting: false, kiteTow: false, drafting: false, rumbleEdge: false, wobble: true })).toBeCloseTo(plain * ROCK_SPEED_FACTOR, 9)
    }
    expect(computeTopSpeed({ slope: 1, xuCount: 0, classicStuck: true })).toBe(0)
    expect(computeTopSpeed({ slope: 1, xuCount: 0, classicStuck: true, boosting: true })).toBe(0)
    expect(computeTopSpeed({ slope: 1, xuCount: -4 })).toBeCloseTo(BASE_RACE_SPEED, 9)
    expect(computeTopSpeed({ slope: 1, xuCount: XU_SPEED_CAP })).toBeCloseTo(BASE_RACE_SPEED * 1.1, 9)
    expect(computeTopSpeed({ slope: 1, xuCount: 99 })).toBeCloseTo(BASE_RACE_SPEED * 1.1, 9)
    expect(computeTopSpeed({ slope: 1, xuCount: 0, paceClass: 'express' })).toBeCloseTo(BASE_RACE_SPEED * PACE_CLASS_MULTIPLIERS.express, 9)
    // Pin: a negative slope outside the 0.6..1.5 domain turns the speed negative.
    expect(computeTopSpeed({ slope: -1, xuCount: 0 })).toBeCloseTo(-BASE_RACE_SPEED, 9)
    expect(Number.isNaN(computeTopSpeed({ slope: Number.NaN, xuCount: 0 }))).toBe(true)
  })

  it('keeps boost deadlines inside [now, now + maxAhead], never shortens them and pins a NaN duration (RR2)', () => {
    const random = seeded(0x7722)
    for (let i = 0; i < 300; i++) {
      const now = random() * 100_000
      const current = random() < 0.4 ? now - random() * 2000 : now + random() * 8000
      const duration = random() * 6000 - 500
      const maxAhead = 4500
      const next = extendBoostUntil(current, now, duration, maxAhead)
      expect(next).toBeGreaterThanOrEqual(now - 1e-9)
      expect(next).toBeLessThanOrEqual(now + maxAhead + 1e-9)
      expect(extendBoostUntil(current, now, duration + 50, maxAhead)).toBeGreaterThanOrEqual(next - 1e-9)
      const once = extendBoostUntil(current, now, 1000, maxAhead)
      const twice = extendBoostUntil(once, now, 1000, maxAhead)
      expect(twice).toBeGreaterThanOrEqual(once)
      expect(twice).toBeLessThanOrEqual(now + maxAhead + 1e-9)
    }
    expect(extendBoostUntil(0, 1000, 1000)).toBe(2000)
    expect(extendBoostUntil(4000, 1000, 800)).toBe(4800)
    expect(extendBoostUntil(9000, 1000, 1000)).toBe(5500)
    expect(extendBoostUntil(1000, 1000, -500)).toBe(1000)
    expect(Number.isNaN(extendBoostUntil(0, 1000, Number.NaN))).toBe(true)
  })

  it('gives exactly one push-off outcome, matches the boost window and wobbles only on an early press (RR3)', () => {
    expect(PUSH_OFF_WINDOW.maxMs - PUSH_OFF_WINDOW.minMs).toBe(250)
    expect(isPushOffWindowOpen(PUSH_OFF_WINDOW.minMs)).toBe(true)
    expect(isPushOffWindowOpen(PUSH_OFF_WINDOW.maxMs)).toBe(true)
    expect(isPushOffWindowOpen(PUSH_OFF_WINDOW.minMs - 1)).toBe(false)
    expect(isPushOffWindowOpen(PUSH_OFF_WINDOW.maxMs + 1)).toBe(false)
    for (const remaining of [-Infinity, -1, 0, 0.5, 1, PUSH_OFF_WINDOW.minMs - 1, PUSH_OFF_WINDOW.minMs, 1500, PUSH_OFF_WINDOW.maxMs, PUSH_OFF_WINDOW.maxMs + 1, 3000, Infinity, Number.NaN]) {
      const outcome = evaluatePushOff(remaining)
      expect(['boost', 'wobble', 'none']).toContain(outcome)
      expect(outcome === 'boost').toBe(isPushOffWindowOpen(remaining))
      if (outcome === 'wobble') expect(remaining).toBeGreaterThan(PUSH_OFF_WINDOW.maxMs)
      if (outcome === 'boost') expect(remaining >= PUSH_OFF_WINDOW.minMs && remaining <= PUSH_OFF_WINDOW.maxMs).toBe(true)
    }
    expect(evaluatePushOff(Number.NaN)).toBe('none')
    expect(evaluatePushOff(Infinity)).toBe('none')
  })

  it('charges carve level by hold time, releases exactly CARVE_BOOST_MS[level] and cancels only a built charge (RR4)', () => {
    for (const level of [0, 1, 2, 3] as const) {
      const c = createCarveState()
      stepCarve(c, { steer: 0.8, speed: 9, dt: 0.5, onEdge: false, hitRock: false })
      expect(c.active).toBe(true)
      expect(c.level).toBe(0)
      expect(c.sign).toBe(1)
      if (level > 0) {
        stepCarve(c, { steer: 0.8, speed: 9, dt: CARVE_LEVEL_SEC[level - 1] + 1e-9, onEdge: false, hitRock: false })
        expect(c.level).toBe(level)
      }
      const release = stepCarve(c, { steer: 0, speed: 9, dt: 0.016, onEdge: false, hitRock: false })
      expect(release.releasedLevel).toBe(level)
      expect(release.boostMs).toBe(CARVE_BOOST_MS[level])
      expect(release.canceled).toBe(false)
      expect(c.active).toBe(false)
      expect(c.level).toBe(0)
      expect(c.chargeTime).toBe(0)
      expect(c.holdTime).toBe(0)
      expect(c.sign).toBe(0)
    }
    // Reaching a threshold exactly already grants that level; the levels never skip.
    const edge = createCarveState()
    stepCarve(edge, { steer: -0.8, speed: 9, dt: 0.4, onEdge: false, hitRock: false })
    expect(edge.active).toBe(true)
    expect(edge.level).toBe(0)
    for (const [index, level] of ([1, 2, 3] as const).entries()) {
      const from = index === 0 ? 0 : CARVE_LEVEL_SEC[index - 1]
      stepCarve(edge, { steer: -0.8, speed: 9, dt: CARVE_LEVEL_SEC[index] - from, onEdge: false, hitRock: false })
      expect(edge.level).toBe(level)
    }
    // Counter-steering releases the full charge and restarts the hold in the new direction.
    const flip = stepCarve(edge, { steer: 0.8, speed: 9, dt: 0.02, onEdge: false, hitRock: false })
    expect(flip.releasedLevel).toBe(3)
    expect(flip.boostMs).toBe(CARVE_BOOST_MS[3])
    expect(edge.sign).toBe(1)
    expect(edge.active).toBe(false)
    expect(edge.holdTime).toBe(0.02)
    // The 0.35 s engage gate: shorter steer bursts never activate.
    const gate = createCarveState()
    expect(stepCarve(gate, { steer: CARVE_STEER_THRESHOLD, speed: 9, dt: 0.1, onEdge: false, hitRock: false }).boostMs).toBe(0)
    expect(gate.active).toBe(false)
    expect(stepCarve(gate, { steer: CARVE_STEER_THRESHOLD, speed: 9, dt: CARVE_ENGAGE_SEC, onEdge: false, hitRock: false }).boostMs).toBe(0)
    expect(gate.active).toBe(true)
    // Hysteresis between the release and engage thresholds keeps the charge alive.
    const hold = createCarveState()
    stepCarve(hold, { steer: 0.9, speed: 9, dt: 0.4, onEdge: false, hitRock: false })
    expect(hold.active).toBe(true)
    stepCarve(hold, { steer: 0.9, speed: 9, dt: CARVE_LEVEL_SEC[0] + 1e-9, onEdge: false, hitRock: false })
    expect(hold.level).toBe(1)
    expect(stepCarve(hold, { steer: 0.5, speed: 9, dt: 0.1, onEdge: false, hitRock: false })).toEqual({ boostMs: 0, releasedLevel: 0, canceled: false })
    expect(hold.active).toBe(true)
    expect(hold.level).toBe(1)
    // Cancellation on an edge, a rock, slow speed or steady hands keeps no boost.
    for (const input of [
      { steer: 0.8, speed: 9, dt: 0.02, onEdge: true, hitRock: false },
      { steer: 0.8, speed: 9, dt: 0.02, onEdge: false, hitRock: true },
      { steer: 0.8, speed: CARVE_MIN_SPEED, dt: 0.02, onEdge: false, hitRock: false },
      { steer: 0.8, speed: 9, dt: 0.02, onEdge: false, hitRock: false, steadyHands: true },
    ]) {
      const c = createCarveState()
      stepCarve(c, { steer: 0.8, speed: 9, dt: 0.4, onEdge: false, hitRock: false })
      stepCarve(c, { steer: 0.8, speed: 9, dt: 0.7, onEdge: false, hitRock: false })
      expect(c.level).toBe(1)
      expect(stepCarve(c, input)).toEqual({ boostMs: 0, releasedLevel: 0, canceled: true })
      expect(c.active).toBe(false)
      expect(c.level).toBe(0)
    }
    // Pin: dt is assumed non-negative; a negative step rewinds charge and hold.
    const rewind = createCarveState()
    stepCarve(rewind, { steer: 0.8, speed: 9, dt: 0.4, onEdge: false, hitRock: false })
    stepCarve(rewind, { steer: 0.8, speed: 9, dt: CARVE_LEVEL_SEC[0], onEdge: false, hitRock: false })
    expect(rewind.level).toBe(1)
    stepCarve(rewind, { steer: 0.8, speed: 9, dt: -1, onEdge: false, hitRock: false })
    expect(rewind.chargeTime).toBeLessThan(0)
    expect(rewind.level).toBe(0)
  })

  it('keeps the soft edge rolling, locks classic edges only at the kerb and wraps signed distances inside ±half a lap (RR5–RR6)', () => {
    for (let lat = -3; lat <= 3; lat += 0.1) {
      for (const steer of [-1, -0.3, 0, 0.3, 1]) {
        const soft = stepEdgeRule(lat, steer, false, false)
        expect(soft.stuck).toBe(false)
        expect(soft.rumble).toBe(isInRumbleZone(lat))
        const classic = stepEdgeRule(lat, steer, true, false)
        expect(classic.stuck).toBe(nextEdgeStuck(lat, steer, false))
        expect(classic.rumble).toBe(!classic.stuck && isInRumbleZone(lat))
        expect(classic.stuck && classic.rumble).toBe(false)
        if (classic.stuck) expect(Math.abs(lat)).toBeGreaterThanOrEqual(streetHalfWidth - 1e-6)
      }
    }
    expect(isInRumbleZone(streetHalfWidth)).toBe(true)
    expect(isInRumbleZone(streetHalfWidth - 0.45)).toBe(false)
    expect(isInRumbleZone(-streetHalfWidth)).toBe(isInRumbleZone(streetHalfWidth))
    expect(isInRumbleZone(0)).toBe(false)
    for (const lapLength of [12, 100, 749.27]) {
      for (const [a, b] of [[0, 0], [1, 2], [lapLength - 1, 1], [-5, 7], [100, -100]]) {
        const d = wrappedDist(a, b, lapLength)
        expect(d).toBeGreaterThanOrEqual(-lapLength / 2 - 1e-9)
        expect(d).toBeLessThan(lapLength / 2 + 1e-9)
        expect(wrappedDist(a + lapLength, b, lapLength)).toBeCloseTo(d, 6)
        expect(wrappedDist(b, a, lapLength)).toBeCloseTo(-d, 6)
      }
    }
    expect(wrappedDist(0, 0, 100)).toBe(0)
    expect(wrappedDist(100, 0, 100)).toBe(0)
    // Pin: a zero lap length has no shortest wrap.
    expect(Number.isNaN(wrappedDist(1, 2, 0))).toBe(true)
  })

  it('pulls steady hands inside the street and away from rocks without overshooting (RR7)', () => {
    const length = trackLength(grandPrixPath)
    const rocks = rockObstacles(grandPrixPath)
    const random = seeded(0x7727)
    for (let i = 0; i < 300; i++) {
      const lat = (random() - 0.5) * 6
      const s = random() * length
      const dt = random() * 0.1
      const next = applySteadyHands(lat, s, rocks, length, dt)
      expect(next).toBeGreaterThanOrEqual(-streetHalfWidth - 1e-9)
      expect(next).toBeLessThanOrEqual(streetHalfWidth + 1e-9)
      expect(Math.abs(next)).toBeLessThanOrEqual(Math.max(Math.abs(lat), streetHalfWidth - 0.55) + 1e-9)
    }
    expect(applySteadyHands(0.7, 0, [], length, 0)).toBe(0.7)
    expect(applySteadyHands(0.7, 0, rocks, length, 0)).toBe(0.7)
    expect(applySteadyHands(3, 0, [], length, 0)).toBe(streetHalfWidth)
    expect(applySteadyHands(2.2, 0, [], length, 0.1)).toBeLessThan(2.2)
    expect(applySteadyHands(-2.2, 0, [], length, 0.1)).toBeGreaterThan(-2.2)
    const rock = rocks[0]
    const cleared = applySteadyHands(rock.lat, rock.s - 3, rocks, length, 1)
    expect(Math.abs(cleared - rock.lat)).toBeGreaterThan(0.9)
  })

  it('places every tailwind strip, trick zone, lantern row and the seabed shortcut in order inside one lap (RR8)', () => {
    const length = trackLength(grandPrixPath)
    const strips = tailwindStrips(grandPrixPath)
    const zones = trickZones(grandPrixPath)
    const rows = lanternRows(grandPrixPath)
    const shortcut = seabedShortcutRange(grandPrixPath)
    expect(strips).toHaveLength(3)
    expect(zones).toHaveLength(5)
    expect(rows).toHaveLength(4)
    for (const strip of strips) {
      expect(strip.s).toBeGreaterThan(0)
      expect(strip.s).toBeLessThan(length)
      expect(strip.halfLen).toBeGreaterThan(0)
      expect(strip.halfWidth).toBeGreaterThan(0)
      expect(strip.halfWidth).toBeLessThan(streetHalfWidth)
      expect(hitsTailwindStrip(strip.s, strip.lat, strips, length)).toBe(strips.indexOf(strip))
      expect(hitsTailwindStrip(strip.s, strip.lat + strip.halfWidth + 0.05, strips, length)).toBe(-1)
      expect(hitsTailwindStrip(strip.s + strip.halfLen + 0.05, strip.lat, strips, length)).toBe(-1)
      expect(hitsTailwindStrip(strip.s + length, strip.lat, strips, length)).toBe(strips.indexOf(strip))
    }
    for (let i = 1; i < strips.length; i++) {
      expect(wrappedDist(strips[i].s, strips[i - 1].s, length)).toBeGreaterThan(strips[i].halfLen + strips[i - 1].halfLen)
    }
    for (let i = 0; i < zones.length; i++) {
      const zone = zones[i]
      expect(zone.s).toBeGreaterThan(0)
      expect(zone.s).toBeLessThan(length)
      expect(zone.halfLen).toBeGreaterThan(0)
      expect(['crest', 'splash']).toContain(zone.label)
      expect(inTrickZone(zone.s, zones, length)).toBe(i)
      expect(inTrickZone(zone.s + length, zones, length)).toBe(i)
      const outside = zone.s + zone.halfLen + 0.01
      const expected = zones.findIndex((z) => Math.abs(wrappedDist(outside, z.s, length)) <= z.halfLen)
      expect(inTrickZone(outside, zones, length)).toBe(expected)
      if (i > 0) expect(zone.s).toBeGreaterThan(zones[i - 1].s)
    }
    expect(inTrickZone(-1, [], length)).toBe(-1)
    for (const row of rows) {
      expect(row.s).toBeGreaterThan(0)
      expect(row.s).toBeLessThan(length)
      for (const lat of row.lats) expect(Math.abs(lat)).toBeLessThan(streetHalfWidth)
      for (let i = 1; i < row.lats.length; i++) expect(row.lats[i]).toBeGreaterThan(row.lats[i - 1])
    }
    expect(shortcut.startS).toBeGreaterThan(0)
    expect(shortcut.startS).toBeLessThan(shortcut.endS)
    expect(shortcut.endS).toBeLessThan(length)
    expect(shortcut.minLat).toBeGreaterThan(0)
    const mid = (shortcut.startS + shortcut.endS) / 2
    expect(inSeabedShortcut(mid, shortcut.minLat, true, shortcut)).toBe(true)
    expect(inSeabedShortcut(mid, shortcut.minLat - 0.01, true, shortcut)).toBe(false)
    expect(inSeabedShortcut(mid, shortcut.minLat, false, shortcut)).toBe(false)
    expect(inSeabedShortcut(shortcut.startS - 0.01, shortcut.minLat, true, shortcut)).toBe(false)
    expect(inSeabedShortcut(shortcut.endS + 0.01, shortcut.minLat, true, shortcut)).toBe(false)
  })

  it('keeps rivals, drafting, contact and item rolls deterministic and inside their contracts (RR9–RR12)', () => {
    expect(RACER_PROFILES).toHaveLength(6)
    expect(RACER_PROFILES.map((r) => r.index)).toEqual([0, 1, 2, 3, 4, 5])
    expect(new Set(RACER_PROFILES.map((r) => r.id)).size).toBe(6)
    expect(new Set(RACER_PROFILES.map((r) => r.number)).size).toBe(6)
    for (const p of RACER_PROFILES) {
      expect(p.baseSpeed).toBeGreaterThan(0)
      expect(Math.abs(p.preferredLat)).toBeLessThan(streetHalfWidth)
      expect(p.weight).toBeGreaterThan(0)
    }
    for (const gap of [-100, -25.0001, -25, -1, 0, 1, 25, 25.0001, 100]) {
      const factor = rubberBandFactor(gap, 0)
      expect([0.96, 1, 1.04]).toContain(factor)
      if (gap > 25) expect(factor).toBe(0.96)
      if (gap < -25) expect(factor).toBe(1.04)
      expect(rubberBandFactor(-gap, 0)).toBeCloseTo(factor === 1 ? 1 : 2 - factor, 9)
    }
    expect(rubberBandFactor(Number.NaN, 0)).toBe(1)

    const pack = [{ total: 0, lat: 0 }, { total: 4, lat: 0.2 }]
    expect(isDraftingBehind(0, 0, pack, 0)).toBe(true)
    expect(isDraftingBehind(0, 0, [{ total: 0, lat: 0 }, { total: 1.4, lat: 0 }], 0)).toBe(false)
    expect(isDraftingBehind(0, 0, [{ total: 0, lat: 0 }, { total: 8.1, lat: 0 }], 0)).toBe(false)
    expect(isDraftingBehind(0, 0, [{ total: 0, lat: 0 }, { total: 4, lat: 0.8 }], 0)).toBe(false)
    expect(isDraftingBehind(0, 0, [{ total: 0, lat: 0 }], 0)).toBe(false)
    expect(stepDraft(0, false, 0.25)).toEqual({ nextTimer: 0, triggered: false })
    expect(stepDraft(1, false, 0.25)).toEqual({ nextTimer: 0.625, triggered: false })
    let timer = 0
    let triggeredAt = 0
    for (let i = 1; i <= 5; i++) {
      const step = stepDraft(timer, true, 0.25)
      timer = step.nextTimer
      if (step.triggered) triggeredAt = i
    }
    expect(triggeredAt).toBe(5)
    expect(timer).toBe(0)
    expect(DRAFT_REQUIRED_SEC).toBe(1.2)
    expect(stepDraft(DRAFT_REQUIRED_SEC, true, 0)).toEqual({ nextTimer: 0, triggered: true })
    // Pin: a NaN timer never reaches the threshold again.
    expect(stepDraft(Number.NaN, true, 0.1).nextTimer).toBeNaN()

    const random = seeded(0x7729)
    for (let trial = 0; trial < 100; trial++) {
      const chairs = Array.from({ length: 2 + Math.floor(random() * 4) }, () => ({
        total: random() * 30,
        lat: (random() - 0.5) * 4.8,
        speed: random() * 12,
        weight: 0.5 + random() * 1.5,
      }))
      const before = chairs.map((c) => ({ total: c.total, speed: c.speed }))
      resolveChairContact(chairs)
      for (let i = 0; i < chairs.length; i++) {
        expect(chairs[i].total).toBe(before[i].total)
        expect(chairs[i].speed).toBe(before[i].speed)
        expect(chairs[i].lat).toBeGreaterThanOrEqual(-streetHalfWidth - 1e-9)
        expect(chairs[i].lat).toBeLessThanOrEqual(streetHalfWidth + 1e-9)
      }
    }
    const equal = [{ total: 40, lat: 0, speed: 9, weight: 1 }, { total: 40.4, lat: 0, speed: 9.5, weight: 1 }]
    const speeds = equal.map((c) => c.speed)
    expect(resolveChairContact(equal)).toBe(true)
    expect(Math.abs(equal[0].lat - equal[1].lat)).toBeGreaterThan(0.25)
    expect(equal.map((c) => c.speed)).toEqual(speeds)
    expect(equal[0].lat + equal[1].lat).toBeCloseTo(0, 9)
    expect(resolveChairContact([{ total: 0, lat: 0, speed: 9 }, { total: 5, lat: 0, speed: 9 }])).toBe(false)
    // Pin: one pass does not separate a three-chair pile-up.
    const pile = [0, 0, 0].map(() => ({ total: 0, lat: 0, speed: 9, weight: 1 }))
    expect(resolveChairContact(pile)).toBe(true)
    expect(Math.abs(pile[0].lat - pile[1].lat)).toBeLessThan(0.7)

    expect(Number.isInteger(nextRaceSeed(0))).toBe(true)
    expect(nextRaceSeed(0) >>> 0).toBe(nextRaceSeed(0))
    const seeds = new Set<number>()
    let seed = 0
    for (let i = 0; i < 500; i++) {
      seeds.add(seed)
      seed = nextRaceSeed(seed)
    }
    expect(seeds.size).toBe(500)

    const items = new Set<string>()
    seed = 0x1234
    for (let i = 0; i < 300; i++) {
      const place = 1 + Math.floor(random() * 6)
      const lap = random() < 0.2 ? 0.85 + random() * 0.15 : random() * 0.85
      const rolled = rollRaceItem(seed, place, 6, lap)
      expect(rolled.nextSeed).toBe(nextRaceSeed(seed))
      expect(['thermos', 'thermos3', 'shuttlecock', 'mangoPeel', 'kiteTow', 'bicycleBell', 'xuPouch']).toContain(rolled.item)
      if (place === 1) expect(isCatchUpItem(rolled.item)).toBe(rolled.item === 'thermos')
      if (place === 1) expect(rolled.item).not.toBe('kiteTow')
      if (lap >= 0.85) expect(rolled.item).not.toBe('kiteTow')
      items.add(rolled.item)
      seed = rolled.nextSeed
    }
    expect(items.size).toBeGreaterThan(5)
    let lastCatchUp = 0
    let midCatchUp = 0
    let rolls = 0
    seed = 0x5511
    for (let i = 0; i < 2000; i++) {
      const last = rollRaceItem(seed, 6, 6, 0.4)
      seed = last.nextSeed
      if (isCatchUpItem(last.item)) lastCatchUp++
      const mid = rollRaceItem(seed, 3 + (i % 3), 6, 0.4)
      seed = mid.nextSeed
      if (isCatchUpItem(mid.item)) midCatchUp++
      rolls++
    }
    expect(lastCatchUp / rolls).toBeGreaterThan(0.75)
    expect(midCatchUp / rolls).toBeGreaterThan(0.55)
    // Pin: a NaN place falls through to the 3rd–5th table.
    expect(rollRaceItem(1, Number.NaN, 6, 0.4).item).not.toBe('kiteTow')

    const botPack = [{ total: 50, lat: 0 }, { total: 44, lat: 0 }, { total: 48, lat: 0.1 }]
    expect(decideBotItemUse(null, 1, botPack, 750, false, false)).toBe(false)
    expect(decideBotItemUse('thermos', 1, botPack, 750, false, false)).toBe(false)
    expect(decideBotItemUse('thermos', 1, botPack, 750, false, true)).toBe(true)
    expect(decideBotItemUse('shuttlecock', 1, botPack, 750, false, false)).toBe(true)
    expect(decideBotItemUse('mangoPeel', 0, botPack, 750, false, false)).toBe(true)
    expect(decideBotItemUse('bicycleBell', 2, botPack, 750, false, false)).toBe(true)
    expect(decideBotItemUse('bicycleBell', 0, botPack, 750, true, false)).toBe(true)
    expect(decideBotItemUse('xuPouch', 9, botPack, 750, false, false)).toBe(false)
    expect(BELL_RANGE_M).toBe(4)
    expect(XU_SPEED_CAP).toBe(10)
  })
})



describe('implicit invariants — post-pin race modes and progress saves (src/raceModes.ts)', () => {
  it('clamps whole places into the 6-place table and pins a NaN place indexing the array (RM1)', () => {
    expect([...CUP_POINTS]).toEqual([10, 8, 6, 4, 3, 2])
    expect(CUP_POINTS).toHaveLength(6)
    expect(FESTIVAL_CUP_RACES).toHaveLength(3)
    expect(FESTIVAL_CUP_RACES.map((race) => race.index)).toEqual([0, 1, 2])
    expect(new Set(FESTIVAL_CUP_RACES.map((race) => race.variant)).size).toBe(3)
    for (const race of FESTIVAL_CUP_RACES) expect(race.laps).toBeGreaterThanOrEqual(1)
    for (let place = 1; place <= 6; place++) expect(cupPointsForPlace(place)).toBe(CUP_POINTS[place - 1])
    expect(cupPointsForPlace(0)).toBe(CUP_POINTS[0])
    expect(cupPointsForPlace(-7)).toBe(CUP_POINTS[0])
    expect(cupPointsForPlace(7)).toBe(CUP_POINTS[5])
    expect(cupPointsForPlace(2.9)).toBe(CUP_POINTS[1])
    expect(cupPointsForPlace(Infinity)).toBe(CUP_POINTS[5])
    expect(cupPointsForPlace(-Infinity)).toBe(CUP_POINTS[0])
    // Pin: NaN escapes the clamp and indexes the table with NaN.
    expect(cupPointsForPlace(Number.NaN)).toBeUndefined()
  })

  it('keeps cup standings additive and immutable, and pins an order that is not a permutation (RM2)', () => {
    const random = seeded(0x7723)
    for (let trial = 0; trial < 40; trial++) {
      let standings = createCupStandings(6)
      for (let race = 0; race < 3; race++) {
        const before = standings
        const snapshot = [...before.scores]
        const order = [0, 1, 2, 3, 4, 5]
        for (let i = order.length - 1; i > 0; i--) {
          const j = Math.floor(random() * (i + 1))
          ;[order[i], order[j]] = [order[j], order[i]]
        }
        const next = recordCupRace(standings, order)
        expect(standings.scores).toEqual(snapshot)
        expect(before.raceIndex).toBe(race)
        expect(next.raceIndex).toBe(race + 1)
        let gained = 0
        for (let i = 0; i < order.length; i++) {
          gained += CUP_POINTS[i]
          expect(next.scores[order[i]]).toBe(snapshot[order[i]] + CUP_POINTS[i])
        }
        expect(next.scores.reduce((a, b) => a + b, 0)).toBe(snapshot.reduce((a, b) => a + b, 0) + gained)
        expect(Math.max(...next.scores)).toBeLessThanOrEqual(30)
        expect(next.scores.every((score) => Number.isInteger(score) && score >= 0)).toBe(true)
        standings = next
      }
      expect(standings.raceIndex).toBe(3)
      expect(cupOverallPlace(standings.scores, 0)).toBeGreaterThanOrEqual(1)
      expect(cupOverallPlace(standings.scores, 0)).toBeLessThanOrEqual(6)
      let leader = 0
      for (let i = 0; i < 6; i++) if (standings.scores[i] > standings.scores[leader]) leader = i
      expect(cupOverallPlace(standings.scores, leader)).toBe(1)
      for (let i = 0; i < 6; i++) {
        for (let j = 0; j < 6; j++) {
          if (standings.scores[j] > standings.scores[i]) expect(cupOverallPlace(standings.scores, i)).toBeGreaterThanOrEqual(cupOverallPlace(standings.scores, j) + 1)
        }
      }
    }
    expect(createCupStandings(6)).toEqual({ raceIndex: 0, scores: [0, 0, 0, 0, 0, 0] })
    expect(cupOverallPlace([10, 10, 5], 0)).toBe(1)
    expect(cupOverallPlace([10, 12, 5], 0)).toBe(2)
    expect(cupOverallPlace([], 0)).toBe(1)
    // Pin: the engine trusts `order` as a permutation; a duplicated racer is paid for every place it takes.
    expect(recordCupRace(createCupStandings(3), [0, 0, 0]).scores).toEqual([24, 0, 0])
    // Pin: entries past the field are clamped to the last place and still pay that racer.
    expect(recordCupRace(createCupStandings(2), [1, 0, 0, 0, 0, 0, 0]).scores).toEqual([25, 10])
  })

  it('normalizes race progress to a canonical locked-first list and unlocks only the next pace class (RM3)', () => {
    expect(createCupStandings(6)).toEqual({ raceIndex: 0, scores: [0, 0, 0, 0, 0, 0] })
    expect(defaultRaceProgress()).toEqual({ unlocked: ['stroll', 'brisk'], cupWins: { stroll: 0, brisk: 0, express: 0 } })
    for (const raw of [null, undefined, '', '{bad', 'null', '{"unlocked":"express"}', '{"unlocked":[]}', '{"cupWins":{"brisk":-1}}']) {
      const p = parseRaceProgress(raw)
      expect(p.unlocked).toEqual(['stroll', 'brisk'])
      expect(isPaceUnlocked(p, 'stroll')).toBe(true)
      expect(isPaceUnlocked(p, 'brisk')).toBe(true)
      expect(isPaceUnlocked(p, 'express')).toBe(false)
      expect(p.cupWins).toEqual({ stroll: 0, brisk: 0, express: 0 })
    }
    expect(parseRaceProgress('{"unlocked":["express"],"cupWins":{"brisk":1}}').unlocked).toEqual(['stroll', 'brisk', 'express'])
    expect(parseRaceProgress('{"unlocked":["express"],"cupWins":{"brisk":0}}').unlocked).toEqual(['stroll', 'brisk', 'express'])
    expect(parseRaceProgress('{"unlocked":[],"cupWins":{"brisk":0,"stroll":4}}').unlocked).toEqual(['stroll', 'brisk'])
    expect(parseRaceProgress('{"unlocked":["brisk","stroll","brisk"],"cupWins":{"brisk":1.9,"express":-2,"stroll":3}}').cupWins).toEqual({ stroll: 3, brisk: 1, express: 0 })
    for (const pace of ['stroll', 'brisk', 'express'] as const) {
      const start = defaultRaceProgress()
      const won = recordCupWin(start, pace)
      expect(won.progress.cupWins[pace]).toBe(start.cupWins[pace] + 1)
      for (const c of start.unlocked) expect(won.progress.unlocked.includes(c)).toBe(true)
      if (won.unlockedClass) {
        expect(won.progress.unlocked.includes(won.unlockedClass)).toBe(true)
        expect(start.unlocked.includes(won.unlockedClass)).toBe(false)
      }
      expect(parseRaceProgress(serializeRaceProgress(won.progress))).toEqual(won.progress)
      expect(isPaceUnlocked(won.progress, pace)).toBe(won.progress.unlocked.includes(pace))
    }
    expect(recordCupWin({ unlocked: ['stroll'], cupWins: { stroll: 0, brisk: 0, express: 0 } }, 'stroll').unlockedClass).toBe('brisk')
    expect(recordCupWin(defaultRaceProgress(), 'stroll').unlockedClass).toBeNull()
    expect(recordCupWin({ unlocked: ['stroll', 'brisk'], cupWins: { stroll: 0, brisk: 0, express: 0 } }, 'brisk').unlockedClass).toBe('express')
    expect(recordCupWin({ unlocked: ['stroll', 'brisk', 'express'], cupWins: { stroll: 0, brisk: 0, express: 0 } }, 'brisk').unlockedClass).toBeNull()
    // Pin: recordCupRace keeps counting past the three-race cup.
    expect(recordCupRace({ raceIndex: 3, scores: [0, 0] }, [0, 1]).raceIndex).toBe(4)
  })

  it('parses every preference field strictly and pins a saved pace class the progress has not unlocked (RM4)', () => {
    expect(defaultRacePrefs()).toEqual({ paceClass: 'brisk', classicEdge: false, steadyHands: false, showGhost: true })
    expect(parseRacePrefs(null)).toEqual(defaultRacePrefs())
    expect(parseRacePrefs('not json')).toEqual(defaultRacePrefs())
    expect(parseRacePrefs('{"paceClass":"express","classicEdge":true,"steadyHands":1,"showGhost":false}')).toEqual({ paceClass: 'express', classicEdge: true, steadyHands: false, showGhost: false })
    expect(parseRacePrefs('{"paceClass":"fast"}').paceClass).toBe('brisk')
    expect(parseRacePrefs('{"showGhost":0}').showGhost).toBe(true)
    const valid = { paceClass: 'stroll' as const, classicEdge: true, steadyHands: true, showGhost: false }
    expect(parseRacePrefs(serializeRacePrefs(valid))).toEqual(valid)
    // Pin: the parser does not cross-check progression, so a saved/foreign
    // prefs value can select Express while it is still locked; the entry sheet
    // disables the pill but the race still starts with the saved class.
    const express = parseRacePrefs('{"paceClass":"express"}')
    expect(express.paceClass).toBe('express')
    expect(isPaceUnlocked(defaultRaceProgress(), express.paceClass)).toBe(false)
  })

  it('parses only positive finite ghost runs, interpolates as a convex blend and pins NaN, overshoot and short-rounding edges (RM5)', () => {
    const run = { seconds: 45.2, samples: [[0, 0], [0.9, 0.2], [1.8, 0.4], [2.7, 0]] as [number, number][] }
    expect(GHOST_INTERVAL_SEC).toBe(0.1)
    expect(parseGhostRun(null)).toBeNull()
    expect(parseGhostRun('corrupt')).toBeNull()
    expect(parseGhostRun('{"seconds":0,"samples":[[0,0]]}')).toBeNull()
    expect(parseGhostRun('{"seconds":-1,"samples":[[0,0]]}')).toBeNull()
    expect(parseGhostRun('{"seconds":1,"samples":[]}')).toBeNull()
    expect(parseGhostRun('{"seconds":1,"samples":[null]}')).toBeNull()
    expect(parseGhostRun('{"seconds":1,"samples":[[0,0],[1e999,1]]}')).toBeNull()
    expect(parseGhostRun('{"seconds":1e999,"samples":[[0,0]]}')).toBeNull()
    expect(parseGhostRun('{"seconds":1,"samples":[["bad",0]]}')).toBeNull()
    const parsed = parseGhostRun(serializeGhostRun(run))!
    expect(parsed).toEqual(run)
    expect(sampleGhostAt(null, 1)).toBeNull()
    expect(sampleGhostAt({ seconds: 1, samples: [] }, 1)).toBeNull()
    for (let i = 0; i < parsed.samples.length - 1; i++) {
      const [s0, l0] = parsed.samples[i]
      const [s1, l1] = parsed.samples[i + 1]
      for (const frac of [0, 0.25, 0.5, 0.99, 1]) {
        const sample = sampleGhostAt(parsed, (i + frac) * GHOST_INTERVAL_SEC)!
        expect(sample.s).toBeCloseTo(s0 + (s1 - s0) * frac, 9)
        expect(sample.lat).toBeCloseTo(l0 + (l1 - l0) * frac, 9)
        expect(sample.s).toBeGreaterThanOrEqual(Math.min(s0, s1) - 1e-9)
        expect(sample.s).toBeLessThanOrEqual(Math.max(s0, s1) + 1e-9)
      }
    }
    expect(sampleGhostAt(parsed, -5)).toEqual({ s: 0, lat: 0 })
    expect(sampleGhostAt(parsed, 99)).toEqual({ s: 2.7, lat: 0 })
    expect(sampleGhostAt(parsed, Infinity)).toEqual({ s: 2.7, lat: 0 })
    // Pin: a NaN elapsed time indexes the sample array with NaN and throws.
    expect(() => sampleGhostAt(parsed, Number.NaN)).toThrow(TypeError)
    // Pin: a run shorter than 0.05 s serializes its seconds as 0, which no longer parses.
    expect(serializeGhostRun({ seconds: 0.04, samples: [[0, 0]] })).toBe('{"seconds":0,"samples":[[0,0]]}')
    expect(parseGhostRun(serializeGhostRun({ seconds: 0.04, samples: [[0, 0]] }))).toBeNull()
    // Pin: sample entries are coerced with Number(), so nulls and numeric strings pass.
    expect(parseGhostRun('{"seconds":1,"samples":[[null,"1.5"]]}')).toEqual({ seconds: 1, samples: [[0, 1.5]] })
  })

  it('chooses a deterministic daily challenge and state, checks only the active day and pins an unknown id and damaged reward (RM6)', () => {
    for (const day of ['2026-12-19', '2026-12-20', '2027-01-01', 'x', '']) {
      const c = dailyChallengeFor(day)
      expect(c.day).toBe(day)
      expect(dailyChallengeFor(day)).toEqual(c)
      expect(['finish10Xu', 'pinkCarves3', 'podiumBrisk', 'trickClean']).toContain(c.id)
      expect(c.rewardXu).toBeGreaterThanOrEqual(20)
      expect(c.rewardXu).toBeLessThanOrEqual(25)
    }
    expect(parseDailyState('{"day":"2026-12-19","completed":true}', '2026-12-19')).toEqual({ day: '2026-12-19', completed: true })
    expect(parseDailyState('{"day":"2026-12-18","completed":true}', '2026-12-19')).toEqual({ day: '2026-12-19', completed: false })
    expect(parseDailyState('{"day":"2026-12-19","completed":1}', '2026-12-19').completed).toBe(false)
    expect(parseDailyState('bad', '2026-12-19')).toEqual({ day: '2026-12-19', completed: false })
    expect(parseDailyState(serializeDailyState({ day: '2026-12-19', completed: true }), '2026-12-19')).toEqual({ day: '2026-12-19', completed: true })
    expect(parseDailyState(serializeDailyState({ day: '2026-12-19', completed: true }), '2026-12-20')).toEqual({ day: '2026-12-20', completed: false })
    const telemetry = { place: 2, xuCount: 10, pinkCarves: 0, tricksLanded: 0, paceClass: 'brisk' as const }
    const challenge = { day: '2026-12-19', id: 'finish10Xu' as const, rewardXu: 25 }
    expect(checkDailyChallenge(challenge, telemetry)).toBe(true)
    expect(checkDailyChallenge(challenge, { ...telemetry, xuCount: 9 })).toBe(false)
    expect(checkDailyChallenge(challenge, { ...telemetry, aborted: true })).toBe(false)
    expect(checkDailyChallenge({ ...challenge, id: 'pinkCarves3' }, { ...telemetry, pinkCarves: 2 })).toBe(false)
    expect(checkDailyChallenge({ ...challenge, id: 'pinkCarves3' }, { ...telemetry, pinkCarves: 3 })).toBe(true)
    expect(checkDailyChallenge({ ...challenge, id: 'podiumBrisk' }, { ...telemetry, place: 3, paceClass: 'express' })).toBe(true)
    expect(checkDailyChallenge({ ...challenge, id: 'podiumBrisk' }, { ...telemetry, place: 3, paceClass: 'stroll' })).toBe(false)
    expect(checkDailyChallenge({ ...challenge, id: 'podiumBrisk' }, { ...telemetry, place: 4, paceClass: 'brisk' })).toBe(false)
    expect(checkDailyChallenge({ ...challenge, id: 'trickClean' }, { ...telemetry, tricksLanded: 3 })).toBe(true)
    expect(checkDailyChallenge({ ...challenge, id: 'trickClean' }, { ...telemetry, tricksLanded: 2 })).toBe(false)
    // Pin: an unknown id falls out of the switch as undefined despite the boolean type.
    expect(checkDailyChallenge({ ...challenge, id: 'unknown' as never }, telemetry)).toBeUndefined()
  })

  it('keeps chair parts valid, equipped inside owned, and pins buy-on-owned toggling and external order (RM7)', () => {
    expect(new Set(CHAIR_PARTS.map((p) => p.id)).size).toBe(CHAIR_PARTS.length)
    for (const part of CHAIR_PARTS) expect(part.price).toBeGreaterThan(0)
    for (const raw of [null, undefined, '', 'bad', '{"owned":"rimGold","equipped":[1]}', '{}']) expect(parseChairParts(raw)).toEqual(defaultChairParts())
    const parsed = parseChairParts('{"owned":["rimGold","fake","rimGold","bellBrass"],"equipped":["bellBrass","fake","bellBrass"]}')
    expect(parsed).toEqual({ owned: ['rimGold', 'bellBrass'], equipped: ['bellBrass'] })
    for (const id of parsed.owned) expect(CHAIR_PARTS.some((part) => part.id === id)).toBe(true)
    for (const id of parsed.equipped) expect(parsed.owned.includes(id)).toBe(true)
    expect(new Set(parsed.owned).size).toBe(parsed.owned.length)
    expect(new Set(parsed.equipped).size).toBe(parsed.equipped.length)
    expect(parseChairParts(serializeChairParts(parsed))).toEqual(parsed)
    let parts = defaultChairParts()
    expect(toggleChairPart(parts, 'rimGold')).toBe(parts)
    const bought = buyChairPart(parts, 'rimGold')
    expect(bought).toEqual({ owned: ['rimGold'], equipped: ['rimGold'] })
    expect(toggleChairPart(bought, 'rimGold')).toEqual({ owned: ['rimGold'], equipped: [] })
    expect(bought).toEqual({ owned: ['rimGold'], equipped: ['rimGold'] })
    expect(toggleChairPart(bought, 'rimGold').equipped).toEqual([])
    expect(toggleChairPart(toggleChairPart(bought, 'rimGold'), 'rimGold')).toEqual(bought)
    expect(parseChairParts(serializeChairParts(buyChairPart(bought, 'bellBrass')))).toEqual(buyChairPart(bought, 'bellBrass'))
    // Pin: buying an owned part toggles its equipment instead of being a no-op.
    expect(buyChairPart(bought, 'rimGold')).toEqual({ owned: ['rimGold'], equipped: [] })
    // Pin: toggle trusts its id argument and records an unknown equipment id.
    const forged = { owned: ['forged'], equipped: [] } as unknown as typeof parts
    expect(toggleChairPart(forged, 'forged' as never)).toEqual({ owned: ['forged'], equipped: ['forged'] })
    parts = bought
    expect(parts).toEqual({ owned: ['rimGold'], equipped: ['rimGold'] })
    for (const code of ['Space', 'KeyE', 'ShiftLeft', 'ShiftRight', 'KeyB', 'KeyR']) expect(isRaceExtraKey(code)).toBe(true)
    expect(isRaceExtraKey('KeyM')).toBe(false)
    expect(isRaceExtraKey('Escape')).toBe(false)
  })
})



describe('implicit invariants — post-pin lobby shell overlay arbitration (src/shellUi.ts)', () => {
  const flags = ['racePaused', 'raceResult', 'raceEntry', 'onboard', 'menu', 'arcade', 'wallet', 'stamps', 'club', 'pvp', 'courtMenu', 'nursing', 'fishing', 'shop', 'board'] as const
  const priority = ['racePause', 'raceResult', 'raceEntry', 'onboard', 'menu', 'arcade', 'wallet', 'stamps', 'club', 'pvp', 'court', 'nursing', 'fishing', 'shop', 'board']

  it('shows at most one overlay, always one that was requested, and hides every world control while it is up (SU1–SU2)', () => {
    const random = seeded(0x5101)
    for (let trial = 0; trial < 500; trial++) {
      const state: ShellState = { walking: random() < 0.8, raceRunning: random() < 0.3 }
      for (const flag of flags) state[flag] = random() < 0.35
      const requested = requestedOverlays(state)
      const chrome = shellChrome(state)
      expect(chrome.requested).toEqual(requested)
      expect(chrome.visible.length).toBeLessThanOrEqual(1)
      expect(chrome.visible).toEqual(chrome.overlay ? [chrome.overlay] : [])
      expect(chrome.overlay === null).toBe(requested.length === 0)
      expect(new Set(requested).size).toBe(requested.length)
      if (chrome.overlay !== null) expect(requested).toContain(chrome.overlay)
      for (let i = 1; i < requested.length; i++) {
        expect(priority.indexOf(requested[i - 1])).toBeLessThan(priority.indexOf(requested[i]))
      }
      for (const key of ['lobby', 'racing', 'joystick', 'wallet', 'menuButton', 'pill', 'roomChip', 'banner', 'toast', 'worldInput', 'raceHud'] as const) {
        if (chrome.overlay !== null) expect(chrome[key]).toBe(false)
      }
      expect(chrome.city).toBe(state.walking && !state.raceRunning)
      expect(chrome.racing).toBe(state.walking && state.raceRunning === true && chrome.overlay === null)
      if (chrome.overlay === null) {
        expect(chrome.lobby).toBe(state.walking && !state.raceRunning)
        expect(chrome.joystick).toBe(state.walking)
        expect(chrome.wallet).toBe(state.walking)
        expect(chrome.worldInput).toBe(state.walking)
        expect(chrome.pill).toBe(chrome.lobby)
        expect(chrome.menuButton).toBe(chrome.lobby)
        expect(chrome.roomChip).toBe(chrome.lobby)
        expect(chrome.banner).toBe(chrome.lobby)
        expect(chrome.toast).toBe(chrome.lobby)
        expect(chrome.raceHud).toBe(chrome.racing)
      }
    }
  })

  it('pins the shell counterexamples: the welcome wins over an open sheet, racing hides the result card, and overlays do not require walking (SU3)', () => {
    const both = shellChrome({ walking: true, onboard: true, menu: true, wallet: true })
    expect(both.requested).toEqual(['onboard', 'menu', 'wallet'])
    expect(both.overlay).toBe('onboard')
    expect(requestedOverlays({ walking: true, raceResult: true, raceRunning: true })).toEqual([])
    expect(shellChrome({ walking: true, raceResult: true, raceRunning: true }).overlay).toBeNull()
    expect(shellChrome({ walking: true, racePaused: true, raceResult: true, onboard: true }).overlay).toBe('racePause')
    expect(shellChrome({ walking: false, menu: true }).overlay).toBe('menu')
    expect(shellChrome({ walking: false, menu: true }).lobby).toBe(false)
    expect(shellChrome({ walking: true, pvp: true, courtMenu: true }).requested).toEqual(['pvp'])
    expect(shellChrome({ walking: true, raceRunning: true }).pill).toBe(false)
    expect(shellChrome({ walking: true, raceRunning: true }).joystick).toBe(true)
    expect(shellChrome({ walking: true, raceRunning: true }).wallet).toBe(true)
    expect(shellChrome({ walking: true, raceRunning: true }).raceHud).toBe(true)
    expect(shellChrome({ walking: true, raceRunning: true }).worldInput).toBe(true)
    expect(shellChrome({ walking: true, raceRunning: true, racePaused: true }).worldInput).toBe(false)
    expect(shellChrome({ walking: true, stamps: true, wallet: true }).overlay).toBe('wallet')
    expect(shellChrome({ walking: true, shop: true, board: true }).overlay).toBe('shop')
  })
})

describe('implicit invariants — post-pin fullscreen state machine (src/fullscreen.ts)', () => {
  it('decides supported, off, on and other from the real element and reports failures in both locales (FS1)', () => {
    const root = { id: 'root' }
    const video = { id: 'video' }
    const docs = [
      {}, { fullscreenEnabled: false }, { webkitFullscreenEnabled: false },
      { fullscreenEnabled: true }, { webkitFullscreenEnabled: true },
      { fullscreenEnabled: false, webkitFullscreenEnabled: true },
    ]
    for (const doc of docs) {
      for (const element of [undefined, null, root, video]) {
        for (const r of [root, null]) {
          const d = { ...doc, ...(element === undefined ? {} : { fullscreenElement: element }) }
          const state = fullscreenState(d, r)
          const supported = doc.fullscreenEnabled === true || doc.webkitFullscreenEnabled === true
          expect(['unsupported', 'off', 'on', 'other']).toContain(state)
          if (!supported) expect(state).toBe('unsupported')
          if (state === 'on') {
            expect(supported).toBe(true)
            expect(r).toBe(root)
            expect(element).toBe(root)
          }
          if (supported && (element === null || element === undefined)) expect(state).toBe('off')
          if (supported && element !== null && element !== undefined) expect(state).toBe(r === root && element === root ? 'on' : 'other')
          if (state === 'other') expect(element).not.toBeNull()
          if (state === 'on') expect(element).toBe(r)
        }
      }
    }
    expect(fullscreenState({ fullscreenEnabled: true, webkitFullscreenElement: root }, root)).toBe('on')
    expect(fullscreenState({ webkitFullscreenEnabled: true, fullscreenElement: root }, root)).toBe('on')
    for (const state of ['unsupported', 'off', 'on', 'other'] as const) {
      for (const text of [copyFor.en, copyFor.vi]) {
        expect(fullscreenLabel(state, text).length).toBeGreaterThan(0)
        expect(fullscreenMessage(state, false, text)).toBe(state === 'unsupported' ? text.settings.fullscreenUnavailableMessage : '')
        expect(fullscreenMessage(state, true, text).length).toBeGreaterThan(0)
      }
    }
    const en = copyFor.en
    const vi = copyFor.vi
    expect(fullscreenLabel('unsupported', en)).toBe(en.settings.fullscreenUnavailable)
    expect(fullscreenLabel('off', en)).toBe(en.settings.enterFullscreen)
    expect(fullscreenLabel('other', en)).toBe(en.settings.enterFullscreen)
    expect(fullscreenLabel('on', en)).toBe(en.settings.exitFullscreen)
    expect(fullscreenLabel('on', vi)).toBe(vi.settings.exitFullscreen)
    expect(fullscreenLabel('unsupported', vi)).toBe(vi.settings.fullscreenUnavailable)
    expect(fullscreenMessage('off', true, en)).toBe(en.settings.fullscreenBlockedMessage)
    expect(fullscreenMessage('on', true, vi)).toBe(vi.settings.fullscreenBlockedMessage)
    // Pin: the enabled flag outranks a live fullscreen element; a browser
    // without the flag while something is fullscreen reads as unsupported.
    expect(fullscreenState({ fullscreenEnabled: false, fullscreenElement: root }, root)).toBe('unsupported')
    // Pin: a null root can never be "on", even when the document is fullscreen.
    expect(fullscreenState({ fullscreenEnabled: true, fullscreenElement: root }, null)).toBe('other')
    // Pin: a refusal after fullscreen is already on still shows the blocked note.
    expect(fullscreenMessage('on', true, en)).toBe(en.settings.fullscreenBlockedMessage)
  })
})

describe('implicit invariants — post-pin city map and stop actions (src/cityMap.ts, src/cityStops.ts)', () => {
  it('lists every stop once by its own zone, measures rounded metres and marks a walk-past stop (CM1)', () => {
    const groups = cityMapGroups
    expect(groups.map((g) => g.id)).toEqual(['food', 'shop', 'play', 'nature', 'home', 'sport'])
    const listed = groups.flatMap((g) => g.stops)
    const everyStop = Object.keys(cityStops) as CityStop[]
    expect(listed).toHaveLength(everyStop.length)
    expect(new Set(listed).size).toBe(listed.length)
    expect([...listed].sort()).toEqual([...everyStop].sort())
    for (const group of groups) for (const stop of group.stops) expect(cityZones[stop]).toBe(group.id)
    expect(walkPastStops).toEqual(['khu-dan-cu'])
    const quest = newQuest('2026-12-19')
    const marks = questMarks(quest)
    const rows = cityMapRows({ x: -144, z: 28 }, quest)
    expect(rows.map((g) => g.id)).toEqual(groups.map((g) => g.id))
    expect(rows.flatMap((g) => g.rows)).toHaveLength(everyStop.length)
    for (const row of rows.flatMap((g) => g.rows)) {
      expect(row.zone).toBe(cityZones[row.stop])
      expect(row.x).toBe(cityStops[row.stop].x)
      expect(row.z).toBe(cityStops[row.stop].z)
      expect(Number.isInteger(row.distance)).toBe(true)
      expect(row.distance).toBeGreaterThanOrEqual(0)
      expect(row.mark).toBe(marks[row.stop])
      expect(row.walkPast).toBe(walkPastStops.includes(row.stop))
      expect(cityMapDistance({ x: row.x + 3, z: row.z + 4 }, row.stop)).toBe(5)
    }
    expect(cityMapDistance({ x: 0, z: 0 }, 'pho')).toBe(Math.round(Math.hypot(cityStops.pho.x, cityStops.pho.z)))
    expect(cityMapDistance({ x: cityStops.pho.x, z: cityStops.pho.z }, 'pho')).toBe(0)
    // Pin: rounding means every point within 0.5 m reads as 0 m away.
    expect(cityMapDistance({ x: cityStops.pho.x + 0.4, z: cityStops.pho.z }, 'pho')).toBe(0)
  })

  it('marks exactly the finished steps and the current stop, and pins the complete-but-not-done step 8 and a negative step (CM2)', () => {
    const places = questSteps.map((step) => step.place as CityStop)
    expect(new Set(places).size).toBe(questSteps.length)
    for (const place of places) expect(cityStops[place]).toBeDefined()
    for (let step = 0; step <= questSteps.length; step++) {
      for (const done of [false, true]) {
        const quest = { step, done, day: '2026-12-19' }
        const marks = questMarks(quest)
        const entries = Object.entries(marks) as [CityStop, 'done' | 'active'][]
        expect(entries.filter(([, mark]) => mark === 'done')).toHaveLength(Math.min(step, questSteps.length))
        const active = entries.filter(([, mark]) => mark === 'active')
        if (!done && step < questSteps.length) {
          expect(active).toEqual([[places[step], 'active']])
          expect(questTargetStop(quest)).toBe(places[step])
        } else expect(active).toEqual([])
        for (const [place, mark] of entries) {
          const index = places.indexOf(place)
          expect(index).toBeGreaterThanOrEqual(0)
          if (mark === 'done') expect(index).toBeLessThan(step)
          else expect(index).toBe(step)
        }
        if (done) expect(questTargetStop(quest)).toBeUndefined()
      }
    }
    const fresh = newQuest('2026-12-19')
    expect(questTargetStop(fresh)).toBe(places[0])
    for (let step = 0; step < questSteps.length; step++) expect(questTargetStop({ step, done: false, day: 'x' })).toBe(places[step])
    const finished = { step: questSteps.length, done: true, day: '2026-12-19' }
    expect(questTargetStop(finished)).toBeUndefined()
    // Pin: step 8 with done still false is unreachable through advanceQuest,
    // but the map marks all 8 done while the target pill points at the last stop.
    const malformed = { step: questSteps.length, done: false, day: '2026-12-19' }
    const malformedMarks = Object.values(questMarks(malformed))
    expect(malformedMarks).toHaveLength(questSteps.length)
    expect(malformedMarks.every((mark) => mark === 'done')).toBe(true)
    expect(questTargetStop(malformed)).toBe(places[places.length - 1])
    // Pin: a negative step marks nothing and has no target.
    const negative = { step: -1, done: false, day: '2026-12-19' }
    expect(questMarks(negative)).toEqual({})
    expect(questTargetStop(negative)).toBeUndefined()
  })

  it('gives the 20 shop, activity and NPC stops their own pill, plus the cemetery, and leaves exactly three stops to the App (CS1)', () => {
    const everyStop = Object.keys(cityStops) as CityStop[]
    // The cemetery owns its pill too: its actions only exist at the bowl, the
    // graves and the bridge-head lantern, so CityUi renders them there.
    const cemeteryStop: CityStop = 'nghia-trang'
    const listed = [...shopStops, ...activityStops, ...npcStops, cemeteryStop]
    expect(new Set(listed).size).toBe(listed.length)
    expect(listed).toHaveLength(21)
    for (const stop of listed) expect(cityStops[stop]).toBeDefined()
    for (const stop of everyStop) expect(cityStopHasAction(stop)).toBe(listed.includes(stop))
    expect(listed.filter((stop) => !cityStopHasAction(stop))).toEqual([])
    expect(everyStop.filter((stop) => !cityStopHasAction(stop)).sort()).toEqual(['khu-dan-cu', 'nursing', 'race'])
    expect(cityStopHasAction(null)).toBe(false)
    for (const stop of shopStops) expect(['food', 'shop']).toContain(cityZones[stop])
    for (const stop of activityStops) expect(['food', 'shop', 'play', 'nature', 'home', 'sport']).toContain(cityZones[stop])
    expect(listed.sort()).toEqual([...listed].sort())
    // Pin: the helper only checks the three lists; an unknown id cast to a stop reads as no action.
    expect(cityStopHasAction('unknown' as CityStop)).toBe(false)
  })
})



describe('implicit invariants — post-pin fish personality profiles (src/fishPersonality.ts)', () => {
  it('returns one bounded immutable profile per kind, reads caught or runaway when no fish is passed, and keeps boss stages specific (FP1–FP2)', () => {
    const kinds = ['minnow', 'puffer', 'gold', 'grouper', 'balloon', 'tuna', 'whale', 'shark', 'boot', 'can', 'tire', 'bomb', 'shield'] as const
    for (const kind of kinds) {
      const a = fishPersonality({ stage: 0 }, { kind })
      const b = fishPersonality({ stage: 0 }, { kind })
      expect(a).toBe(b)
      expect(a.weight).toBeGreaterThan(0)
      expect(a.weight).toBeLessThanOrEqual(1)
      expect(a.audioPitch).toBeGreaterThan(0)
      expect(a.audioPitch).toBeLessThanOrEqual(1.5)
      expect(['deep', 'bright', 'electric', 'metallic']).toContain(a.audioTimbre)
      expect(a.accent).toMatch(/^#[0-9a-f]{6}$/)
      expect(a.tug).toBeGreaterThan(0)
      expect(a.dive).toBeGreaterThan(0)
      expect(a.windup).toBeGreaterThan(0)
      expect(Number.isInteger(a.style)).toBe(true)
    }
    expect(fishPersonality({ stage: 0 }, null)).toBe(fishPersonality({ stage: 0 }, { kind: 'minnow' }))
    expect(fishPersonality({ stage: 0 })).toBe(fishPersonality({ stage: 0 }, null))
    const caughtFish = { kind: 'whale' as const, x: 0, y: 0, span: 0, speed: 0, offset: 0, direction: 1, readyAt: 0 }
    const runawayFish = { kind: 'minnow' as const, x: 0, y: 0, span: 0, speed: 0, offset: 0, direction: 1, readyAt: 0 }
    const run = { stage: 0, caught: caughtFish, runaway: runawayFish }
    expect(fishWeight(run)).toBe(fishPersonality(run, run.caught).weight)
    expect(fishWeight({ stage: 0, caught: null, runaway: null })).toBe(fishPersonality({ stage: 0 }, null).weight)
    const audio = fishAudio(run)
    expect(audio).toEqual({ weight: fishPersonality(run, run.caught).weight, pitch: fishPersonality(run, run.caught).audioPitch, timbre: fishPersonality(run, run.caught).audioTimbre })
    for (const stage of [4, 8, 12, 16, 20, 24, 28, 32, 36, 40, 44, 48, 52, 56, 60, 64, 68, 72, 76, 80, 84, 88, 92, 96, 100]) {
      for (const kind of ['grouper', 'tuna', 'shark'] as const) {
        const boss = fishPersonality({ stage }, { kind })
        expect(boss.weight).toBeGreaterThanOrEqual(0.58)
        expect(fishPersonality({ stage }, { kind })).toBe(boss)
        expect(fishPersonality({ stage: stage + 1 }, { kind })).toBe(fishPersonality({ stage: 0 }, { kind }))
      }
    }
    const koi = fishPersonality({ stage: 4 }, { kind: 'grouper' })
    expect(fishPersonality({ stage: 5 }, { kind: 'grouper' })).not.toBe(koi)
    expect(fishPersonality({ stage: 0 }, { kind: 'grouper' })).not.toBe(koi)
    // Pin: the stage lookup does not check the giant's kind; a shark at stage 4
    // reads the Giant Koi profile instead of the shark's own.
    expect(fishPersonality({ stage: 4 }, { kind: 'shark' })).toBe(koi)
    expect(fishPersonality({ stage: 0 }, { kind: 'shark' })).not.toBe(koi)
    // Pin: a non-giant fish on a boss stage keeps its own kind profile.
    expect(fishPersonality({ stage: 4 }, { kind: 'minnow' })).toBe(fishPersonality({ stage: 0 }, { kind: 'minnow' }))
    // Every adventure stage keeps its fish and gives each one a bounded profile.
    for (let stage = 1; stage <= pondStages.length; stage++) {
      const pond = pondRun(73129, { album: 0, motor: false }, stage)
      expect(pond.fish.length).toBeGreaterThan(0)
      expect(pond.limit).toBe(pondStages[stage - 1].seconds * 1000)
      for (const fish of pond.fish) {
        const profile = fishPersonality(pond, fish)
        expect(profile.weight).toBeGreaterThan(0)
        expect(profile.weight).toBeLessThanOrEqual(1)
        expect(fishPersonality(pond, fish)).toBe(profile)
      }
    }
    for (const stage of [101, 120]) {
      const pond = pondRun(10, { album: 0, motor: false }, stage)
      expect(pond.stage).toBe(stage)
      expect(pond.limit).toBe(pondStages[stage - 1].seconds * 1000)
    }
    expect(() => pondRun(10, { album: 0, motor: false }, pondStages.length + 1)).toThrow(RangeError)
    expect(() => pondRun(10, { album: 0, motor: false }, 0)).toThrow(RangeError)
  })

  it('grants Arcade progress only outside adventure stages and voyages, and formats the boss landing line (FP3)', () => {
    expect(grantsArcadeProgress({ stage: 0 })).toBe(true)
    for (const stage of [1, 2, 4, 59, 100]) expect(grantsArcadeProgress({ stage })).toBe(false)
    expect(grantsArcadeProgress({ stage: 0, voyage: {} as never })).toBe(false)
    expect(bossCelebrationText('Giant Koi')).toBe('Giant Koi · Landed!')
    expect(bossCelebrationText('River Beast')).toBe('River Beast · Landed!')
    expect(bossCelebrationText('River Beast')).not.toContain('cm')
    for (const stage of [4, 12]) {
      const pond = pondRun(10, { album: 0, motor: false }, stage)
      expect(grantsArcadeProgress(pond)).toBe(false)
      expect(pond.fish[0].kind).toBe(pondStages[stage - 1].boss)
      expect(fishPersonality(pond, pond.fish[0])).toBe(fishPersonality({ stage }, { kind: pond.fish[0].kind }))
    }
  })
})

describe('implicit invariants — post-pin character appearance rules (src/characterAppearance.ts)', () => {
  const styleIdsOf = (field: StyleField): readonly string[] => (styles[field] as readonly string[]).map(styleId)
  const colorHexesOf = (field: ColorField): readonly string[] => (colorPalettes[field] as readonly (readonly [string, string])[]).map(([, hex]) => hex)

  it('keeps the defaults, style ids and palettes valid, and normalizes anything malformed back to the defaults (CA1–CA2)', () => {
    expect(appearanceKey).toBe('badminton-arcade.character.v1')
    expect(genders).toEqual(['Male', 'Female'])
    expect(appearanceDefaults.version).toBe(1)
    expect(appearanceDefaults.original).toBe(true)
    expect(appearanceDefaults.gender).toBe('male')
    expect(normalizeAppearance(null)).toBe(appearanceDefaults)
    expect(normalizeAppearance(undefined)).toBe(appearanceDefaults)
    expect(normalizeAppearance({ ...appearanceDefaults, original: true, gender: 'female' })).toBe(appearanceDefaults)
    expect(normalizeAppearance({ ...appearanceDefaults, version: 2 })).toBe(appearanceDefaults)
    expect(normalizeAppearance({ ...appearanceDefaults, original: false, version: 2 })).toBe(appearanceDefaults)
    expect(readAppearance(null)).toBe(appearanceDefaults)
    expect(readAppearance('{"version":1,"original":false')).toBe(appearanceDefaults)
    expect(readAppearance('x'.repeat(1025))).toBe(appearanceDefaults)
    expect(readAppearance('null')).toBe(appearanceDefaults)
    for (const field of Object.keys(styles) as StyleField[]) {
      const ids = styleIdsOf(field)
      expect(new Set(ids).size).toBe(ids.length)
      expect(ids).toContain(appearanceDefaults[field])
    }
    for (const field of Object.keys(colorPalettes) as ColorField[]) {
      expect(colorHexesOf(field)).toContain(appearanceDefaults[field])
      expect(new Set(colorHexesOf(field)).size).toBe(colorHexesOf(field).length)
    }
    for (const gender of ['male', 'female'] as const) {
      for (const field of Object.keys(styles) as StyleField[]) {
        const available = availableStyles(field, gender).map(styleId)
        for (const id of available) expect(styleIdsOf(field)).toContain(id)
        if (field === 'dress') expect(available.length === 0).toBe(gender === 'male')
        expect(available).not.toContain('wrap-top')
      }
      expect(availableStyles('hair', gender).map(styleId)).toContain(compatibleHair('nonsense', gender))
    }
    const normalized = normalizeAppearance({
      version: 1, original: false, gender: 'female', eyes: 'wink', top: 'blouse', bottom: 'skirt',
      dress: 'summer-dress', hair: 'long', hairAccessory: 'ribbon', headwear: 'cap', hairColor: '#A55239',
      skin: '#nothex', freckles: true,
    })
    expect(normalized.original).toBe(false)
    expect(normalized.gender).toBe('female')
    expect(normalized.eyes).toBe('wink')
    expect(normalized.top).toBe('blouse')
    expect(normalized.bottom).toBe('skirt')
    expect(normalized.dress).toBe('summer-dress')
    expect(normalized.hair).toBe('long')
    expect(normalized.hairAccessory).toBe('none')
    expect(normalized.headwear).toBe('cap')
    expect(normalized.hairColor).toBe('#a55239')
    expect(normalized.skin).toBe(appearanceDefaults.skin)
    expect(normalized.freckles).toBe(true)
    expect(normalized.moustache).toBe(false)
    expect(normalizeAppearance({ version: 1, original: false, gender: 'male', bottom: 'skirt', top: 'blouse', dress: 'summer-dress', hair: 'bob' })).toMatchObject({
      gender: 'male', bottom: 'cargo-pants', top: 'varsity-jacket', dress: 'none', hair: 'short',
    })
    // Pin: an older look with a hidden top still normalizes and round-trips,
    // although the studio no longer offers that top in the option list.
    const hidden = normalizeAppearance({ version: 1, original: false, gender: 'female', top: 'cardigan' })
    expect(hidden.top).toBe('cardigan')
    expect(availableStyles('top', 'female').map(styleId)).not.toContain('cardigan')
    expect(normalizeAppearance(JSON.parse(JSON.stringify(hidden)))).toEqual(hidden)
  })

  it('keeps hair and hair accessories compatible with the gender, hair and headwear, and pins unknown accessories (CA3)', () => {
    for (const gender of ['male', 'female'] as const) {
      const male = gender === 'male'
      for (const id of [undefined, null, 3, 'curly', 'bald', 'bob', 'long', 'short', 'unknown']) {
        expect(availableStyles('hair', gender).map(styleId)).toContain(compatibleHair(id, gender))
      }
      expect(compatibleHair('curly', gender)).toBe(male ? 'short-curly' : 'long-curly')
      for (const hair of availableStyles('hair', gender).map(styleId)) {
        for (const headwear of styleIdsOf('headwear')) {
          for (const accessory of ['none', 'ribbon', 'hair-clip', 'earrings'] as const) {
            const allowed = allowsHairAccessory(accessory, { gender, hair, headwear })
            if (accessory === 'none') expect(allowed).toBe(true)
            else if (male) expect(allowed).toBe(false)
            else if ((accessory === 'ribbon' || accessory === 'hair-clip') && (hair === 'bald' || headwear !== 'none')) expect(allowed).toBe(false)
            else if (accessory === 'earrings' && headwear === 'headphones') expect(allowed).toBe(false)
            else expect(allowed).toBe(true)
            const look: Appearance = { ...appearanceDefaults, original: false, gender, hair, headwear, hairAccessory: accessory }
            const cleaned = clearIncompatibleHairAccessory(look)
            expect(cleaned.hairAccessory).toBe(allowed ? accessory : 'none')
            if (allowed) expect(cleaned).toBe(look)
          }
        }
      }
    }
    expect(allowsHairAccessory('crown', { gender: 'female', hair: 'long', headwear: 'none' })).toBe(false)
  })

  it('clears the dress when choosing clothes, changes gender to valid clothes and randomizes to self-normalizing looks (CA4–CA5)', () => {
    for (const gender of ['male', 'female'] as const) {
      for (const field of ['top', 'bottom'] as const) {
        for (const value of availableStyles(field, gender).map(styleId)) {
          const source: Appearance = { ...appearanceDefaults, original: false, gender, dress: gender === 'female' ? 'summer-dress' : 'none', hairAccessory: 'none' }
          const next = selectClothingStyle(source, field, value)
          expect(next[field]).toBe(value)
          expect(next.dress).toBe('none')
          expect(next.original).toBe(false)
          expect(next.gender).toBe(gender)
          expect(next.hairAccessory).toBe(source.hairAccessory)
          expect(next).not.toBe(source)
        }
      }
    }
    for (const from of ['male', 'female'] as const) {
      for (const to of ['male', 'female'] as const) {
        const female = from === 'female'
        const source: Appearance = {
          ...appearanceDefaults, original: false, gender: from,
          top: female ? 'blouse' : 'varsity-jacket', bottom: female ? 'skirt' : 'cargo-pants',
          shoes: female ? 'heels' : 'high-tops', dress: 'none', hair: female ? 'long' : 'short',
          hairAccessory: female ? 'earrings' : 'none', headwear: 'none',
        }
        const changed = changeGender(source, to)
        if (from === to) expect(changed).toBe(source)
        expect(changed.gender).toBe(to)
        expect(changed.original).toBe(false)
        for (const field of ['top', 'bottom', 'shoes'] as const) expect(availableStyles(field, to).map(styleId)).toContain(changed[field])
        expect(changed.dress).toBe('none')
        expect(availableStyles('hair', to).map(styleId)).toContain(changed.hair)
        expect(allowsHairAccessory(changed.hairAccessory, changed)).toBe(true)
      }
    }
    expect(changeGender(appearanceDefaults, 'male')).toBe(appearanceDefaults)
    expect(changeGender(appearanceDefaults, 'female')).toMatchObject({
      original: false, gender: 'female', top: 'badminton-jersey', bottom: 'skirt', shoes: 'strap-flats', hair: 'bob', hairAccessory: 'none',
    })
    expect(changeGender({ ...appearanceDefaults, original: false, gender: 'female', dress: 'summer-dress' }, 'male').dress).toBe('none')
    const random = seeded(0xca11)
    for (let i = 0; i < 200; i++) {
      const gender = random() < 0.5 ? 'male' : 'female'
      const look = randomAppearance(() => random(), gender)
      expect(look.original).toBe(false)
      expect(look.gender).toBe(gender)
      for (const field of Object.keys(styles) as StyleField[]) {
        expect(styleIdsOf(field)).toContain(look[field])
        if (field === 'dress' && gender === 'male') expect(look.dress).toBe('none')
      }
      expect(allowsHairAccessory(look.hairAccessory, look)).toBe(true)
      expect(normalizeAppearance(JSON.parse(JSON.stringify(look)))).toEqual(look)
      const encoded = encodeAppearance(look)!
      expect(encoded.length).toBeLessThanOrEqual(1024)
      expect(normalizePresenceLook(encoded)).toBe(encodeAppearance(normalizeAppearance(look)))
    }
    // Pin: randomAppearance trusts random() to stay below 1; 1 indexes past the palette.
    expect(() => randomAppearance(() => 1)).toThrow(TypeError)
    expect(randomAppearance(() => 0, 'female').gender).toBe('female')
  })

  it('round-trips a presence look as a bounded JSON string, restores the original on null, and pins non-string values (CA6)', () => {
    expect(encodeAppearance(appearanceDefaults)).toBeNull()
    expect(normalizePresenceLook(undefined)).toBeUndefined()
    expect(normalizePresenceLook(null)).toBeNull()
    expect(normalizePresenceLook(42)).toBeNull()
    expect(normalizePresenceLook({ version: 1, original: false })).toBeNull()
    expect(normalizePresenceLook(JSON.stringify({ version: 1, original: true }))).toBeNull()
    for (const len of [0, 1, 37, 200, 1024, 1025, 2000]) expect(normalizePresenceLook('x'.repeat(len))).toBeNull()
    const look: Appearance = {
      ...appearanceDefaults, original: false, gender: 'female', top: 'blouse', bottom: 'skirt', hair: 'long',
      hairAccessory: 'ribbon', headwear: 'none', freckles: true,
    }
    expect(normalizeAppearance(look)).toEqual(look)
    const encoded = encodeAppearance(look)!
    expect(typeof encoded).toBe('string')
    expect(encoded.length).toBeLessThanOrEqual(1024)
    expect(normalizePresenceLook(encoded)).toBe(encodeAppearance(normalizeAppearance(look)))
    expect(normalizePresenceLook(normalizePresenceLook(encoded))).toBe(normalizePresenceLook(encoded))
    expect(readAppearance(encoded)).toEqual(look)
    expect(readAppearance(encodeAppearance(appearanceDefaults))).toBe(appearanceDefaults)
    // The longest legal labels still fit the 1024-character presence bound.
    const longest: Appearance = {
      ...appearanceDefaults, original: false, gender: 'female', eyes: 'classic', mouth: 'neutral', eyebrows: 'straight',
      hair: 'long-straight', top: 'badminton-jersey', bottom: 'flared-trousers', shoes: 'sports-shoes',
      eyewear: 'sunglasses', headwear: 'sports-headband', dress: 'sports-dress', hairAccessory: 'hair-clip',
      skin: '#ffdec4', hairColor: '#b5b9c5', eyeColor: '#36252d', topColor: '#507d75', trimColor: '#e7a94e',
      dressColor: '#c45054', dressTrimColor: '#e7a94e', bottomColor: '#212b45', shoeColor: '#eee3cd',
      freckles: true, moustache: true, beard: true, backpack: true,
    }
    const longestJson = encodeAppearance(normalizeAppearance(longest))!
    expect(longestJson.length).toBeLessThanOrEqual(1024)
    expect(normalizePresenceLook(longestJson)).toBe(longestJson)
    // Pin: any non-string wire value wipes the look; there is no way to tell a corrupt field from null.
    expect(normalizePresenceLook('not json')).toBeNull()
    expect(normalizePresenceLook(true)).toBeNull()
  })
})



describe('implicit invariants — post-pin stamp book, onboarding and city copy (src/cityGame.ts)', () => {
  it('collects each of the 9 stamps once in canonical order and pays the full-book reward exactly once (CG14)', () => {
    expect(stampIds).toHaveLength(9)
    expect(new Set(stampIds).size).toBe(9)
    expect(stampRewardXu).toBe(50)
    expect(stampsStorageKey).toBe('badminton-arcade.stamps')
    let book = newStampBook()
    expect(book).toEqual({ collected: [], rewarded: false })
    expect(stampsComplete(book)).toBe(false)
    expect(claimStampReward(book)).toEqual({ book, xu: 0 })
    const random = seeded(0x57a3)
    const order = [...stampIds].sort(() => random() - 0.5)
    for (let i = 0; i < order.length; i++) {
      const res = collectStamp(book, order[i])
      expect(res.added).toBe(true)
      expect(res.book.collected).toEqual(stampIds.filter((id) => order.slice(0, i + 1).includes(id)))
      expect(res.book.collected).toHaveLength(i + 1)
      expect(new Set(res.book.collected).size).toBe(i + 1)
      expect(hasStamp(res.book, order[i])).toBe(true)
      expect(res.book.rewarded).toBe(false)
      expect(res.book).not.toBe(book)
      book = res.book
      expect(collectStamp(book, order[i])).toEqual({ book, added: false })
      expect(hasStamp(book, order[i])).toBe(true)
    }
    expect(stampsComplete(book)).toBe(true)
    const paid = claimStampReward(book)
    expect(paid.xu).toBe(stampRewardXu)
    expect(paid.book.rewarded).toBe(true)
    expect(paid.book.collected).toEqual(stampIds)
    expect(paid.book).not.toBe(book)
    expect(claimStampReward(paid.book)).toEqual({ book: paid.book, xu: 0 })
    expect(parseStampBook(serializeStampBook(paid.book))).toEqual(paid.book)
    expect(parseStampBook(null)).toEqual(newStampBook())
    expect(parseStampBook('bad')).toEqual(newStampBook())
    expect(parseStampBook('{"collected":["shop","shop","fake",1],"rewarded":1}')).toEqual({ collected: ['shop'], rewarded: false })
    expect(parseStampBook('{"collected":"shop"}')).toEqual(newStampBook())
    expect(parseStampBook('null')).toEqual(newStampBook())
    expect(serializeStampBook({ collected: ['wish', 'shop'], rewarded: true })).toBe('{"collected":["shop","wish"],"rewarded":true}')
    // Pin: collectStamp trusts its id and stores an unknown stamp; serialize drops it again.
    const forged = collectStamp(newStampBook(), 'forged' as never)
    expect(forged.added).toBe(true)
    expect(serializeStampBook(forged.book)).toBe('{"collected":[],"rewarded":false}')
    // Pin: a damaged save that claims the reward before the stamps are all
    // collected is kept as rewarded and never pays again once they are.
    const damaged = parseStampBook('{"collected":[],"rewarded":true}')
    expect(damaged).toEqual({ collected: [], rewarded: true })
    let repaired = damaged
    for (const id of stampIds) repaired = collectStamp(repaired, id).book
    expect(stampsComplete(repaired)).toBe(true)
    expect(claimStampReward(repaired).xu).toBe(0)
  })

  it('shows the welcome until the stored flag is exactly "1", and keeps every item name and quest chip localized (CG15–CG16)', () => {
    expect(onboardedStorageKey).toBe('badminton-arcade.onboarded')
    expect(readOnboardStep('1')).toBe('done')
    for (const raw of [null, undefined, '', '0', 'true', 'done', 'yes', ' 1']) expect(readOnboardStep(raw)).toBe('welcome')
    for (const text of [copyFor.en, copyFor.vi]) {
      for (const item of groceryItems) {
        expect(itemName(item, text)).toBe((text.city.items as Record<string, string>)[item.id])
        expect(itemName(item, text)).not.toBe('')
      }
      expect(itemName({ id: 'unknown-item', price: 1 }, text)).toBe('unknown-item')
    }
    expect(copyFor.vi.city.items['nuoc-cam']).not.toBe(copyFor.en.city.items['nuoc-cam'])
    for (let step = 0; step < questSteps.length; step++) {
      const state = { step, done: false, day: '2026-12-19' }
      expect(questChipText(state, copyFor.en)).toBe(copyFor.en.city.quests[questSteps[step].id])
      expect(questChipText(state, copyFor.vi)).toBe(copyFor.vi.city.quests[questSteps[step].id])
      expect(questChipText(state, copyFor.en)).not.toBe('')
    }
    expect(questChipText({ step: 8, done: true, day: 'x' }, copyFor.en)).toBe(copyFor.en.city.questDone)
    expect(questChipText({ step: 99, done: false, day: 'x' }, copyFor.en)).toBe(copyFor.en.city.questIdle)
    expect(questChipText({ step: 99, done: false, day: 'x' }, copyFor.vi)).toBe(copyFor.vi.city.questIdle)
  })

  it('keeps the timing ring within [0, 1], the smash and beat taps in their zone and the harvest cooldown inclusive (CG9–CG13 refresh)', () => {
    for (const [elapsed, duration] of [[0, 1600], [400, 1600], [880, 1600], [1280, 1600], [1600, 1600], [4000, 1600], [-50, 1600], [NaN, 1600]] as const) {
      const progress = fishRingProgress(elapsed, duration)
      if (Number.isNaN(elapsed)) expect(Number.isNaN(progress)).toBe(true)
      else {
        expect(progress).toBeGreaterThanOrEqual(0)
        expect(progress).toBeLessThanOrEqual(1)
      }
      if (!Number.isNaN(elapsed)) {
        const hit = smashTap(progress, 1, copyFor.en)
        expect(hit.hit).toBe(progress >= fishZone.start && progress <= fishZone.end)
        expect(hit.line.length).toBeGreaterThan(0)
        const beat = beatTap(progress, 0, 0, copyFor.en)
        expect(beat.hit).toBe(hit.hit)
        expect(beat.reward).toBe(beat.hit ? 1 : 0)
        expect(beat.line.length).toBeGreaterThan(0)
      }
    }
    expect(smashTap(fishZone.start, 0, copyFor.vi).hit).toBe(true)
    expect(smashTap(fishZone.end, 0, copyFor.vi).hit).toBe(true)
    expect(beatTap(fishZone.start, stageBeats, 0, copyFor.en)).toMatchObject({ hit: true, reward: 0 })
    expect(beatTap(fishZone.start, stageBeats - 1, 0, copyFor.en)).toMatchObject({ hit: true, reward: 1 })
    expect(beatFinished(3, copyFor.en)).toEqual({ total: 3, text: copyFor.en.city.beats(3, stageBeats) })
    expect(beatFinished(12, copyFor.en)).toEqual({ total: stageBeats, text: copyFor.en.city.beats(12, stageBeats) })
    expect(harvestCooldownMs).toBe(5000)
    expect(harvestAllowed(1000, 1000 + harvestCooldownMs)).toBe(true)
    expect(harvestAllowed(1000, 1000 + harvestCooldownMs - 1)).toBe(false)
    expect(harvestAllowed(1000, 500)).toBe(false)
    expect(vegetableReward).toBeGreaterThan(0)
    // Pin: non-finite seeds and turns index the text pool with NaN and return undefined.
    expect(npcLine('anh-ti', Number.NaN)).toBeUndefined()
    expect(randomWish(Number.NaN)).toBeUndefined()
  })
})



function copyShape(value: unknown, path = ''): string[] {
  if (typeof value === 'function') return [`${path}: function`]
  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') return [`${path}: ${typeof value}`]
  if (Array.isArray(value)) return [`${path}: array`, ...copyShape(value[0], `${path}[]`)]
  if (value && typeof value === 'object') {
    return Object.entries(value).flatMap(([key, child]) => copyShape(child, path ? `${path}.${key}` : key))
  }
  return [`${path}: ${typeof value}`]
}

describe('implicit invariants — post-pin locale copy and fallback (src/i18n.ts)', () => {
  it('falls back to English for any locale other than "vi" and keeps the same keys in both dictionaries (LO1)', () => {
    expect(readLocale('vi')).toBe('vi')
    for (const raw of [null, undefined, '', 'en', 'VI', 'vi-VN', 'fr']) expect(readLocale(raw)).toBe('en')
    expect(locales).toEqual(['en', 'vi'])
    expect(defaultLocale).toBe('en')
    expect(localeStorageKey).toBe('badminton-arcade.locale')
    expect(localeNames.en).toBe('English')
    expect(localeNames.vi).toBe('Tiếng Việt')
    expect(localeLoaded('en')).toBe(true)
    expect(copyShape(copyFor.vi).sort()).toEqual(copyShape(copyFor.en).sort())
    expect(copyFor.vi.settings.sound).not.toBe(copyFor.en.settings.sound)
  })

  it('maps every server error code to the active locale and keeps unknown codes and prototype keys as the server sentence (LO2)', () => {
    const en = copyFor.en
    const vi = copyFor.vi
    for (const text of [en, vi]) {
      expect(pvpServerErrorText({ code: 'rate_limited', reason: 'closed', message: 'x' }, text)).toBe(text.pvp.serverErrors.rateLimitedClosed)
      expect(pvpServerErrorText({ code: 'rate_limited', reason: 'retry', message: 'x' }, text)).toBe(text.pvp.serverErrors.rateLimited)
      expect(pvpServerErrorText({ code: 'rate_limited', message: en.pvp.serverErrors.rateLimitedClosed }, text)).toBe(text.pvp.serverErrors.rateLimitedClosed)
      expect(pvpServerErrorText({ code: 'rate_limited', message: 'other' }, text)).toBe(text.pvp.serverErrors.rateLimited)
      expect(pvpServerErrorText({ code: 'room_not_found', message: 'Room AB23 was not found.' }, text)).toBe(text.pvp.serverErrors.roomNotFound('AB23'))
      expect(pvpServerErrorText({ code: 'room_full', message: 'Room AB23 is full.' }, text)).toBe(text.pvp.serverErrors.roomFull('AB23'))
      expect(pvpServerErrorText({ code: 'room_not_found', message: 'Different wording' }, text)).toBe('Different wording')
      expect(pvpServerErrorText({ code: 'room_full', message: 'Room abc is full.' }, text)).toBe('Room abc is full.')
      expect(pvpServerErrorText({ code: 'not_in_room', message: 'x' }, text)).toBe(text.pvp.serverErrors.notInRoom)
      expect(pvpServerErrorText({ code: 'already_in_room', message: 'x' }, text)).toBe(text.pvp.serverErrors.alreadyInRoom)
      expect(pvpServerErrorText({ code: 'invalid_state', reason: 'not_ready', message: 'x' }, text)).toBe(text.pvp.serverErrors.notReady)
      expect(pvpServerErrorText({ code: 'invalid_state', reason: 'rematch', message: 'x' }, text)).toBe(text.pvp.serverErrors.rematchAfterMatch)
      expect(pvpServerErrorText({ code: 'invalid_state', message: en.pvp.serverErrors.rematchAfterMatch }, text)).toBe(text.pvp.serverErrors.rematchAfterMatch)
      expect(pvpServerErrorText({ code: 'invalid_state', message: 'x' }, text)).toBe(text.pvp.serverErrors.notReady)
      expect(pvpServerErrorText({ code: 'invalid_payload', message: 'Bad JSON' }, text)).toBe('Bad JSON')
      expect(pvpServerErrorText({ code: 'toString', message: 'server text' }, text)).toBe('server text')
    }
    expect(en.pvp.serverErrors.rateLimitedClosed).toBe('Too many requests. Connection closed.')
    expect(en.pvp.serverErrors.rematchAfterMatch).toBe('You can request a rematch once the match ends.')
    // Pin: the old-server sentence fallback compares only the English copy,
    // so a Vietnamese sentence (or changed wording) falls back to the first variant.
    expect(pvpServerErrorText({ code: 'rate_limited', message: vi.pvp.serverErrors.rateLimitedClosed }, en)).toBe(en.pvp.serverErrors.rateLimited)
    expect(pvpServerErrorText({ code: 'invalid_state', message: vi.pvp.serverErrors.rematchAfterMatch }, en)).toBe(en.pvp.serverErrors.notReady)
    // Pin: an unknown reason on an invalid state reads as not-ready.
    expect(pvpServerErrorText({ code: 'invalid_state', reason: 'other', message: 'x' }, en)).toBe(en.pvp.serverErrors.notReady)
  })

  it('localizes known club errors and end sentences, and never looks up inherited object keys (LO3)', () => {
    for (const text of [copyFor.en, copyFor.vi]) {
      const clubCopy = text.club.errors as Record<string, string>
      for (const code of Object.keys(clubErrors)) expect(clubErrorText(code, 'fallback', text)).toBe(clubCopy[code])
      expect(clubErrorText('UNKNOWN', 'fallback', text)).toBe('fallback')
      expect(clubErrorText('toString', 'fallback', text)).toBe('fallback')
      expect(clubErrorText('__proto__', 'fallback', text)).toBe('fallback')
      const ends = text.arcade.serverEnd as Record<string, string>
      for (const end of Object.keys(ends)) expect(arcadeEndText(end, text)).toBe(ends[end])
      expect(arcadeEndText('Some new server sentence', text)).toBe('Some new server sentence')
      expect(arcadeEndText('toString', text)).toBe('toString')
      expect(arcadeEndText('__proto__', text)).toBe('__proto__')
      expect(arcadeStatusText('', text)).toBe('')
      expect(arcadeStatusText({ kind: 'connecting' }, text)).toBe(text.arcade.connecting)
      expect(arcadeStatusText({ kind: 'reconnecting' }, text)).toBe(text.arcade.reconnecting)
      expect(arcadeStatusText({ kind: 'connectionLost' }, text)).toBe(text.arcade.connectionLost)
      expect(arcadeStatusText({ kind: 'end', text: 'Room full or expired' }, text)).toBe(ends['Room full or expired'])
      expect(arcadeStatusText({ kind: 'end', text: 'toString' }, text)).toBe('toString')
      expect(arcadeStatusText({ kind: 'error', code: 'already_in_room', message: 'x' }, text)).toBe(text.pvp.serverErrors.alreadyInRoom)
    }
    const en = copyFor.en
    expect(arcadeStatusText({ kind: 'error', code: 'invalid_state', reason: 'rematch', message: 'x' }, en)).toBe(en.pvp.serverErrors.rematchAfterMatch)
    expect(arcadeStatusText({ kind: 'error', code: 'custom_code', message: 'Server sentence' }, en)).toBe('Server sentence')
  })

  it('keeps Vietnamese copy out of the entry bundle until it is loaded, then registers it once (LO4)', async () => {
    vi.resetModules()
    const fresh = await import('./i18n')
    expect(fresh.localeLoaded('en')).toBe(true)
    expect(fresh.localeLoaded('vi')).toBe(false)
    expect(fresh.copyFor.vi).toBe(fresh.copyFor.en)
    expect(fresh.readLocale('vi')).toBe('vi')
    const loaded = await fresh.loadCopy('vi')
    expect(fresh.localeLoaded('vi')).toBe(true)
    expect(fresh.copyFor.vi).toBe(loaded)
    expect(loaded.settings.sound).not.toBe(fresh.copyFor.en.settings.sound)
    expect(await fresh.loadCopy('vi')).toBe(loaded)
    expect(await fresh.loadCopy('en')).toBe(fresh.copyFor.en)
    const before = fresh.copyFor.en
    fresh.registerCopy('en', loaded)
    expect(fresh.copyFor.en).toBe(before)
  })
})

describe('implicit invariants — post-pin protocol: error reasons and presence looks (multiplayer/protocol.ts, clubProtocol.ts)', () => {
  it('accepts only string error reasons, keeps the localized copy on every reason and bounds presence looks on the wire (MP11–MP12)', () => {
    const cases = [
      { type: 'error', code: 'rate_limited', reason: 'closed', message: 'Too many requests. Connection closed.' },
      { type: 'error', code: 'invalid_state', reason: 'not_ready', message: 'The room is not ready.' },
      { type: 'error', code: 'invalid_state', reason: 'rematch', message: 'You can request a rematch once the match ends.' },
    ]
    for (const error of cases) {
      const parsed = parseServerMessage(error)
      expect(parsed.ok).toBe(true)
      if (parsed.ok && parsed.value.type === 'error') {
        expect(parsed.value.reason).toBe(error.reason)
        const expected = error.reason === 'closed' ? copyFor.en.pvp.serverErrors.rateLimitedClosed
          : error.reason === 'not_ready' ? copyFor.en.pvp.serverErrors.notReady
          : copyFor.en.pvp.serverErrors.rematchAfterMatch
        expect(pvpServerErrorText(parsed.value, copyFor.en)).toBe(expected)
        expect(pvpServerErrorText(parsed.value, copyFor.vi)).toBe(
          error.reason === 'closed' ? copyFor.vi.pvp.serverErrors.rateLimitedClosed
            : error.reason === 'not_ready' ? copyFor.vi.pvp.serverErrors.notReady
            : copyFor.vi.pvp.serverErrors.rematchAfterMatch)
      }
    }
    const noReason = parseServerMessage({ type: 'error', code: 'room_full', message: 'Room AB23 is full.' })
    expect(noReason).toEqual({ ok: true, value: { type: 'error', code: 'room_full', message: 'Room AB23 is full.' } })
    if (noReason.ok && noReason.value.type === 'error') expect('reason' in noReason.value).toBe(false)
    expect(parseServerMessage({ type: 'error', code: 'rate_limited', reason: 2, message: 'x' }).ok).toBe(false)
    expect(parseServerMessage({ type: 'error', code: 'rate_limited', message: 'x' }).ok).toBe(true)
    expect(parseServerMessage({ type: 'error', code: 'rate_limited', reason: null, message: 'x' }).ok).toBe(false)

    const pose = { x: 1, z: 2, yaw: 0, moving: false, action: 'idle' }
    const state = { type: 'club_state', ...pose }
    const without = parseClubClientMessage(JSON.stringify(state))
    expect(without).toEqual(state)
    if (without) expect('look' in without).toBe(false)
    expect(parseClubClientMessage(JSON.stringify({ ...state, look: null }))).toMatchObject({ type: 'club_state', look: null })
    expect(parseClubClientMessage(JSON.stringify({ ...state, look: 42 }))).toMatchObject({ type: 'club_state', look: null })
    expect(parseClubClientMessage(JSON.stringify({ ...state, look: 'not json' }))).toMatchObject({ type: 'club_state', look: null })
    const look = JSON.stringify({ version: 1, original: false, gender: 'female', eyes: 'wink', hair: 'long', top: 'blouse', bottom: 'skirt', shoes: 'sneakers', dress: 'none', hairColor: '#a55239' })
    const withLook = parseClubClientMessage(JSON.stringify({ ...state, look }))
    expect(withLook).toMatchObject({ type: 'club_state' })
    if (withLook && withLook.type === 'club_state') {
      expect(typeof withLook.look).toBe('string')
      expect(JSON.parse(withLook.look!).eyes).toBe('wink')
      expect(JSON.parse(withLook.look!).hairColor).toBe('#a55239')
      expect(withLook.look!.length).toBeLessThanOrEqual(1024)
      expect(parseClubClientMessage(JSON.stringify({ ...state, look: withLook.look }))).toEqual(withLook)
    }
    const relayed = parseClubServerMessage(JSON.stringify({ type: 'club_player_state', playerId: 'p1', ...pose, look }))
    expect(relayed).toMatchObject({ type: 'club_player_state', playerId: 'p1' })
    if (relayed && relayed.type === 'club_player_state') {
      expect(typeof relayed.look).toBe('string')
      expect(parseClubServerMessage(JSON.stringify({ type: 'club_player_state', playerId: 'p1', ...pose, look: relayed.look }))).toEqual(relayed)
    }
    expect(parseClubServerMessage(JSON.stringify({ type: 'club_player_state', playerId: 'p1', ...pose, look: 42 }))).toMatchObject({ look: null })
    const joined = parseClubServerMessage(JSON.stringify({ type: 'club_player_joined', player: { ...pose, playerId: 'p1', name: 'Lan', look } }))
    expect(joined).toMatchObject({ type: 'club_player_joined', player: { playerId: 'p1', name: 'Lan' } })
    if (joined && joined.type === 'club_player_joined') expect(typeof joined.player.look).toBe('string')
    const joinedBad = parseClubServerMessage(JSON.stringify({ type: 'club_player_joined', player: { ...pose, playerId: 'p1', name: 'Lan', look: 42 } }))
    expect(joinedBad).toMatchObject({ type: 'club_player_joined', player: { look: null } })
  })
})



describe('implicit invariants — post-pin Grand Prix camera, FOV, ocean surface and clock (src/grandPrix.ts)', () => {
  it('keeps the race camera behind and above the chair, caps the race FOV and hides the ocean only while the chair is under (GP3b, GP15)', () => {
    expect(raceCamBack).toBeGreaterThanOrEqual(6)
    expect(raceCamHeight).toBeGreaterThanOrEqual(3)
    expect(bankRoll).toBeGreaterThan(0)
    expect(bankRoll).toBeLessThanOrEqual(Math.PI / 2)
    expect(startBeaconOffset).toBe(streetHalfWidth + 0.6)
    expect(rockFreeAfterSplash).toBe(20)
    expect(raceFovCap).toBeLessThan(raceFovMax)
    expect(raceFovCap + raceFovKickMax).toBeCloseTo(raceFovMax, 9)
    const random = seeded(0x6f01)
    for (let i = 0; i < 200; i++) {
      const walkFov = random() * 2.4
      const kick = random() * 0.2 - 0.02
      const fov = raceFov(walkFov, kick)
      expect(fov).toBeLessThanOrEqual(raceFovMax + 1e-12)
      expect(fov).toBeGreaterThanOrEqual(Math.min(walkFov, raceFovCap) - 1e-12)
      expect(raceFov(walkFov, 0)).toBeCloseTo(Math.min(walkFov, raceFovCap), 9)
      expect(raceFov(walkFov, 1)).toBeCloseTo(Math.min(raceFovMax, Math.min(walkFov, raceFovCap) + raceFovKickMax), 9)
    }
    expect(raceFov(2, 1)).toBe(raceFovMax)
    expect(raceFov(0.9, -1)).toBeCloseTo(0.9, 9)
    expect(raceFov(0.9, 0.1)).toBeCloseTo(0.945, 9)
    expect(Number.isNaN(raceFov(Number.NaN, 0))).toBe(true)

    const length = trackLength(grandPrixPath)
    let sawHidden = false
    let sawShown = false
    for (let s = 0; s < length; s += 0.25) {
      const chairY = pointAt(s).y + 0.09
      const camY = chaseCamY(s, raceCamBack, chairY)
      const alpha = seaSurfaceAlpha(chairY, camY)
      expect([0, 1]).toContain(alpha)
      expect(alpha).toBe(chairY < SEA_Y && camY >= SEA_Y ? 0 : 1)
      if (chairY < SEA_Y && camY >= SEA_Y) { expect(alpha).toBe(0); sawHidden = true }
      if (chairY >= SEA_Y) { expect(alpha).toBe(1); sawShown = true }
      expect(camY).toBeGreaterThanOrEqual(chairY + raceCamHeight - 1e-9)
    }
    expect(sawHidden).toBe(true)
    expect(sawShown).toBe(true)
    expect(seaSurfaceAlpha(SEA_Y - 0.1, SEA_Y + 1)).toBe(0)
    expect(seaSurfaceAlpha(SEA_Y - 0.1, SEA_Y - 0.1)).toBe(1)
    expect(seaSurfaceAlpha(SEA_Y, SEA_Y + 1)).toBe(1)
    expect(seaSurfaceAlpha(SEA_Y + 1, SEA_Y + 1)).toBe(1)
    // Pin: the launch beacons are the only GP ground solids and sit off the kerb.
    expect(startBeaconOffset - 0.2).toBeGreaterThan(streetHalfWidth)
  })

  it('formats the race clock with a tenths carry, pins the old 0:60.0 witness and keeps the best-time line readable (GP16; C21 resolved)', () => {
    const old = (seconds: number) => `${Math.floor(seconds / 60)}:${(seconds % 60).toFixed(1).padStart(4, '0')}`
    expect(old(59.96)).toBe('0:60.0')
    expect(formatRaceClock(59.96)).toBe('1:00.0')
    expect(formatRaceClock(59.94)).toBe('0:59.9')
    expect(formatRaceClock(59.99)).toBe('1:00.0')
    expect(formatRaceClock(60)).toBe('1:00.0')
    expect(formatRaceClock(119.99)).toBe('2:00.0')
    expect(formatRaceClock(61.2)).toBe('1:01.2')
    expect(formatRaceClock(123.5)).toBe('2:03.5')
    for (let tenths = 0; tenths <= 7200; tenths++) {
      const seconds = tenths / 10
      const text = formatRaceClock(seconds)
      expect(text).toMatch(/^\d+:\d\d\.\d$/)
      const [minutes, rest] = text.split(':')
      expect(Number(rest)).toBeLessThan(60)
      expect(Number(rest)).toBeGreaterThanOrEqual(0)
      expect(Number(minutes) * 60 + Number(rest)).toBeCloseTo(seconds, 9)
    }
    for (const raw of [-1, -0.04, Number.NaN, -Infinity, Infinity]) expect(formatRaceClock(raw)).toBe('0:00.0')
    expect(formatBestTime({ lap: 59.96, total: 119.99 })).toBe('Vòng 1:00.0 · Tổng 2:00.0')
    expect(formatBestTime(null)).toBe('')
  })
})

describe('implicit invariants — post-pin city enterable roof ceiling and door clip (src/walkmap.ts)', () => {
  it('caps the follow camera under every enterable roof and clips the camera only inside the room it is in (W16–W17)', () => {
    expect(cityEnterables.length).toBeGreaterThanOrEqual(3)
    for (const entry of cityEnterables) {
      const x = (entry.interior.x0 + entry.interior.x1) / 2
      const z = (entry.interior.z0 + entry.interior.z1) / 2
      expect(x).toBeGreaterThan(entry.interior.x0)
      expect(x).toBeLessThan(entry.interior.x1)
      expect(z).toBeGreaterThan(entry.interior.z0)
      expect(z).toBeLessThan(entry.interior.z1)
      expect(cameraCeiling(x, z, true)).toBe(4.2 - 0.35)
      expect(cameraCeiling(x, z, true)).toBeGreaterThan(2.55)
      for (const height of [1, 2.15, 3.4, 6, 12]) {
        const gate = cityGateCameraHeight(x, z, 0, 0, height)
        expect(Number.isFinite(gate)).toBe(true)
        expect(gate).toBeLessThanOrEqual(height + 1e-12)
        expect(gate).toBeGreaterThanOrEqual(Math.min(height, 2.15) - 1e-12)
        if (height <= 2.15) expect(gate).toBe(height)
      }
      expect(cityDoorwayAt(x, z)).toBe(entry.doorway)
      expect(cityDoorwayAt(entry.interior.x0, z)).toBeUndefined()
      expect(cityDoorwayAt(entry.interior.x0 + 1e-6, z)).toBe(entry.doorway)
      expect(cityDoorwayAt(entry.interior.x1 - 1e-6, z)).toBe(entry.doorway)
      expect(cityDoorwayAt(entry.interior.x1, z)).toBeUndefined()
    }
    expect(cameraCeiling(0, 0, true)).toBe(Infinity)
    expect(cameraCeiling(0, 0, false)).toBe(Infinity)
    expect(cameraCeiling(-200, 0, true)).toBe(Infinity)
    expect(cityDoorwayAt(0, 0)).toBeUndefined()
    expect(cityGateCameraHeight(0, 0, 0, 0, 5)).toBe(5)
    expect(cityGateCameraHeight(0, 0, 0, 0, 1)).toBe(1)
    // Pin: the doorway clip only looks strictly inside the room, so a player
    // standing on the doorway threshold itself gets no sealed pane.
    const door = cityEnterables[0].doorway
    expect(cityDoorwayAt((door.x0 + door.x1) / 2, (door.z0 + door.z1) / 2)).toBeUndefined()
  })
})



describe('implicit invariants — post-pin fishing powers and frozen swim time (src/fishingPowers.hot.ts)', () => {
  it('takes a pickup only when visible with a free slot, holds at most two slots and freezes the swim phase at thaw (SC22–SC23)', () => {
    const keys = Object.keys(powers) as (keyof typeof powers)[]
    expect(keys).toHaveLength(6)
    const cells = keys.map((key) => powers[key].cell)
    expect(new Set(cells).size).toBe(keys.length)
    expect(cells.every((cell) => Number.isInteger(cell) && cell >= 0 && cell < 6)).toBe(true)
    for (const key of keys) {
      expect(powers[key].unlock).toBeGreaterThanOrEqual(1)
      expect(powers[key].hint.length).toBeGreaterThan(0)
    }
    type Pickup = { kind: 'shield'; visitor: true; power: keyof typeof powers; appearsAt: number; radius: number; x: number; y: number; span: number; offset: number; speed: number; direction: number; readyAt: number }
    const pickup = (power: keyof typeof powers, appearsAt = 0): Pickup => ({ kind: 'shield', visitor: true, power, appearsAt, radius: 19, x: 0, y: 0, span: 0, offset: 0, speed: 0, direction: 1, readyAt: 0 })
    for (const stage of [1, 4, 10, 40, 100]) {
      const run = pondRun(10, { album: 0, motor: false }, stage)
      const fish = pickup('shield', 5000)
      expect(powerAvailable(run, fish, 5000)).toBe(false)
      run.started = true
      run.phase = 'cast'
      run.castElapsed = 4999
      expect(powerAvailable(run, fish, 4999)).toBe(false)
      expect(powerAvailable(run, fish, 5000)).toBe(true)
      expect(takePower(run, fish)).toBe(false)
      run.castElapsed = 5000
      expect(takePower(run, fish)).toBe(true)
      expect(run.feedback).toBe('power')
      expect(fish.readyAt).toBe(Infinity)
      expect(run.slots).toEqual(['shield', null])
      expect(takePower(run, pickup('turbo', 0))).toBe(true)
      expect(run.slots).toEqual(['shield', 'turbo'])
      expect(takePower(run, pickup('magnet', 0))).toBe(false)
      expect(run.slots).toEqual(['shield', 'turbo'])
      expect(usePower(run, 0)).toBe(true)
      expect(run.shield).toBe(true)
      expect(run.slots).toEqual([null, 'turbo'])
      expect(usePower(run, 1)).toBe(true)
      expect(run.turboUntil).toBe(run.motion + 5000)
      expect(run.slots).toEqual([null, null])
      expect(usePower(run, 0)).toBe(false)
      expect(takePower(run, pickup('magnet', 0))).toBe(true)
      expect(usePower(run, 0)).toBe(true)
      expect(run.magnetCasts).toBe(2)
      expect(takePower(run, pickup('timeFreeze', 0))).toBe(true)
      expect(usePower(run, 0)).toBe(true)
      expect(run.pauseUntil).toBe(run.motion + 5000)
      // Practice runs never pick up powers; neither does free fishing (stage 0).
      const practice = { ...run, practice: true, slots: [null, null] as [null, null] }
      expect(powerAvailable(practice, pickup('turbo'), 0)).toBe(false)
      expect(takePower(practice, pickup('turbo'))).toBe(false)
      const free = { ...run, stage: 0, slots: [null, null] as [null, null] }
      expect(takePower(free, pickup('turbo'))).toBe(false)
      // A used fish-freeze stops the swim phase for four seconds and then
      // resumes it continuously; a boss slows to 65% instead of stopping.
      expect(takePower(run, pickup('fishFreeze', 0))).toBe(true)
      expect(usePower(run, 0)).toBe(true)
      const until = run.iceUntil
      expect(until).toBe(run.motion + 4000)
      for (const boss of [false, true]) {
        const factor = boss ? 0.65 : 1
        expect(swimTime(run, until - 5000, boss)).toBeCloseTo(until - 5000, 9)
        expect(swimTime(run, until - 4000, boss)).toBeCloseTo(until - 4000, 9)
        expect(swimTime(run, until, boss)).toBeCloseTo(until - 4000 * factor, 9)
        expect(swimTime(run, until + 2000, boss)).toBeCloseTo(until + 2000 - 4000 * factor, 9)
        if (boss) expect(swimTime(run, until - 2000, boss)).toBeCloseTo(until - 2000 - 2000 * factor, 9)
        else expect(swimTime(run, until - 2000, boss)).toBeCloseTo(until - 4000, 9)
        let last = -Infinity
        for (let motion = until - 6000; motion <= until + 4000; motion += 250) {
          const time = swimTime(run, motion, boss)
          expect(time).toBeGreaterThanOrEqual(last - 1e-9)
          last = time
        }
      }
      expect(swimTime({ ...run, iceUntil: 0 }, 5000, false)).toBe(5000)
      expect(swimTime({ ...run, iceUntil: 0 }, 5000, true)).toBe(5000)
    }
  })
})
