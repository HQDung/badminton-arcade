// Pure rules for the coastal festival swallow kite glide segment ("Diều Én Bình Minh", P0.3 variant B).
// Zero DOM, React, or Babylon imports so Vitest verifies every boundary directly.
import { grandPrixPath, pointAt, trackLength, type TrackPoint } from '../track/grandPrix.ts'
import { BASE_RACE_SPEED, PACE_CLASS_MULTIPLIERS, type PaceClass } from './raceRules.ts'

export const KITE_WIND_BOOST_MS = 1200
export const KITE_LANE_OFFSET_M = 1.4
export const KITE_LANE_HALF_WIDTH_M = 0.85
export const KITE_AWARD_BEFORE_SEA_M = 4
export const KITE_FOLD_START_BEFORE_SEA_M = 2.6
export const KITE_FOLD_END_BEFORE_SEA_M = 0.5
/** @deprecated Use KITE_FOLD_START_BEFORE_SEA_M. */
export const KITE_FOLD_BEFORE_SEA_M = KITE_FOLD_START_BEFORE_SEA_M
export const KITE_OPEN_MS = 180
export const KITE_FABRIC_LAG_MS = 60
export const KITE_OPEN_DEG = 75
export const KITE_OPEN_RAD = (KITE_OPEN_DEG * Math.PI) / 180
export const KITE_OPEN_DISTANCE_M = 4
export const KITE_REOPEN_MIN_M = 3.5
export const KITE_CUE_ARROW_COUNT = 2
export const KITE_WINGSPAN_MULTIPLIER = 1.6
export const KITE_MAX_SCREEN_WIDTH_RATIO = 0.44
export const KITE_FLIGHT_GAP_M = 92
export const KITE_FLIGHT_PEAK_LIFT_M = 10.5
export const KITE_GAP_START_OFFSET_M = 0
export const KITE_RUNUP_CLEAR_BEFORE_M = 35
export const KITE_SPEED_WARN_BEFORE_M = 35
export const KITE_TAKEOFF_SPEED_RATIO = 0.9
export const KITE_RESCUE_FALL_SEC = 0.9
export const KITE_RESCUE_SPEED_FACTOR = 0.72
export const KITE_FAIL_REASON_SPEED = 'glideSpeed'

export type GlideSpeedCue = 'none' | 'ready' | 'low'
export type MissedTakeoffOutcome = 'hard_fail' | 'rescue'

export const KITE_COLORS = {
  fabric: '#F4E6C4',
  sun: '#F79C18',
  rib: '#151B24',
  cue: '#2BE8E0',
} as const

export type KitePhase = 'off' | 'opening' | 'gliding' | 'folding'

export type KiteSegment = {
  loopEndS: number
  openS: number
  gapStartS: number
  gapEndS: number
  awardS: number
  foldStartS: number
  foldEndS: number
  seaEntryS: number
  laneOffset: number
  laneHalfWidth: number
}

export type KiteSampleInput = {
  enabled: boolean
  wrappedS: number
  /** Unwrapped player distance along the race; negative means behind the start line (pre-start grid). */
  totalM?: number
  /** Previous frame's wrapped track distance (detects frame jumps across awardS). */
  prevWrappedS?: number
  lat: number
  lap: number
  segment: KiteSegment
  awardedLap: number
  /** Lap whose wind-gate crossing has already been resolved (hit, miss, or tow-kite). */
  resolvedLap?: number
  kiteTowActive: boolean
  /** True if tow-kite ended when remaining choice distance was too short to reopen. */
  reopenBlocked?: boolean
  /** Milliseconds elapsed since the kite started opening (used for 180ms open & 60ms fabric lag). */
  openElapsedMs?: number
  reducedMotion: boolean
  timeSec: number
}

export type KiteSample = {
  phase: KitePhase
  /** Frame/rib sweep factor 0..1 (maps to 0..75 deg). */
  openFactor: number
  /** Fabric tension factor 0..1 (lags 60ms on open; deflates before ribs close on fold). */
  fabricFactor: number
  fabricFlutter: number
  laneOffset: number
  inWindLane: boolean
  showCue: boolean
  /** True once at the exact tick/frame crossing awardS inside the wind lane. */
  shouldAward: boolean
  /** True once at the exact tick/frame crossing awardS (hit, miss, or tow-kite). */
  shouldResolve: boolean
}

const segmentCache = new WeakMap<readonly TrackPoint[], KiteSegment>()
const scanSample = { x: 0, y: 0, z: 0, yaw: 0 }

/** Control A disables the kite segment (`?kite=off` or `?kite=a`); default is variant B (on). */
export function kiteEnabledFromQuery(value: string | null | undefined): boolean {
  if (!value) return true
  const v = value.trim().toLowerCase()
  return v !== 'off' && v !== '0' && v !== 'false' && v !== 'a'
}

