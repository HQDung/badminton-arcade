import { describe, expect, it } from 'vitest'
import { pointAt, racePlacementPayout, raceRecorded, rockObstacles } from '../track/grandPrix'
import {
  canReopenKiteAfterTow,
  computeKiteSegment,
  evaluateTakeoffSpeed,
  KITE_COLORS,
  KITE_FLIGHT_GAP_M,
  KITE_RUNUP_CLEAR_BEFORE_M,
  kiteMinTakeoffSpeed,
  kiteSpeedCue,
  resolveMissedTakeoffOutcome,
  KITE_CUE_ARROW_COUNT,
  KITE_FABRIC_LAG_MS,
  KITE_MAX_SCREEN_WIDTH_RATIO,
  KITE_OPEN_DEG,
  KITE_OPEN_MS,
  KITE_WINGSPAN_MULTIPLIER,
  isInKiteFlightGap,
  KITE_FLIGHT_PEAK_LIFT_M,
  kiteEnabledFromQuery,
  kiteFlightLift,
  kiteFlightPitch,
  kiteLaneOffsetForLap,
  sampleKiteState,
} from './raceKite'

describe('kite design constants (Diều Én Bình Minh)', () => {
  it('matches approved palette, arrow count, sweep angle and span bounds', () => {
    expect(KITE_COLORS.fabric).toBe('#F4E6C4')
    expect(KITE_COLORS.sun).toBe('#F79C18')
    expect(KITE_COLORS.rib).toBe('#151B24')
    expect(KITE_COLORS.cue).toBe('#2BE8E0')
    expect(KITE_CUE_ARROW_COUNT).toBe(2)
    expect(KITE_OPEN_DEG).toBe(75)
    expect(KITE_OPEN_MS).toBe(180)
    expect(KITE_FABRIC_LAG_MS).toBe(60)
    expect(KITE_WINGSPAN_MULTIPLIER).toBe(1.6)
    expect(KITE_MAX_SCREEN_WIDTH_RATIO).toBe(0.44)
  })
})

describe('kiteEnabledFromQuery (A/B toggle)', () => {
  it('defaults to variant B (enabled) and turns off cleanly for control A', () => {
    expect(kiteEnabledFromQuery(null)).toBe(true)
    expect(kiteEnabledFromQuery('')).toBe(true)
    expect(kiteEnabledFromQuery('on')).toBe(true)
    expect(kiteEnabledFromQuery('b')).toBe(true)
    expect(kiteEnabledFromQuery('off')).toBe(false)
    expect(kiteEnabledFromQuery('0')).toBe(false)
    expect(kiteEnabledFromQuery('false')).toBe(false)
    expect(kiteEnabledFromQuery('a')).toBe(false)
    expect(kiteEnabledFromQuery('OFF')).toBe(false)
  })
})

describe('computeKiteSegment', () => {
  it('derives takeoff from the highest summit (y ≈ 34m) with a 92m soaring gap', () => {
    const seg = computeKiteSegment()
    expect(seg.gapStartS).toBeGreaterThan(355)
    expect(seg.gapStartS).toBeLessThan(370)
    expect(pointAt(seg.gapStartS).y).toBeGreaterThan(33.5)
    expect(seg.gapEndS - seg.gapStartS).toBeCloseTo(KITE_FLIGHT_GAP_M, 1)
    expect(seg.openS).toBe(seg.gapStartS)
    expect(seg.awardS).toBeGreaterThan(seg.openS + 20)
    expect(seg.awardS).toBeLessThan(seg.foldStartS)
    expect(seg.foldEndS).toBeLessThan(seg.seaEntryS)
    expect(Math.abs(seg.laneOffset)).toBeCloseTo(1.4, 2)
  })
})

