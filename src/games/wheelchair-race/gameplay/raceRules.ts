// Pure Binh Minh Grand Prix kart-style gameplay rules: speed model, push-off
// start, carve drift, soft edge/rock penalties, drafting, rivals, and items.
// No Babylon or DOM imports.
import {
  grandPrixPath,
  nextEdgeStuck,
  pointAt,
  streetHalfWidth,
  trackLength,
  type RockObstacle,
  type TrackPoint,
} from '../track/grandPrix'

export type PaceClass = 'stroll' | 'brisk' | 'express'

export const PACE_CLASS_MULTIPLIERS: Record<PaceClass, number> = {
  stroll: 0.85,
  brisk: 1.0,
  express: 1.15,
}

export const BASE_RACE_SPEED = 9
export const BOOST_MULTIPLIER = 1.35
export const KITE_MULTIPLIER = 1.35
export const DRAFT_MULTIPLIER = 1.1
export const RUMBLE_ZONE_WIDTH = 0.45
export const RUMBLE_SPEED_FACTOR = 0.7
export const ROCK_WOBBLE_MS = 600
export const ROCK_SPEED_FACTOR = 0.35
export const ROCK_XU_DROP = 2
export const XU_SPEED_CAP = 10
export const XU_SPEED_PER_COIN = 0.01

// Push-off start: pressing up / Space during the 0.25 s window inside "2"
// grants a 1.0 s surge at GO; pressing earlier causes a 0.5 s wobble.
export const PUSH_OFF_WINDOW = { minMs: 1350, maxMs: 1600 }
export const PUSH_OFF_BOOST_MS = 1000
export const PUSH_OFF_EARLY_WOBBLE_MS = 500

export type PushOffOutcome = 'boost' | 'wobble' | 'none'

export function evaluatePushOff(remainingMs: number): PushOffOutcome {
  if (!Number.isFinite(remainingMs) || remainingMs <= 0) return 'none'
  if (remainingMs >= PUSH_OFF_WINDOW.minMs && remainingMs <= PUSH_OFF_WINDOW.maxMs) return 'boost'
  if (remainingMs > PUSH_OFF_WINDOW.maxMs) return 'wobble'
  return 'none'
}

export function isPushOffWindowOpen(remainingMs: number): boolean {
  return remainingMs >= PUSH_OFF_WINDOW.minMs && remainingMs <= PUSH_OFF_WINDOW.maxMs
}

// All timed boosts stack by extending the active deadline (capped so boosts
// never multiply or stack indefinitely).
export function extendBoostUntil(currentUntil: number, now: number, durationMs: number, maxAheadMs = 4500): number {
  const base = currentUntil > now ? currentUntil : now
  return Math.min(now + maxAheadMs, base + Math.max(0, durationMs))
}

export type SpeedParams = {
  slope: number
  xuCount: number
  paceClass?: PaceClass
  boosting?: boolean
  kiteTow?: boolean
  drafting?: boolean
  rumbleEdge?: boolean
  wobble?: boolean
  classicStuck?: boolean
}

export function computeTopSpeed(p: SpeedParams): number {
  if (p.classicStuck) return 0
  const coins = Math.min(XU_SPEED_CAP, Math.max(0, Math.floor(p.xuCount)))
  const pace = PACE_CLASS_MULTIPLIERS[p.paceClass ?? 'brisk']
  const coinMult = 1 + XU_SPEED_PER_COIN * coins
  // Boost and kite never multiply each other; draft adds +10% when not already boosting.
  const boostMult = (p.boosting || p.kiteTow) ? BOOST_MULTIPLIER : p.drafting ? DRAFT_MULTIPLIER : 1
  const edgeMult = p.rumbleEdge ? RUMBLE_SPEED_FACTOR : 1
  const wobbleMult = p.wobble ? ROCK_SPEED_FACTOR : 1
  return BASE_RACE_SPEED * p.slope * coinMult * pace * boostMult * edgeMult * wobbleMult
}