/** Whether there is enough distance left to the wind gate to reopen after tow-kite ends. */
export function canReopenKiteAfterTow(wrappedS: number, segment: KiteSegment): boolean {
  return wrappedS >= segment.openS && wrappedS <= segment.awardS - KITE_REOPEN_MIN_M
}

/**
 * Derive exact loop-exit to waterline boundaries directly from the track geometry
 * without modifying any geometry or trick milestone.
 */
export function computeKiteSegment(points: readonly TrackPoint[] = grandPrixPath, step = 0.5): KiteSegment {
  const cached = segmentCache.get(points)
  if (cached) return cached

  const len = trackLength(points)
  let peakS = 363
  let peakY = -Infinity
  for (let s = 0; s <= len; s += step) {
    const y = pointAt(s, points, scanSample).y
    if (y > peakY) {
      peakY = y
      peakS = s
    }
  }

  const gapStartS = peakS + KITE_GAP_START_OFFSET_M
  const gapEndS = Math.min(len - 20, gapStartS + KITE_FLIGHT_GAP_M)
  const openS = gapStartS
  const awardS = gapStartS + (gapEndS - gapStartS) * 0.60
  const foldStartS = Math.max(openS + 4, gapEndS - 7.0)
  const foldEndS = Math.max(foldStartS + 0.5, gapEndS - KITE_FOLD_END_BEFORE_SEA_M)

  const segment: KiteSegment = {
    loopEndS: peakS,
    openS,
    gapStartS,
    gapEndS,
    awardS,
    foldStartS,
    foldEndS,
    seaEntryS: gapEndS,
    laneOffset: KITE_LANE_OFFSET_M,
    laneHalfWidth: KITE_LANE_HALF_WIDTH_M,
  }
  segmentCache.set(points, segment)
  return segment
}

/** Minimum horizontal speed (m/s) required at the peak lip to catch lift and open the glider. */
export function kiteMinTakeoffSpeed(paceClass: PaceClass = 'brisk'): number {
  return BASE_RACE_SPEED * PACE_CLASS_MULTIPLIERS[paceClass] * KITE_TAKEOFF_SPEED_RATIO
}

/** Evaluate whether a racer's current speed clears the peak takeoff threshold. */
export function evaluateTakeoffSpeed(speed: number, paceClass: PaceClass = 'brisk'): { sufficient: boolean; minSpeed: number; ratio: number } {
  const minSpeed = kiteMinTakeoffSpeed(paceClass)
  const safeSpeed = Number.isFinite(speed) ? Math.max(0, speed) : 0
  return {
    sufficient: safeSpeed >= minSpeed,
    minSpeed,
    ratio: minSpeed > 0 ? safeSpeed / minSpeed : 1,
  }
}

/** Determine consequence of missing the takeoff speed at the peak lip by race mode. */
export function resolveMissedTakeoffOutcome(mode: 'quick' | 'cup' | 'timeTrial'): MissedTakeoffOutcome {
  return mode === 'timeTrial' ? 'hard_fail' : 'rescue'
}

/** Visual speed cue while approaching the peak takeoff lip. */
export function kiteSpeedCue(wrappedS: number, speed: number, paceClass: PaceClass, segment: KiteSegment): GlideSpeedCue {
  if (wrappedS < segment.gapStartS - KITE_SPEED_WARN_BEFORE_M || wrappedS >= segment.gapStartS) return 'none'
  return evaluateTakeoffSpeed(speed, paceClass).sufficient ? 'ready' : 'low'
}

export function kiteLaneOffsetForLap(segment: KiteSegment, lap: number): number {
  return lap % 2 === 0 ? segment.laneOffset : -segment.laneOffset
}

/** True when `wrappedS` lies strictly inside the open-air flight gap (no road deck below). */
export function isInKiteFlightGap(wrappedS: number, segment: KiteSegment): boolean {
  return wrappedS >= segment.gapStartS && wrappedS < segment.gapEndS
}

/**
 * Smooth zero-allocation vertical arc (meters above base spline) for Diều Én soaring flight.
 * Launches smoothly from 0 m at gapStartS, crests ~4.4 m above the spline (~10 m above SEA_Y),
 * glides through the mid-air wind gate, and settles back to 0 m at waterline entry (gapEndS).
 */
export function kiteFlightLift(wrappedS: number, segment: KiteSegment): number {
  const span = segment.gapEndS - segment.gapStartS
  if (span <= 0.1 || wrappedS <= segment.gapStartS || wrappedS >= segment.gapEndS) return 0
  const u = (wrappedS - segment.gapStartS) / span
  return KITE_FLIGHT_PEAK_LIFT_M * Math.pow(Math.sin(Math.PI * Math.pow(u, 0.72)), 1.15)
}

