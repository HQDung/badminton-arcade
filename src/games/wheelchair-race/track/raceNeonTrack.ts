// Wheelchair Race — Neon Circuit, Phase 3/4: the whole-track tables and
// rules. Pure data and math (no Babylon or DOM imports), so the 3D track
// layer, the race loop and the tests read one definition.
//
// Track facts come from the existing Grand Prix geometry (grandPrix.ts):
// nothing here moves a rock, coin, strip or the track itself.
import { grandPrixPath, pointAt, SEA_Y, trackLength, turnDelta, type TrackPoint } from './grandPrix.ts'
import type { CupRaceVariant } from '../modes/raceModes'
import { DRIFT_TIERS, NEON_ATMOSPHERES, type NeonAtmosphere } from '../rendering/neon/raceNeon.ts'

// --- Query mode -----------------------------------------------------------
// The neon skin is on for every race; `?neon=off` is the escape hatch and
// `?neon=trial` keeps the keep-centre autopilot used for captures.
export type NeonQueryMode = 'on' | 'off' | 'trial'

export function neonModeFromQuery(value: string | null | undefined): NeonQueryMode {
  if (value === 'off' || value === '0' || value === 'false') return 'off'
  if (value === 'trial') return 'trial'
  return 'on'
}

// `?neon=trial&cup=<0|1|2>` picks which Festival Cup race the trial autopilot
// boots into (Dawn / Lantern Night / Sea Breeze) so all three variants can be
// captured hands-free. Defaults to Lantern Night (1); anything else is ignored.
export function trialCupIndexFromQuery(value: string | null | undefined): number {
  if (value === null || value === undefined || value === '') return 1
  const index = Number(value)
  return Number.isInteger(index) && index >= 0 && index <= 2 ? index : 1
}

// Night level handed to the lobby's stadium lighting while a neon race runs:
// Lantern Night is the deep-night master, Dawn and Sea Breeze keep more day so
// the shared neon materials read through their brighter atmosphere. The lobby
// restores the plaza's own atmosphere when the race ends.
const NEON_NIGHT_LEVEL: Record<CupRaceVariant, number> = {
  lanternNight: 1,
  dawn: 0.42,
  seaBreeze: 0.3,
}

export function neonNightLevelFor(variant: CupRaceVariant): number {
  return NEON_NIGHT_LEVEL[variant] ?? 1
}

// --- Zones ----------------------------------------------------------------
export type TrackZoneId = 'grid' | 'highway' | 'helix' | 'tunnel' | 'dive' | 'abyss' | 'victory'

export type TrackZone = {
  id: TrackZoneId
  /** English proper name shown on the hologram signs. */
  label: string
  start: number
  end: number
}

export type TrackLandmarks = {
  lap: number
  helixStart: number
  helixEnd: number
  helixCentre: { x: number; y: number; z: number }
  helixMinY: number
  helixMaxY: number
  /** Loop / gravity tunnel span (rings lead the eye to the exit). */
  loopStart: number
  loopEnd: number
  /** Where the deck crosses the sea surface going down. */
  diveS: number
  abyssStart: number
  abyssEnd: number
  seabedMinY: number
}

const HELIX_MIN_Y = 22
const SCAN_STEP = 2

const landmarkCache = new WeakMap<readonly TrackPoint[], Map<number, TrackLandmarks>>()