describe('sampleKiteState', () => {
  const seg = computeKiteSegment()

  it('stays off in control A (?kite=off)', () => {
    const state = sampleKiteState({
      enabled: false,
      wrappedS: seg.openS + 6,
      lat: seg.laneOffset,
      lap: 0,
      segment: seg,
      awardedLap: -1,
      kiteTowActive: false,
      reducedMotion: false,
      timeSec: 1.2,
    })
    expect(state.phase).toBe('off')
    expect(state.openFactor).toBe(0)
    expect(state.fabricFactor).toBe(0)
    expect(state.showCue).toBe(false)
    expect(state.shouldAward).toBe(false)
  })

  it('opens ribs in 180ms with fabric lagging 60ms behind', () => {
    const at60 = sampleKiteState({
      enabled: true, wrappedS: seg.openS + 1, lat: 0, lap: 0, segment: seg,
      awardedLap: -1, kiteTowActive: false, openElapsedMs: 60, reducedMotion: false, timeSec: 1,
    })
    expect(at60.phase).toBe('opening')
    expect(at60.openFactor).toBeCloseTo(60 / 180, 2)
    expect(at60.fabricFactor).toBe(0)

    const at180 = sampleKiteState({
      enabled: true, wrappedS: seg.openS + 3, lat: 0, lap: 0, segment: seg,
      awardedLap: -1, kiteTowActive: false, openElapsedMs: 180, reducedMotion: false, timeSec: 1,
    })
    expect(at180.phase).toBe('opening')
    expect(at180.openFactor).toBe(1)
    expect(at180.fabricFactor).toBeCloseTo(120 / 180, 2)

    const at240 = sampleKiteState({
      enabled: true, wrappedS: seg.openS + 5, lat: 0, lap: 0, segment: seg,
      awardedLap: -1, kiteTowActive: false, openElapsedMs: 240, reducedMotion: false, timeSec: 1,
    })
    expect(at240.phase).toBe('gliding')
    expect(at240.openFactor).toBe(1)
    expect(at240.fabricFactor).toBe(1)
  })

  it('deflates fabric before ribs close and finishes folding 0.5m before water', () => {
    const midFold = sampleKiteState({
      enabled: true, wrappedS: seg.foldStartS + (seg.foldEndS - seg.foldStartS) * 0.5, lat: 0, lap: 0, segment: seg,
      awardedLap: 0, kiteTowActive: false, reducedMotion: false, timeSec: 1,
    })
    expect(midFold.phase).toBe('folding')
    expect(midFold.fabricFactor).toBeLessThan(midFold.openFactor)
    expect(midFold.showCue).toBe(false)

    const beforeWater = sampleKiteState({
      enabled: true, wrappedS: seg.foldEndS + 0.05, lat: 0, lap: 0, segment: seg,
      awardedLap: 0, kiteTowActive: false, reducedMotion: false, timeSec: 1,
    })
    expect(beforeWater.phase).toBe('off')
    expect(beforeWater.openFactor).toBe(0)
    expect(beforeWater.fabricFactor).toBe(0)
  })

  it('awards exactly once per lap when inside wind lane, and never penalizes center lane', () => {
    const missCenter = sampleKiteState({
      enabled: true, wrappedS: seg.awardS + 0.5, lat: 0, lap: 0, segment: seg,
      awardedLap: -1, kiteTowActive: false, reducedMotion: false, timeSec: 1,
    })
    expect(missCenter.inWindLane).toBe(false)
    expect(missCenter.shouldAward).toBe(false)

    const hitLane = sampleKiteState({
      enabled: true, wrappedS: seg.awardS + 0.5, lat: kiteLaneOffsetForLap(seg, 0), lap: 0, segment: seg,
      awardedLap: -1, kiteTowActive: false, reducedMotion: false, timeSec: 1,
    })
    expect(hitLane.inWindLane).toBe(true)
    expect(hitLane.shouldAward).toBe(true)

    const secondTick = sampleKiteState({
      enabled: true, wrappedS: seg.awardS + 1.0, lat: kiteLaneOffsetForLap(seg, 0), lap: 0, segment: seg,
      awardedLap: 0, kiteTowActive: false, reducedMotion: false, timeSec: 1,
    })
    expect(secondTick.shouldAward).toBe(false)
    expect(secondTick.showCue).toBe(false)

    const nextLapOffset = kiteLaneOffsetForLap(seg, 1)
    expect(nextLapOffset).toBe(-kiteLaneOffsetForLap(seg, 0))
    const nextLap = sampleKiteState({
      enabled: true, wrappedS: seg.awardS + 0.5, lat: nextLapOffset, lap: 1, segment: seg,
      awardedLap: 0, kiteTowActive: false, reducedMotion: false, timeSec: 2,
    })
    expect(nextLap.shouldAward).toBe(true)
  })

  it('yields completely to active tow-kite and blocks reopen when choice window is too short', () => {
    const towMidSegment = sampleKiteState({
      enabled: true, wrappedS: seg.awardS + 0.2, lat: kiteLaneOffsetForLap(seg, 0), lap: 0, segment: seg,
      awardedLap: -1, kiteTowActive: true, reducedMotion: false, timeSec: 1,
    })
    expect(towMidSegment.phase).toBe('off')
    expect(towMidSegment.openFactor).toBe(0)
    expect(towMidSegment.fabricFactor).toBe(0)
    expect(towMidSegment.showCue).toBe(false)
    expect(towMidSegment.shouldAward).toBe(false)

    expect(canReopenKiteAfterTow(seg.openS + 2, seg)).toBe(true)
    expect(canReopenKiteAfterTow(seg.awardS - 1, seg)).toBe(false)

    const blocked = sampleKiteState({
      enabled: true, wrappedS: seg.awardS - 1, lat: kiteLaneOffsetForLap(seg, 0), lap: 0, segment: seg,
      awardedLap: -1, kiteTowActive: false, reopenBlocked: true, reducedMotion: false, timeSec: 1,
    })
    expect(blocked.phase).toBe('off')
    expect(blocked.showCue).toBe(false)
    expect(blocked.shouldAward).toBe(false)
  })

  it('resolves once on crossing awardS (blocks late lane entry, tow crossing, and handles frame jumps)', () => {
    // Frame jump misses in center lane -> resolves lap 0, no award.
    const jumpMiss = sampleKiteState({
      enabled: true, wrappedS: seg.awardS + 0.8, prevWrappedS: seg.awardS - 1.2, lat: 0, lap: 0, segment: seg,
      awardedLap: -1, resolvedLap: -1, kiteTowActive: false, reducedMotion: false, timeSec: 1,
    })
    expect(jumpMiss.shouldResolve).toBe(true)
    expect(jumpMiss.shouldAward).toBe(false)
    expect(jumpMiss.showCue).toBe(false)

    // Late entry into the wind lane after missing awardS -> never awards!
    const lateEntry = sampleKiteState({
      enabled: true, wrappedS: seg.awardS + 1.5, prevWrappedS: seg.awardS + 0.8, lat: kiteLaneOffsetForLap(seg, 0), lap: 0, segment: seg,
      awardedLap: -1, resolvedLap: 0, kiteTowActive: false, reducedMotion: false, timeSec: 1.1,
    })
    expect(lateEntry.shouldResolve).toBe(false)
    expect(lateEntry.shouldAward).toBe(false)
    expect(lateEntry.showCue).toBe(false)

    // Crossing awardS while tow-kite is active -> resolves lap 0, no award even after tow ends.
    const towCross = sampleKiteState({
      enabled: true, wrappedS: seg.awardS + 0.1, prevWrappedS: seg.awardS - 0.5, lat: kiteLaneOffsetForLap(seg, 0), lap: 0, segment: seg,
      awardedLap: -1, resolvedLap: -1, kiteTowActive: true, reducedMotion: false, timeSec: 1,
    })
    expect(towCross.shouldResolve).toBe(true)
    expect(towCross.shouldAward).toBe(false)
    expect(towCross.showCue).toBe(false)

    // Frame jump straight across awardS inside the wind lane on lap 1 -> awards once!
    const nextLapJumpHit = sampleKiteState({
      enabled: true, wrappedS: seg.awardS + 1.0, prevWrappedS: seg.awardS - 1.5, lat: kiteLaneOffsetForLap(seg, 1), lap: 1, segment: seg,
      awardedLap: -1, resolvedLap: 0, kiteTowActive: false, reducedMotion: false, timeSec: 2,
    })
    expect(nextLapJumpHit.shouldResolve).toBe(true)
    expect(nextLapJumpHit.shouldAward).toBe(true)
  })

  it('does not prematurely resolve lap 0 while waiting behind the start line (negative totalM)', () => {
    const preStart = sampleKiteState({
      enabled: true, wrappedS: 759.91, totalM: -9.5, prevWrappedS: 0, lat: -1.05, lap: 0, segment: seg,
      awardedLap: -1, resolvedLap: -1, kiteTowActive: false, reducedMotion: false, timeSec: 0,
    })
    expect(preStart.shouldResolve).toBe(false)
    expect(preStart.shouldAward).toBe(false)
    expect(preStart.showCue).toBe(false)
    expect(preStart.phase).toBe('off')

    // When lap 0 later reaches the kite segment, cue shows clearly until just before awardS.
    const openLap0 = sampleKiteState({
      enabled: true, wrappedS: seg.openS + 0.5, totalM: seg.openS + 0.5, prevWrappedS: seg.openS, lat: 0, lap: 0, segment: seg,
      awardedLap: -1, resolvedLap: -1, kiteTowActive: false, openElapsedMs: 122, reducedMotion: false, timeSec: 20,
    })
    expect(openLap0.showCue).toBe(true)
    expect(openLap0.shouldResolve).toBe(false)

    const midLap0 = sampleKiteState({
      enabled: true, wrappedS: seg.awardS - 0.5, totalM: seg.awardS - 0.5, prevWrappedS: seg.awardS - 1.5, lat: kiteLaneOffsetForLap(seg, 0), lap: 0, segment: seg,
      awardedLap: -1, resolvedLap: -1, kiteTowActive: false, openElapsedMs: 1370, reducedMotion: false, timeSec: 21.3,
    })
    expect(midLap0.showCue).toBe(true)
    expect(midLap0.shouldResolve).toBe(false)
  })

  it('respects reduced motion by zeroing flutter and snapping open/fold', () => {
    const opening = sampleKiteState({
      enabled: true, wrappedS: seg.openS + 0.5, lat: 0, lap: 0, segment: seg,
      awardedLap: -1, kiteTowActive: false, openElapsedMs: 40, reducedMotion: true, timeSec: 1.7,
    })
    expect(opening.openFactor).toBe(1)
    expect(opening.fabricFactor).toBe(1)
    expect(opening.fabricFlutter).toBe(0)

    const folding = sampleKiteState({
      enabled: true, wrappedS: seg.foldStartS + 0.2, lat: 0, lap: 0, segment: seg,
      awardedLap: -1, kiteTowActive: false, reducedMotion: true, timeSec: 1.7,
    })
    expect(folding.openFactor).toBe(0)
    expect(folding.fabricFactor).toBe(0)
    expect(folding.fabricFlutter).toBe(0)
  })
})