/** Flight arc slope angle (radians) so chairs pitch naturally up on launch and down toward splashdown. */
export function kiteFlightPitch(wrappedS: number, segment: KiteSegment, ds = 0.25): number {
  if (!isInKiteFlightGap(wrappedS, segment)) return 0
  const a = kiteFlightLift(Math.max(segment.gapStartS, wrappedS - ds), segment)
  const b = kiteFlightLift(Math.min(segment.gapEndS, wrappedS + ds), segment)
  const span = Math.max(0.05, Math.min(segment.gapEndS, wrappedS + ds) - Math.max(segment.gapStartS, wrappedS - ds))
  return Math.atan2(b - a, span)
}

function clamp01(value: number): number {
  if (value <= 0) return 0
  if (value >= 1) return 1
  return value
}

/**
 * Zero-allocation evaluator for the Diều Én Bình Minh state at a single race instant.
 * Tow-kite item always takes priority: hides the swallow kite and wind cue immediately.
 * Wind-gate crossing resolves ONCE per lap on the first tick `s >= awardS` (including
 * frame jumps, misses, and tow-kite crossings) so late lane entries never award.
 */
export function sampleKiteStateInto(out: KiteSample, input: KiteSampleInput): KiteSample {
  const laneOffset = kiteLaneOffsetForLap(input.segment, input.lap)
  const inWindLane = Math.abs(input.lat - laneOffset) <= input.segment.laneHalfWidth
  const { openS, awardS, foldStartS, foldEndS, seaEntryS } = input.segment
  const s = input.wrappedS
  const resolvedLap = input.resolvedLap ?? input.awardedLap
  const alreadyResolved = resolvedLap === input.lap
  const preStart = typeof input.totalM === 'number' && input.totalM < 0
  const crossedAward = s >= awardS && !alreadyResolved
  const shouldResolve = input.enabled && !preStart && crossedAward

  out.laneOffset = laneOffset
  out.inWindLane = inWindLane
  out.shouldResolve = shouldResolve

  if (!input.enabled || preStart || input.kiteTowActive || input.reopenBlocked) {
    out.phase = 'off'
    out.openFactor = 0
    out.fabricFactor = 0
    out.fabricFlutter = 0
    out.showCue = false
    out.shouldAward = false
    return out
  }

  if (s < openS || s >= seaEntryS || s >= foldEndS) {
    out.phase = 'off'
    out.openFactor = 0
    out.fabricFactor = 0
    out.fabricFlutter = 0
    out.showCue = false
    out.shouldAward = false
    return out
  }

  let phase: KitePhase = 'gliding'
  let openFactor = 1
  let fabricFactor = 1

  const hasElapsedMs = typeof input.openElapsedMs === 'number' && Number.isFinite(input.openElapsedMs)

  if (s >= foldStartS) {
    phase = 'folding'
    const foldLen = Math.max(0.1, foldEndS - foldStartS)
    const progress = clamp01((s - foldStartS) / foldLen)
    if (input.reducedMotion) {
      openFactor = 0
      fabricFactor = 0
    } else {
      // Fabric deflates first, then ribs fold shut completely by seaEntryS - 0.5m.
      fabricFactor = clamp01(1 - progress / 0.65)
      openFactor = clamp01(1 - Math.max(0, (progress - 0.15) / 0.85))
    }
  } else if (hasElapsedMs) {
    const elapsedMs = Math.max(0, input.openElapsedMs!)
    const totalOpenMs = KITE_OPEN_MS + KITE_FABRIC_LAG_MS
    if (elapsedMs < totalOpenMs) {
      phase = 'opening'
      if (input.reducedMotion) {
        openFactor = 1
        fabricFactor = 1
      } else {
        openFactor = clamp01(elapsedMs / KITE_OPEN_MS)
        fabricFactor = clamp01((elapsedMs - KITE_FABRIC_LAG_MS) / KITE_OPEN_MS)
      }
    }
  } else if (s < openS + KITE_OPEN_DISTANCE_M) {
    phase = 'opening'
    if (input.reducedMotion) {
      openFactor = 1
      fabricFactor = 1
    } else {
      openFactor = clamp01((s - openS) / KITE_OPEN_DISTANCE_M)
      fabricFactor = clamp01((openFactor - 0.33) / 0.67)
    }
  }

  const fabricFlutter = input.reducedMotion ? 0 : Math.sin(input.timeSec * 8.5) * 0.06 * fabricFactor
  const showCue = !alreadyResolved && s < awardS
  const shouldAward = shouldResolve && inWindLane

  out.phase = phase
  out.openFactor = openFactor
  out.fabricFactor = fabricFactor
  out.fabricFlutter = fabricFlutter
  out.showCue = showCue
  out.shouldAward = shouldAward
  return out
}

/** Convenience pure wrapper returning a fresh KiteSample. */
export function sampleKiteState(input: KiteSampleInput): KiteSample {
  return sampleKiteStateInto({
    phase: 'off',
    openFactor: 0,
    fabricFactor: 0,
    fabricFlutter: 0,
    laneOffset: 0,
    inWindLane: false,
    showCue: false,
    shouldAward: false,
    shouldResolve: false,
  }, input)
}