// --- Carve (drift) -------------------------------------------------------
export const CARVE_STEER_THRESHOLD = 0.7
export const CARVE_RELEASE_THRESHOLD = 0.45
export const CARVE_ENGAGE_SEC = 0.35
export const CARVE_MIN_SPEED = 6
export const CARVE_LEVEL_SEC = [0.6, 1.2, 2.0] as const
export const CARVE_BOOST_MS = [0, 500, 1000, 1500] as const

export type CarveLevel = 0 | 1 | 2 | 3

export type CarveState = {
  active: boolean
  sign: number
  holdTime: number
  chargeTime: number
  level: CarveLevel
}

export function createCarveState(): CarveState {
  return { active: false, sign: 0, holdTime: 0, chargeTime: 0, level: 0 }
}

export function resetCarveState(state: CarveState): void {
  state.active = false
  state.sign = 0
  state.holdTime = 0
  state.chargeTime = 0
  state.level = 0
}

export type CarveInput = {
  steer: number
  speed: number
  dt: number
  onEdge: boolean
  hitRock: boolean
  steadyHands?: boolean
}

export type CarveStepResult = {
  boostMs: number
  releasedLevel: CarveLevel
  canceled: boolean
}

export function stepCarve(state: CarveState, input: CarveInput): CarveStepResult {
  const { steer, speed, dt, onEdge, hitRock, steadyHands = false } = input
  if (steadyHands || onEdge || hitRock || speed <= CARVE_MIN_SPEED) {
    const canceled = state.active && state.level > 0
    resetCarveState(state)
    return { boostMs: 0, releasedLevel: 0, canceled }
  }

  const absSteer = Math.abs(steer)
  const steerSign = steer > 0 ? 1 : steer < 0 ? -1 : 0

  if (absSteer >= CARVE_STEER_THRESHOLD) {
    if (!state.active) {
      if (state.sign === steerSign) state.holdTime += dt
      else {
        state.sign = steerSign
        state.holdTime = dt
      }
      if (state.holdTime >= CARVE_ENGAGE_SEC) {
        state.active = true
        state.chargeTime = 0
        state.level = 0
      }
      return { boostMs: 0, releasedLevel: 0, canceled: false }
    }
    if (steerSign === state.sign) {
      state.chargeTime += dt
      state.level =
        state.chargeTime >= CARVE_LEVEL_SEC[2] ? 3
          : state.chargeTime >= CARVE_LEVEL_SEC[1] ? 2
            : state.chargeTime >= CARVE_LEVEL_SEC[0] ? 1
              : 0
      return { boostMs: 0, releasedLevel: 0, canceled: false }
    }
    // Counter-steering while carving releases any built charge.
    const released = state.level
    const boostMs = CARVE_BOOST_MS[released]
    resetCarveState(state)
    state.sign = steerSign
    state.holdTime = dt
    return { boostMs, releasedLevel: released, canceled: false }
  }

  if (absSteer < CARVE_RELEASE_THRESHOLD) {
    if (state.active) {
      const released = state.level
      const boostMs = CARVE_BOOST_MS[released]
      resetCarveState(state)
      return { boostMs, releasedLevel: released, canceled: false }
    }
    resetCarveState(state)
  }

  return { boostMs: 0, releasedLevel: 0, canceled: false }
}

// --- Edge & Steady hands -------------------------------------------------
export function isInRumbleZone(lat: number, halfWidth = streetHalfWidth): boolean {
  return Math.abs(lat) > halfWidth - RUMBLE_ZONE_WIDTH
}

export function stepEdgeRule(
  lat: number,
  steer: number,
  classicEdge: boolean,
  wasStuck: boolean,
  halfWidth = streetHalfWidth,
): { stuck: boolean; rumble: boolean } {
  if (classicEdge) {
    const stuck = nextEdgeStuck(lat, steer, wasStuck, halfWidth)
    return { stuck, rumble: !stuck && isInRumbleZone(lat, halfWidth) }
  }
  return { stuck: false, rumble: isInRumbleZone(lat, halfWidth) }
}