// Derive the seven review landmarks from the track geometry itself, so a
// later edit to grandPrix.ts or another track moves them with the track.
export function trackLandmarks(lap = trackLength(), points: readonly TrackPoint[] = grandPrixPath): TrackLandmarks {
  let byLap = landmarkCache.get(points)
  if (!byLap) { byLap = new Map(); landmarkCache.set(points, byLap) }
  const cached = byLap.get(lap)
  if (cached) return cached
  let helixStart = -1
  let helixEnd = -1
  let helixMinY = Infinity
  let helixMaxY = -Infinity
  let sumX = 0
  let sumZ = 0
  let helixCount = 0
  let diveS = -1
  let abyssStart = -1
  let abyssEnd = -1
  let seabedMinY = Infinity
  let prevY = pointAt(0, points).y
  for (let s = 0; s <= lap; s += SCAN_STEP) {
    const p = pointAt(s, points)
    if (p.y > HELIX_MIN_Y) {
      if (helixStart < 0) helixStart = s
      helixEnd = s
      helixMinY = Math.min(helixMinY, p.y)
      helixMaxY = Math.max(helixMaxY, p.y)
      sumX += p.x
      sumZ += p.z
      helixCount++
    }
    if (diveS < 0 && s > 0 && prevY >= SEA_Y && p.y < SEA_Y) diveS = s
    if (p.y < SEA_Y) {
      if (abyssStart < 0) abyssStart = s
      abyssEnd = s
      seabedMinY = Math.min(seabedMinY, p.y)
    }
    prevY = p.y
  }
  if (helixStart < 0) {
    helixStart = 0
    helixEnd = 0
    helixMinY = 0
    helixMaxY = 0
  }
  if (diveS < 0) diveS = lap
  if (abyssStart < 0) {
    abyssStart = diveS
    abyssEnd = diveS
    seabedMinY = SEA_Y
  }
  const helixCentre = {
    x: helixCount > 0 ? sumX / helixCount : 0,
    y: (helixMinY + helixMaxY) / 2,
    z: helixCount > 0 ? sumZ / helixCount : 0,
  }
  const landmarks: TrackLandmarks = {
    lap,
    helixStart,
    helixEnd,
    helixCentre,
    helixMinY,
    helixMaxY,
    loopStart: helixEnd + 6,
    loopEnd: Math.max(helixEnd + 6, Math.min(diveS - 12, helixEnd + 150)),
    diveS,
    abyssStart,
    abyssEnd,
    seabedMinY,
  }
  byLap.set(lap, landmarks)
  return landmarks
}

const zoneCache = new WeakMap<readonly TrackPoint[], Map<number, TrackZone[]>>()

// The seven zones from the brief, ascending along the lap. `dive` is the
// portal around the water crossing; `abyss` is everything under the sea.
export function trackZones(lap = trackLength(), points: readonly TrackPoint[] = grandPrixPath): TrackZone[] {
  let byLap = zoneCache.get(points)
  if (!byLap) { byLap = new Map(); zoneCache.set(points, byLap) }
  const cached = byLap.get(lap)
  if (cached) return cached
  const lm = trackLandmarks(lap, points)
  const helixStart = Math.round(lm.helixStart)
  const helixEnd = Math.round(lm.helixEnd)
  const diveStart = Math.max(22, Math.round(lm.diveS) - 14)
  const abyssStart = Math.min(lap, Math.round(lm.abyssStart))
  const abyssEnd = Math.min(lap, Math.max(abyssStart, Math.round(lm.abyssEnd)))
  const zones: TrackZone[] = [
    { id: 'grid', label: 'GRID TERMINAL', start: 0, end: 22 },
    { id: 'highway', label: 'NEON HIGHWAY', start: 22, end: helixStart },
    { id: 'helix', label: 'HELIX CORE', start: helixStart, end: helixEnd },
    { id: 'tunnel', label: 'GRAVITY TUNNEL', start: helixEnd, end: diveStart },
    { id: 'dive', label: 'DIVE PORTAL', start: diveStart, end: abyssStart },
    { id: 'abyss', label: 'ABYSS CIRCUIT', start: abyssStart, end: abyssEnd },
    { id: 'victory', label: 'VICTORY GATE', start: abyssEnd, end: lap },
  ]
  byLap.set(lap, zones)
  return zones
}

function wrapTrackS(s: number, lap = trackLength()): number {
  if (!(lap > 0)) return 0
  return ((s % lap) + lap) % lap
}

export function zoneAt(s: number, lap = trackLength(), points: readonly TrackPoint[] = grandPrixPath): TrackZoneId {
  const w = wrapTrackS(s, lap)
  const zones = trackZones(lap, points)
  for (let i = zones.length - 1; i >= 0; i--) {
    if (w >= zones[i].start) return zones[i].id
  }
  return 'grid'
}

// Hologram signs stand just before the zone they name (the start sign is on
// the gate itself, and Victory shares the start/finish gate).
export function trackSigns(lap = trackLength(), points: readonly TrackPoint[] = grandPrixPath): { id: TrackZoneId; label: string; s: number }[] {
  const out: { id: TrackZoneId; label: string; s: number }[] = []
  for (const zone of trackZones(lap, points)) {
    if (zone.id === 'grid' || zone.id === 'victory') continue
    if (zone.end - zone.start < 8) continue
    out.push({ id: zone.id, label: zone.label, s: zone.start + 1.5 })
  }
  return out
}