describe('real open-air flight gap & soaring arc', () => {
  const seg = computeKiteSegment()

  it('defines a continuous open-air gap from launch lip to waterline entry', () => {
    expect(seg.gapStartS).toBeCloseTo(seg.openS, 4)
    expect(seg.gapEndS).toBeCloseTo(seg.seaEntryS, 4)
    expect(seg.gapEndS - seg.gapStartS).toBeGreaterThan(18)
    expect(isInKiteFlightGap(seg.gapStartS - 0.1, seg)).toBe(false)
    expect(isInKiteFlightGap(seg.gapStartS, seg)).toBe(true)
    expect(isInKiteFlightGap((seg.gapStartS + seg.gapEndS) / 2, seg)).toBe(true)
    expect(isInKiteFlightGap(seg.gapEndS, seg)).toBe(false)
  })

  it('launches smoothly from 0 m, peaks high above the ocean, and lands seamlessly at SEA_Y', () => {
    expect(kiteFlightLift(seg.gapStartS, seg)).toBe(0)
    expect(kiteFlightLift(seg.gapEndS, seg)).toBe(0)
    expect(kiteFlightLift(seg.gapStartS - 5, seg)).toBe(0)
    expect(kiteFlightLift(seg.gapEndS + 5, seg)).toBe(0)
    let peak = 0
    for (let s = seg.gapStartS; s <= seg.gapEndS; s += 0.25) {
      peak = Math.max(peak, kiteFlightLift(s, seg))
    }
    expect(peak).toBeGreaterThan(KITE_FLIGHT_PEAK_LIFT_M * 0.96)
    expect(peak).toBeLessThanOrEqual(KITE_FLIGHT_PEAK_LIFT_M + 1e-6)
    // Wind gate sits clearly airborne above the water surface.
    expect(kiteFlightLift(seg.awardS, seg)).toBeGreaterThan(1.0)
    // Pitches UP right after launch lip, DOWN on final descent toward landing deck.
    expect(kiteFlightPitch(seg.gapStartS + 1.0, seg)).toBeGreaterThan(0.2)
    expect(kiteFlightPitch(seg.gapEndS - 2.0, seg)).toBeLessThan(-0.15)
  })
})