export function wrappedDist(a: number, b: number, lapLength: number): number {
  return (((a - b) % lapLength) + lapLength * 1.5) % lapLength - lapLength / 2
}

export function applySteadyHands(
  lat: number,
  wrappedS: number,
  rocks: readonly RockObstacle[],
  lapLength: number,
  dt: number,
  halfWidth = streetHalfWidth,
): number {
  let next = lat
  const guard = halfWidth - 0.55
  if (Math.abs(next) > guard) {
    const target = Math.sign(next) * guard
    next += (target - next) * Math.min(1, dt * 6)
  }
  for (const rock of rocks) {
    const ahead = wrappedDist(rock.s, wrappedS, lapLength)
    if (ahead > 0 && ahead < 7 && Math.abs(next - rock.lat) < 1.15) {
      const clearDist = Math.min(1.45, halfWidth - 0.65)
      const clearSide = rock.lat > 0.1 ? -clearDist : rock.lat < -0.1 ? clearDist : (next >= 0 ? clearDist : -clearDist)
      next += (clearSide - next) * Math.min(1, dt * 4.5)
    }
  }
  return Math.max(-halfWidth, Math.min(halfWidth, next))
}

// --- Track additions (no route change) -----------------------------------
export type TailwindStrip = { s: number; lat: number; halfLen: number; halfWidth: number }
export type TrickZone = { s: number; halfLen: number; label: 'crest' | 'splash' }
export type LanternRow = { s: number; lats: readonly number[] }

export function tailwindStrips(points: readonly TrackPoint[] = grandPrixPath): TailwindStrip[] {
  const L = trackLength(points)
  // Long east straight (after start climb), top of spiral exit, beach ramp climb.
  return [
    { s: L * (34 / 749.27), lat: 0, halfLen: 3.5, halfWidth: 1.05 },
    { s: L * (374 / 749.27), lat: 0, halfLen: 3.5, halfWidth: 1.05 },
    { s: L * (716 / 749.27), lat: 0, halfLen: 3.5, halfWidth: 1.05 },
  ]
}

export function trickZones(points: readonly TrackPoint[] = grandPrixPath): TrickZone[] {
  const L = trackLength(points)
  // Four west-skyline crests plus the waterline splashdown.
  return [
    { s: L * (165 / 749.27), halfLen: 6, label: 'crest' },
    { s: L * (197 / 749.27), halfLen: 6, label: 'crest' },
    { s: L * (224 / 749.27), halfLen: 6, label: 'crest' },
    { s: L * (245 / 749.27), halfLen: 6, label: 'crest' },
    { s: L * (548 / 749.27), halfLen: 6, label: 'splash' },
  ]
}

export function lanternRows(points: readonly TrackPoint[] = grandPrixPath): LanternRow[] {
  const L = trackLength(points)
  // 4 rows: after start climb, shop street, before spiral, seabed straight before hairpin.
  return [
    { s: L * (42 / 749.27), lats: [-1.55, 0, 1.55] },
    { s: L * (82 / 749.27), lats: [-1.65, -0.55, 0.55, 1.65] },
    { s: L * (252 / 749.27), lats: [-1.55, 0, 1.55] },
    { s: L * (624 / 749.27), lats: [-1.65, -0.55, 0.55, 1.65] },
  ]
}

export function hitsTailwindStrip(wrappedS: number, lat: number, strips: readonly TailwindStrip[], lapLength: number): number {
  for (let i = 0; i < strips.length; i++) {
    const strip = strips[i]
    if (Math.abs(wrappedDist(wrappedS, strip.s, lapLength)) <= strip.halfLen && Math.abs(lat - strip.lat) <= strip.halfWidth) {
      return i
    }
  }
  return -1
}