// --- Corners --------------------------------------------------------------
export type TrackCorner = {
  /** Lap distance of the corner centre. */
  s: number
  /** +1 the track turns toward positive lateral (+lat, screen left), -1 the other way. */
  dir: number
  /** Peak heading change over one slab, radians. */
  bend: number
  /** Sharp corners switch their arrows to orange and thicken them. */
  sharp: boolean
}

const CORNER_STEP = 2
const CORNER_THRESHOLD = 0.14
export const SHARP_CORNER_BEND = 0.28

const cornerCache = new WeakMap<readonly TrackPoint[], Map<number, TrackCorner[]>>()

// Corners across the whole lap: consecutive slabs whose heading changes by
// more than `threshold` radians merge into one corner.
export function trackCorners(
  lap = trackLength(),
  step = CORNER_STEP,
  threshold = CORNER_THRESHOLD,
  sharpThreshold = SHARP_CORNER_BEND,
  points: readonly TrackPoint[] = grandPrixPath,
): TrackCorner[] {
  const cacheKey = lap * 1000 + step
  let byLap = cornerCache.get(points)
  if (!byLap) { byLap = new Map(); cornerCache.set(points, byLap) }
  if (step === CORNER_STEP && threshold === CORNER_THRESHOLD && sharpThreshold === SHARP_CORNER_BEND) {
    const cached = byLap.get(cacheKey)
    if (cached) return cached
  }
  const corners: TrackCorner[] = []
  let open: TrackCorner | null = null
  let lastS = -Infinity
  for (let s = 0; s <= lap - step; s += step) {
    const a = pointAt(s, points)
    const b = pointAt(s + step, points)
    const delta = turnDelta(a.yaw, b.yaw)
    const bend = Math.abs(delta)
    if (bend >= threshold) {
      const dir = delta >= 0 ? 1 : -1
      if (open && dir === open.dir && s - lastS <= step * 2) {
        open.s = (open.s * open.bend + (s + step / 2) * bend) / (open.bend + bend)
        open.bend = Math.max(open.bend, bend)
        lastS = s
      } else {
        open = { s: s + step / 2, dir, bend, sharp: bend >= sharpThreshold }
        corners.push(open)
        lastS = s
      }
    }
  }
  for (const corner of corners) corner.sharp = corner.bend >= sharpThreshold
  if (step === CORNER_STEP && threshold === CORNER_THRESHOLD && sharpThreshold === SHARP_CORNER_BEND) {
    byLap.set(cacheKey, corners)
  }
  return corners
}

// --- Wheel trails (Phase 4) ----------------------------------------------
// Lengths from the brief: still 0 m, cruise 0.3–0.8 m, fast 1–2 m, drift
// 1.5–3 m, boost 4–7 m, underwater 2–4 m. A sample lives `lifeMs`, so at a
// typical speed the visible strip is roughly speed * lifeMs.
export type TrailState = 'still' | 'cruise' | 'fast' | 'drift' | 'boost' | 'underwater'
export type TrailSpec = { lifeMs: number; halfWidth: number }

export const BASE_CRUISE_SPEED = 9
export const BOOST_CRUISE_SPEED = BASE_CRUISE_SPEED * 1.35
const FAST_TRAIL_SPEED = 10.2
const STILL_SPEED = 0.6

export const TRAIL_LENGTH_RANGE: Record<TrailState, readonly [number, number]> = {
  still: [0, 0],
  cruise: [0.3, 0.8],
  fast: [1, 2],
  drift: [1.5, 3],
  boost: [4, 7],
  underwater: [2, 4],
}

// Reference speed used to size each life: cruise at base speed, fast at the
// base-speed ceiling, drift at a carving speed, boost at the boosted top
// speed and underwater at base speed.
export const TRAIL_REFERENCE_SPEED: Record<TrailState, number> = {
  still: BASE_CRUISE_SPEED,
  cruise: BASE_CRUISE_SPEED,
  fast: 10.5,
  drift: 9,
  boost: BOOST_CRUISE_SPEED,
  underwater: BASE_CRUISE_SPEED,
}

export const TRAIL_SPECS: Record<TrailState, TrailSpec> = {
  still: { lifeMs: 0, halfWidth: 0.07 },
  cruise: { lifeMs: 58, halfWidth: 0.07 },
  fast: { lifeMs: 168, halfWidth: 0.078 },
  drift: { lifeMs: 252, halfWidth: 0.092 },
  boost: { lifeMs: 482, halfWidth: 0.112 },
  underwater: { lifeMs: 296, halfWidth: 0.09 },
}