describe('peak takeoff speed check, fairness & mode outcomes', () => {
  const seg = computeKiteSegment()

  it('keeps the entire peak run-up, airborne gap, and landing zone free of rocks', () => {
    const rocks = rockObstacles()
    for (const r of rocks) {
      expect(r.s < seg.gapStartS - KITE_RUNUP_CLEAR_BEFORE_M || r.s > seg.gapEndS + 10).toBe(true)
    }
  })

  it('scales minimum takeoff speed fairly by pace class and reports ready/low cues', () => {
    const minBrisk = kiteMinTakeoffSpeed('brisk')
    expect(minBrisk).toBeGreaterThan(7.5)
    expect(minBrisk).toBeLessThan(8.6)
    expect(evaluateTakeoffSpeed(minBrisk + 0.5, 'brisk').sufficient).toBe(true)
    expect(evaluateTakeoffSpeed(minBrisk - 0.5, 'brisk').sufficient).toBe(false)
    expect(kiteSpeedCue(seg.gapStartS - 50, 3, 'brisk', seg)).toBe('none')
    expect(kiteSpeedCue(seg.gapStartS - 15, minBrisk + 0.4, 'brisk', seg)).toBe('ready')
    expect(kiteSpeedCue(seg.gapStartS - 15, minBrisk - 0.4, 'brisk', seg)).toBe('low')
    expect(kiteSpeedCue(seg.gapStartS + 2, 3, 'brisk', seg)).toBe('none')
  })

  it('hard-fails Time Trial and rescues Quick/Cup on missed launch', () => {
    expect(resolveMissedTakeoffOutcome('timeTrial')).toBe('hard_fail')
    expect(resolveMissedTakeoffOutcome('quick')).toBe('rescue')
    expect(resolveMissedTakeoffOutcome('cup')).toBe('rescue')
    expect(raceRecorded({ seconds: 42.1, place: 1, failed: true, failReason: 'glideSpeed' })).toBe(false)
    expect(racePlacementPayout({ seconds: 42.1, place: 1, failed: true, failReason: 'glideSpeed' })).toBe(0)
  })
})