export function inTrickZone(wrappedS: number, zones: readonly TrickZone[], lapLength: number): number {
  for (let i = 0; i < zones.length; i++) {
    if (Math.abs(wrappedDist(wrappedS, zones[i].s, lapLength)) <= zones[i].halfLen) return i
  }
  return -1
}

export function seabedShortcutRange(points: readonly TrackPoint[] = grandPrixPath): { startS: number; endS: number; minLat: number } {
  const L = trackLength(points)
  return {
    startS: L * (642 / 749.27),
    endS: L * (668 / 749.27),
    minLat: 0.95,
  }
}

export function inSeabedShortcut(
  wrappedS: number,
  lat: number,
  boosting: boolean,
  range: { startS: number; endS: number; minLat: number },
): boolean {
  return boosting && wrappedS >= range.startS && wrappedS <= range.endS && lat >= range.minLat
}

// --- Rivals, Rubber-banding, Contact & Drafting (K2) ---------------------
export type RacerTrait = 'player' | 'steady' | 'lateBraker' | 'itemLover' | 'drafter' | 'rookie'

export type RacerProfile = {
  index: number
  id: string
  jersey: string
  ink: string
  number: '1' | '2' | '3' | '4' | '5' | '6'
  trait: RacerTrait
  baseSpeed: number
  preferredLat: number
  weight: number
}

export const RACER_PROFILES: readonly RacerProfile[] = [
  { index: 0, id: 'player', jersey: '#cbe86b', ink: '#4c7a12', number: '1', trait: 'player', baseSpeed: 9.0, preferredLat: 0, weight: 1.0 },
  { index: 1, id: 'cu-tu', jersey: '#ff745b', ink: '#b5482c', number: '2', trait: 'steady', baseSpeed: 8.85, preferredLat: -0.85, weight: 1.05 },
  { index: 2, id: 'ba-nam', jersey: '#499ff5', ink: '#2f66a8', number: '3', trait: 'lateBraker', baseSpeed: 8.95, preferredLat: 0.85, weight: 0.95 },
  { index: 3, id: 'ong-sau', jersey: '#f5b841', ink: '#8f5f00', number: '4', trait: 'itemLover', baseSpeed: 8.75, preferredLat: -1.35, weight: 1.1 },
  { index: 4, id: 'co-bay', jersey: '#c06ef3', ink: '#6b2e99', number: '5', trait: 'drafter', baseSpeed: 8.65, preferredLat: 1.35, weight: 0.9 },
  { index: 5, id: 'chu-tam', jersey: '#43c59e', ink: '#1d6e55', number: '6', trait: 'rookie', baseSpeed: 8.45, preferredLat: 0.25, weight: 1.0 },
]

export function rubberBandFactor(botTotal: number, playerTotal: number): number {
  const gap = botTotal - playerTotal
  if (gap > 25) return 0.96
  if (gap < -25) return 1.04
  return 1.0
}

export const DRAFT_REQUIRED_SEC = 1.2
export const DRAFT_BOOST_MS = 1000
export const DRAFT_MIN_GAP_M = 1.5
export const DRAFT_MAX_GAP_M = 8.0
export const DRAFT_LAT_TOLERANCE = 0.75

export function isDraftingBehind(
  selfTotal: number,
  selfLat: number,
  racers: readonly { total: number; lat: number }[],
  selfIndex: number,
): boolean {
  for (let i = 0; i < racers.length; i++) {
    if (i === selfIndex) continue
    const gap = racers[i].total - selfTotal
    if (gap >= DRAFT_MIN_GAP_M && gap <= DRAFT_MAX_GAP_M && Math.abs(racers[i].lat - selfLat) <= DRAFT_LAT_TOLERANCE) {
      return true
    }
  }
  return false
}

export function stepDraft(
  draftTimer: number,
  draftingBehind: boolean,
  dt: number,
): { nextTimer: number; triggered: boolean } {
  if (!draftingBehind) return { nextTimer: Math.max(0, draftTimer - dt * 1.5), triggered: false }
  const next = draftTimer + dt
  if (next >= DRAFT_REQUIRED_SEC) return { nextTimer: 0, triggered: true }
  return { nextTimer: next, triggered: false }
}