// Rival ribbons are a little thinner and shorter so six chairs boosting at
// once never wall off the road.
const RIVAL_TRAIL_SCALE = { life: 0.82, halfWidth: 0.85 } as const

export type TrailInput = {
  speed: number
  boosting: boolean
  drifting: boolean
  underwater: boolean
}

export function trailStateFor(input: TrailInput): TrailState {
  if (!(Math.abs(input.speed) > STILL_SPEED)) return 'still'
  if (input.boosting) return 'boost'
  if (input.underwater) return 'underwater'
  if (input.drifting) return 'drift'
  if (input.speed > FAST_TRAIL_SPEED) return 'fast'
  return 'cruise'
}

export function trailLifeMs(state: TrailState, isPlayer = true): number {
  const base = TRAIL_SPECS[state].lifeMs
  return isPlayer ? base : base * RIVAL_TRAIL_SCALE.life
}

export function trailHalfWidth(state: TrailState, isPlayer = true): number {
  const base = TRAIL_SPECS[state].halfWidth
  return isPlayer ? base : base * RIVAL_TRAIL_SCALE.halfWidth
}

export function trailSpecFor(input: TrailInput, isPlayer = true): TrailSpec {
  const state = trailStateFor(input)
  return { lifeMs: trailLifeMs(state, isPlayer), halfWidth: trailHalfWidth(state, isPlayer) }
}

// Measured strip length in metres for a state at a given speed (used by the
// table test to prove the brief's ranges).
export function trailLengthAt(state: TrailState, speed: number, isPlayer = true): number {
  return trailLifeMs(state, isPlayer) / 1000 * speed
}

// --- Drift tiers ----------------------------------------------------------
export function driftTierColor(level: number): string {
  const idx = Math.max(1, Math.min(DRIFT_TIERS.length, Math.floor(level))) - 1
  return DRIFT_TIERS[idx]
}

// A "perfect" drift is the full level 3 charge; the wheel rims pulse until it
// is released.
export function isPerfectDrift(drifting: boolean, level: number): boolean {
  return drifting && level >= 3
}

// --- Motion, flashes and waves -------------------------------------------
// Reduced motion drops strong flashes, halves the pulse rate and removes the
// speed streaks (brief, section 4).
const MOTION_PULSE_BASE = 1.35
const MOTION_PULSE_LAST_LAP = 2.1
const MOTION_PULSE_REDUCED = 0.55
const MOTION_PULSE_REDUCED_LAST_LAP = 0.8
export const FLASH_REDUCED_SCALE = 0.3

export function railPulseSpeed(lastLap: boolean, reduced: boolean): number {
  if (reduced) return lastLap ? MOTION_PULSE_REDUCED_LAST_LAP : MOTION_PULSE_REDUCED
  return lastLap ? MOTION_PULSE_LAST_LAP : MOTION_PULSE_BASE
}

export function speedLineStrength(boosting: boolean, speed: number, reduced: boolean): number {
  if (!boosting || reduced) return 0
  const t = Math.max(0, Math.min(1, (speed - 8.6) / 3.4))
  return Math.max(0.25, t)
}

export function flashScale(reduced: boolean): number {
  return reduced ? FLASH_REDUCED_SCALE : 1
}

export const COLLISION_WAVE_LIFE_MS = 560
const COLLISION_WAVE_SPEED = 24

export function collisionWaveRadius(ageMs: number): number {
  if (ageMs < 0 || ageMs > COLLISION_WAVE_LIFE_MS) return 0
  return ageMs / 1000 * COLLISION_WAVE_SPEED
}

export function collisionWaveFade(ageMs: number): number {
  if (ageMs < 0 || ageMs > COLLISION_WAVE_LIFE_MS) return 0
  return 1 - ageMs / COLLISION_WAVE_LIFE_MS
}

// --- Variants -------------------------------------------------------------
// The three Festival Cup variants share one material set; only the
// atmosphere and the emissive gain change.
export function neonAtmosphereFor(variant: CupRaceVariant): NeonAtmosphere {
  return NEON_ATMOSPHERES[variant]
}

export function neonGainFor(variant: CupRaceVariant): number {
  return NEON_ATMOSPHERES[variant].neonGain
}

function neonVariantForZone(variant: CupRaceVariant, underwater: boolean): {
  atmosphere: NeonAtmosphere
  gain: number
  underwater: boolean
} {
  const atmo = NEON_ATMOSPHERES[variant]
  return { atmosphere: atmo, gain: atmo.neonGain, underwater }
}