export type ContactState = {
  total: number
  lat: number
  speed: number
  weight?: number
}

export function resolveChairContact(racers: ContactState[], halfWidth = streetHalfWidth): boolean {
  let bumped = false
  for (let i = 0; i < racers.length; i++) {
    for (let j = i + 1; j < racers.length; j++) {
      const a = racers[i]
      const b = racers[j]
      if (Math.abs(a.total - b.total) < 1.1 && Math.abs(a.lat - b.lat) < 0.7) {
        bumped = true
        const wa = a.weight ?? 1
        const wb = b.weight ?? 1
        const totalW = wa + wb
        const speedScale = 1 + Math.min(0.6, Math.abs(a.speed - b.speed) / 10)
        const push = 0.25 * speedScale
        // If exactly aligned laterally, push apart deterministically by index.
        const sign = a.lat === b.lat ? (i < j ? -1 : 1) : Math.sign(a.lat - b.lat)
        a.lat = Math.max(-halfWidth, Math.min(halfWidth, a.lat + sign * push * (wb / totalW)))
        b.lat = Math.max(-halfWidth, Math.min(halfWidth, b.lat - sign * push * (wa / totalW)))
      }
    }
  }
  return bumped
}

export function botDesiredLat(
  profile: RacerProfile,
  wrappedS: number,
  currentLat: number,
  lapLength: number,
  rocks: readonly RockObstacle[],
  racers: readonly { total: number; lat: number }[],
  selfIndex: number,
  elapsedMs: number,
  rows: readonly LanternRow[],
): number {
  const phase = profile.index * 1.37 + 0.7
  let target = profile.preferredLat + 0.35 * Math.sin(elapsedMs / 2400 + phase)

  // Drafter seeks the closest rival slightly ahead.
  if (profile.trait === 'drafter') {
    for (let i = 0; i < racers.length; i++) {
      if (i === selfIndex) continue
      const gap = racers[i].total - racers[selfIndex].total
      if (gap > 2 && gap < 11) {
        target = racers[i].lat
        break
      }
    }
  }

  // Item lover steers toward upcoming gift lanterns.
  if (profile.trait === 'itemLover') {
    for (const row of rows) {
      const ahead = wrappedDist(row.s, wrappedS, lapLength)
      if (ahead > 1 && ahead < 12 && row.lats.length > 0) {
        let nearest = row.lats[0]
        for (const l of row.lats) if (Math.abs(l - currentLat) < Math.abs(nearest - currentLat)) nearest = l
        target = nearest
        break
      }
    }
  }

  // Avoid rocks ahead.
  for (const rock of rocks) {
    const ahead = wrappedDist(rock.s, wrappedS, lapLength)
    if (ahead > -0.5 && ahead < 8 && Math.abs(target - rock.lat) < 1.1) {
      target = rock.lat >= 0 ? -1.45 : 1.45
    }
  }

  // Rookie wanders slightly more; steady stays closer to center.
  if (profile.trait === 'rookie') target += 0.25 * Math.sin(elapsedMs / 1100 + phase)
  return Math.max(-streetHalfWidth + 0.35, Math.min(streetHalfWidth - 0.35, target))
}

// --- Items & Seeded Position-Weighted Rolls (K3) -------------------------
export type RaceItemId = 'thermos' | 'thermos3' | 'shuttlecock' | 'mangoPeel' | 'kiteTow' | 'bicycleBell' | 'xuPouch'

export const KITE_TOW_MS = 3000
export const SHUTTLE_WOBBLE_MS = 800
export const PEEL_WOBBLE_MS = 600
export const BELL_RANGE_M = 4
export const LANTERN_RESPAWN_MS = 3000
export const THERMOS_BOOST_MS = 1100
export const TAILWIND_BOOST_MS = 800
export const TRICK_BOOST_MS = 600

export function nextRaceSeed(seed: number): number {
  return (Math.imul(seed >>> 0, 1664525) + 1013904223) >>> 0
}

export function isCatchUpItem(item: RaceItemId): boolean {
  return item === 'thermos' || item === 'thermos3' || item === 'kiteTow'
}

export function rollRaceItem(
  seed: number,
  place: number,
  totalRacers: number,
  lapProgress: number,
): { item: RaceItemId; nextSeed: number } {
  const next = nextRaceSeed(seed)
  const r = (next >>> 8) / 16777216
  const clampedPlace = Math.max(1, Math.min(totalRacers, Math.floor(place)))
  const isLast = clampedPlace >= totalRacers
  const canKite = lapProgress < 0.85

  let table: readonly [RaceItemId, number][]
  if (clampedPlace === 1) {
    table = [
      ['mangoPeel', 0.32],
      ['bicycleBell', 0.26],
      ['xuPouch', 0.22],
      ['shuttlecock', 0.12],
      ['thermos', 0.08],
    ]
  } else if (clampedPlace === 2) {
    table = [
      ['shuttlecock', 0.30],
      ['bicycleBell', 0.22],
      ['thermos', 0.24],
      ['xuPouch', 0.16],
      ['mangoPeel', 0.08],
    ]
  } else if (isLast) {
    // Last place (or 3rd of 3): strong catch-up weighting (>= 70% thermos/thermos3/kiteTow).
    table = canKite
      ? [
          ['kiteTow', 0.38],
          ['thermos3', 0.34],
          ['thermos', 0.12],
          ['xuPouch', 0.10],
          ['shuttlecock', 0.06],
        ]
      : [
          ['thermos3', 0.48],
          ['thermos', 0.28],
          ['xuPouch', 0.14],
          ['shuttlecock', 0.10],
        ]
  } else {
    // 3rd–5th in a 6-racer pack: >= 65% catch-up items (thermos / kiteTow).
    table = canKite
      ? [
          ['thermos', 0.42],
          ['kiteTow', 0.24],
          ['shuttlecock', 0.18],
          ['xuPouch', 0.10],
          ['bicycleBell', 0.06],
        ]
      : [
          ['thermos', 0.56],
          ['shuttlecock', 0.22],
          ['xuPouch', 0.14],
          ['bicycleBell', 0.08],
        ]
  }

  let acc = 0
  for (const [item, weight] of table) {
    acc += weight
    if (r < acc) return { item, nextSeed: next }
  }
  return { item: table[table.length - 1][0], nextSeed: next }
}

export function decideBotItemUse(
  item: RaceItemId | null,
  selfIndex: number,
  racers: readonly { total: number; lat: number }[],
  lapLength: number,
  incomingThreat: boolean,
  onStraight: boolean,
): boolean {
  if (!item) return false
  const self = racers[selfIndex]
  if (!self) return false

  if (item === 'xuPouch' || item === 'kiteTow') return true
  if (item === 'thermos' || item === 'thermos3') return onStraight

  if (item === 'bicycleBell') {
    if (incomingThreat) return true
    for (let i = 0; i < racers.length; i++) {
      if (i === selfIndex) continue
      const gap = racers[i].total - self.total
      if (gap > 0 && gap <= BELL_RANGE_M) return true
    }
    return false
  }

  if (item === 'shuttlecock') {
    for (let i = 0; i < racers.length; i++) {
      if (i === selfIndex) continue
      const gap = racers[i].total - self.total
      if (gap >= 3 && gap <= 12 && Math.abs(racers[i].lat - self.lat) <= 1.2) return true
    }
    return false
  }

  if (item === 'mangoPeel') {
    for (let i = 0; i < racers.length; i++) {
      if (i === selfIndex) continue
      const behind = self.total - racers[i].total
      if (behind > 0.5 && behind <= 5 && Math.abs(racers[i].lat - self.lat) <= 1.1) return true
    }
    return false
  }

  void lapLength
  return false
}
