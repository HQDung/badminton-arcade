// Pure Binh Minh Grand Prix kart-style gameplay rules: speed model, push-off
// start, carve drift, soft edge/rock penalties, drafting, rivals, and items.
// No Babylon or DOM imports.
import {
  driftLat,
  grandPrixPath,
  nextEdgeStuck,
  pointAt,
  streetHalfWidth,
  trackLength,
  type RockObstacle,
  type TrackPoint,
} from '../track/grandPrix.ts'

export type PaceClass = 'stroll' | 'brisk' | 'express'

export const PACE_CLASS_MULTIPLIERS: Record<PaceClass, number> = {
  stroll: 0.85,
  brisk: 1.0,
  express: 1.15,
}

export const BASE_RACE_SPEED = 9
export const BOOST_MULTIPLIER = 1.35
const KITE_MULTIPLIER = 1.35
export const DRAFT_MULTIPLIER = 1.1
export const RUMBLE_ZONE_WIDTH = 0.45
export const RUMBLE_SPEED_FACTOR = 0.7
export const ROCK_WOBBLE_MS = 600
export const ROCK_SPEED_FACTOR = 0.35
export const ROCK_XU_DROP = 2
export const XU_SPEED_CAP = 10
const XU_SPEED_PER_COIN = 0.01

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

/**
 * Start-gate light state synced to the countdown and push-off window:
 * 1 = amber wait, 3 = cyan push-off window (1350..1600 ms remaining), 2 = green go.
 */
export function startLightStateForCountdown(remainingMs: number, countdownActive: boolean): 1 | 2 | 3 {
  if (!countdownActive || remainingMs <= 0) return 2
  return isPushOffWindowOpen(remainingMs) ? 3 : 1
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
export const CARVE_STEER_THRESHOLD = 0.55
const CARVE_RELEASE_THRESHOLD = 0.35
export const CARVE_ENGAGE_SEC = 0.22
export const CARVE_MIN_SPEED = 6
export const CARVE_LEVEL_SEC = [0.35, 0.80, 1.35] as const
export const CARVE_BOOST_MS = [0, 600, 1150, 1750] as const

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

/** At the rail, inward steering takes priority over outward corner drift. */
export function onlineRaceLat(lat: number, turn: number, steer: number, dt: number, speed: number, carving = false) {
  const escaping = isInRumbleZone(lat) && lat * steer < 0
  const corner = escaping && lat * turn < 0 ? 0 : turn
  const next = driftLat(lat, corner, steer, dt, speed, carving ? 0.099 : 0.18)
  return Math.max(-streetHalfWidth, Math.min(streetHalfWidth, next))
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
  if (points !== grandPrixPath) {
    return [0.06, 0.22, 0.42, 0.69, 0.88].map((frac) => ({
      s: L * frac,
      lat: 0,
      halfLen: 3.8,
      halfWidth: 1.15,
    }))
  }
  // Long east straight (after start climb), top of spiral exit, beach ramp climb.
  return [
    { s: L * (34 / 749.27), lat: 0, halfLen: 3.5, halfWidth: 1.05 },
    { s: L * (374 / 749.27), lat: 0, halfLen: 3.5, halfWidth: 1.05 },
    { s: L * (716 / 749.27), lat: 0, halfLen: 3.5, halfWidth: 1.05 },
  ]
}

export function trickZones(points: readonly TrackPoint[] = grandPrixPath): TrickZone[] {
  const L = trackLength(points)
  if (points !== grandPrixPath) {
    return [0.16, 0.34, 0.72, 0.78, 0.84, 0.90].map((frac) => ({
      s: L * frac,
      halfLen: 6.5,
      label: 'crest' as const,
    }))
  }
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
  if (points !== grandPrixPath) {
    return [
      { s: L * 0.08, lats: [-1.55, 0, 1.55] },
      { s: L * 0.25, lats: [-1.65, -0.55, 0.55, 1.65] },
      { s: L * 0.44, lats: [-1.55, 0, 1.55] },
      { s: L * 0.71, lats: [-1.65, -0.55, 0.55, 1.65] },
      { s: L * 0.89, lats: [-1.55, 0, 1.55] },
    ]
  }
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

/**
 * Cue state for the seabed shortcut lead-in markers at 16m and 6m before startS.
 * Returns hollow (filled: false) when lacking boost/kiteActive, solid when ready.
 */
export function shortcutCueState(
  wrappedS: number,
  hasBoostOrKite: boolean,
  range: { startS: number; endS: number; minLat: number },
): { active: boolean; filled: boolean; distanceToStart: number } {
  const distanceToStart = range.startS - wrappedS
  const active = distanceToStart >= 0 && distanceToStart <= 20
  return { active, filled: active && hasBoostOrKite, distanceToStart }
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
const DRAFT_MIN_GAP_M = 1.5
const DRAFT_MAX_GAP_M = 8.0
const DRAFT_LAT_TOLERANCE = 0.75

/**
 * Returns the index of the closest rival ahead satisfying the drafting cone
 * (1.5..8.0 m ahead, |lat diff| <= 0.75 m), or -1 if none. Zero-allocation.
 */
export function closestDraftTarget(
  selfTotal: number,
  selfLat: number,
  racers: readonly { total: number; lat: number }[],
  selfIndex: number,
  activeCount = racers.length,
): number {
  let bestIdx = -1
  let bestGap = Infinity
  const count = Math.min(racers.length, activeCount)
  for (let i = 0; i < count; i++) {
    if (i === selfIndex) continue
    const gap = racers[i].total - selfTotal
    if (gap >= DRAFT_MIN_GAP_M && gap <= DRAFT_MAX_GAP_M && Math.abs(racers[i].lat - selfLat) <= DRAFT_LAT_TOLERANCE) {
      if (gap < bestGap) {
        bestGap = gap
        bestIdx = i
      }
    }
  }
  return bestIdx
}

export function isDraftingBehind(
  selfTotal: number,
  selfLat: number,
  racers: readonly { total: number; lat: number }[],
  selfIndex: number,
  activeCount = racers.length,
): boolean {
  return closestDraftTarget(selfTotal, selfLat, racers, selfIndex, activeCount) >= 0
}

/** Number of rim spark branches for a carve/drift tier (0..3). */
export function driftBranchCount(level: number): 0 | 1 | 2 | 3 {
  if (level >= 3) return 3
  if (level === 2) return 2
  if (level === 1) return 1
  return 0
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

export const CONTACT_COOLDOWN_MS = 220
export const CONTACT_DAMPING = 7.5
export const CONTACT_LEAN_DAMPING = 10.0
export const CONTACT_YIELD_MS = 650
export const CONTACT_YIELD_OFFSET_M = 0.9
export const CONTACT_MAX_BUMP_VEL = 3.8

export type ContactState = {
  total: number
  lat: number
  speed: number
  weight?: number
  /** Smooth lateral bump velocity (m/s) applied with exponential damping. */
  bumpVel?: number
  /** Short visual roll/lean impulse (rad, decays toward 0). */
  bumpLean?: number
  /** Temporary AI lane yield offset (m) after contact so bots don't immediately re-press into the player. */
  yieldLat?: number
  /** Monotonic timestamp (ms) until which AI keeps yielding its lane after contact. */
  yieldUntil?: number
}

export function advanceRaceCar(car: Pick<ContactState, 'speed' | 'total'>, target: number, dt: number, distanceScale = 1) {
  car.speed += (target - car.speed) * Math.min(1, dt * 3.4)
  car.total += car.speed * distanceScale * dt
}

export type ContactOptions = {
  dt?: number
  nowMs?: number
  pairCooldowns?: Map<number, number>
  skip?: (index: number) => boolean
}

export function resolveChairContact(
  racers: ContactState[],
  halfWidth = streetHalfWidth,
  opts?: ContactOptions,
): boolean {
  let bumped = false
  const smooth = opts !== undefined
  const dt = smooth ? Math.max(0.001, Math.min(0.05, opts.dt ?? 1 / 60)) : 0
  const nowMs = opts?.nowMs ?? 0
  const cooldowns = opts?.pairCooldowns

  for (let i = 0; i < racers.length; i++) {
    if (opts?.skip?.(i)) continue
    for (let j = i + 1; j < racers.length; j++) {
      if (opts?.skip?.(j)) continue
      const a = racers[i]
      const b = racers[j]
      const dx = a.lat - b.lat
      if (Math.abs(a.total - b.total) < 1.1 && Math.abs(dx) < 0.7) {
        bumped = true
        const wa = a.weight ?? 1
        const wb = b.weight ?? 1
        const totalW = wa + wb
        const shareA = wb / totalW
        const shareB = wa / totalW
        const speedScale = 1 + Math.min(0.6, Math.abs(a.speed - b.speed) / 10)
        // If exactly aligned laterally, push apart deterministically by index.
        const sign = dx === 0 ? (i < j ? -1 : 1) : Math.sign(dx)

        if (!smooth) {
          // Legacy instant separation kept for stateless unit tests.
          const push = 0.25 * speedScale
          a.lat = Math.max(-halfWidth, Math.min(halfWidth, a.lat + sign * push * shareA))
          b.lat = Math.max(-halfWidth, Math.min(halfWidth, b.lat - sign * push * shareB))
          continue
        }

        const key = i * 64 + j
        const coolUntil = cooldowns?.get(key) ?? 0
        const overlap = 0.7 - Math.abs(dx)

        if (nowMs >= coolUntil) {
          // Fresh contact: apply damped lateral impulse + brief lean + AI lane yield.
          const impulse = 2.6 * speedScale
          a.bumpVel = Math.max(-CONTACT_MAX_BUMP_VEL, Math.min(CONTACT_MAX_BUMP_VEL, (a.bumpVel ?? 0) + sign * impulse * shareA))
          b.bumpVel = Math.max(-CONTACT_MAX_BUMP_VEL, Math.min(CONTACT_MAX_BUMP_VEL, (b.bumpVel ?? 0) - sign * impulse * shareB))
          a.bumpLean = Math.max(-0.16, Math.min(0.16, (a.bumpLean ?? 0) - sign * 0.11 * shareA))
          b.bumpLean = Math.max(-0.16, Math.min(0.16, (b.bumpLean ?? 0) + sign * 0.11 * shareB))
          a.yieldLat = sign * CONTACT_YIELD_OFFSET_M
          a.yieldUntil = nowMs + CONTACT_YIELD_MS
          b.yieldLat = -sign * CONTACT_YIELD_OFFSET_M
          b.yieldUntil = nowMs + CONTACT_YIELD_MS
          cooldowns?.set(key, nowMs + CONTACT_COOLDOWN_MS)
        }

        // Gentle proportional overlap separation (no hard teleport or wall ping-pong).
        const sep = Math.min(0.06, overlap * 0.22 * Math.min(1, dt * 20))
        a.lat = Math.max(-halfWidth, Math.min(halfWidth, a.lat + sign * sep * shareA))
        b.lat = Math.max(-halfWidth, Math.min(halfWidth, b.lat - sign * sep * shareB))
      }
    }
  }
  return bumped
}

/** Integrate damped lateral bump velocity and visual lean without bouncing off road edges. */
export function stepChairContactMotion(
  state: ContactState,
  dt: number,
  halfWidth = streetHalfWidth,
): void {
  const safeDt = Math.max(0, Math.min(0.05, dt))
  const vel = state.bumpVel ?? 0
  if (vel !== 0) {
    const nextLat = state.lat + vel * safeDt
    if (nextLat >= halfWidth) {
      state.lat = halfWidth
      state.bumpVel = 0
    } else if (nextLat <= -halfWidth) {
      state.lat = -halfWidth
      state.bumpVel = 0
    } else {
      state.lat = nextLat
      const damped = vel * Math.exp(-CONTACT_DAMPING * safeDt)
      state.bumpVel = Math.abs(damped) < 0.02 ? 0 : damped
    }
  }
  const lean = state.bumpLean ?? 0
  if (lean !== 0) {
    const dampedLean = lean * Math.exp(-CONTACT_LEAN_DAMPING * safeDt)
    state.bumpLean = Math.abs(dampedLean) < 0.002 ? 0 : dampedLean
  }
}

export type BotAction = 'cruise' | 'draft' | 'overtake' | 'driftCharge' | 'driftRelease' | 'avoid'

export type BotDecision = {
  targetLat: number
  carveSteer: number
  action: BotAction
}

export type BotDecisionContext = {
  activeCount?: number
  draftBoosting?: boolean
  carveActive?: boolean
  turnNow?: number
  turnAhead?: number
  seed?: number
  halfWidth?: number
}

const DEFAULT_BOT_DECISION: BotDecision = { targetLat: 0, carveSteer: 0, action: 'cruise' }
const DRAFT_OVERTAKE_GAP_M = 2.6
const DRAFT_SEEK_MAX_GAP_M = 11.0
const DRAFT_PASS_OFFSET_M = 1.35
const DRIFT_ENTER_TURN_NOW = 0.08
const DRIFT_ENTER_TURN_AHEAD = 0.11
const DRIFT_EXIT_TURN_NOW = 0.055
const DRIFT_EXIT_TURN_AHEAD = 0.08

function isPassingLaneClear(
  candidateLat: number,
  wrappedS: number,
  selfTotal: number,
  lapLength: number,
  rocks: readonly RockObstacle[],
  racers: readonly { total: number; lat: number }[],
  selfIndex: number,
  activeCount: number,
  safeHalf: number,
): boolean {
  if (Math.abs(candidateLat) > safeHalf) return false
  for (let i = 0; i < rocks.length; i++) {
    const rock = rocks[i]
    const ahead = wrappedDist(rock.s, wrappedS, lapLength)
    if (ahead > -0.5 && ahead < 9.0 && Math.abs(candidateLat - rock.lat) < 1.15) return false
  }
  for (let i = 0; i < activeCount; i++) {
    if (i === selfIndex) continue
    const other = racers[i]
    if (Math.abs(other.total - selfTotal) < 2.2 && Math.abs(candidateLat - other.lat) < 0.85) return false
  }
  return true
}

/**
 * Zero-allocation rival AI decision step.
 * - 'drafter': seeks slipstream behind the closest rival ahead, then pulls out
 *   to overtake on a clear lane once drafting boost is active or close behind.
 * - 'lateBraker': charges carve drift into corners (using turnNow/turnAhead)
 *   and releases on corner exit for real stepCarve mini-turbo boosts.
 * Rock and edge avoidance always take priority. No free speed is granted.
 */
export function stepBotDecisionInto(
  out: BotDecision,
  profile: RacerProfile,
  wrappedS: number,
  currentLat: number,
  lapLength: number,
  rocks: readonly RockObstacle[],
  racers: readonly { total: number; lat: number }[],
  selfIndex: number,
  elapsedMs: number,
  rows: readonly LanternRow[],
  ctx?: BotDecisionContext,
): BotDecision {
  const activeCount = Math.min(racers.length, ctx?.activeCount ?? racers.length)
  const halfWidth = ctx?.halfWidth ?? streetHalfWidth
  const safeHalf = halfWidth - 0.35
  const passSafeHalf = Math.max(0.5, halfWidth - 0.45)
  const seed = ctx?.seed ?? 0
  const phase = profile.index * 1.37 + 0.7
  const selfTotal = racers[selfIndex]?.total ?? wrappedS

  let target = profile.preferredLat + 0.35 * Math.sin(elapsedMs / 2400 + phase)
  let action: BotAction = 'cruise'
  let carveSteer = 0

  // Drafter: tuck into slipstream cone, then overtake on a clear lane once boost triggers or close.
  if (profile.trait === 'drafter') {
    let leadIdx = -1
    let leadGap = Infinity
    for (let i = 0; i < activeCount; i++) {
      if (i === selfIndex) continue
      const gap = racers[i].total - selfTotal
      if (gap >= 1.4 && gap <= DRAFT_SEEK_MAX_GAP_M && gap < leadGap) {
        leadGap = gap
        leadIdx = i
      }
    }
    if (leadIdx >= 0) {
      const leadLat = racers[leadIdx].lat
      const shouldOvertake = Boolean(ctx?.draftBoosting) || leadGap <= DRAFT_OVERTAKE_GAP_M
      if (shouldOvertake) {
        const leftCand = Math.max(-passSafeHalf, Math.min(passSafeHalf, leadLat + DRAFT_PASS_OFFSET_M))
        const rightCand = Math.max(-passSafeHalf, Math.min(passSafeHalf, leadLat - DRAFT_PASS_OFFSET_M))
        const leftOk = Math.abs(leftCand - leadLat) >= 0.9 &&
          isPassingLaneClear(leftCand, wrappedS, selfTotal, lapLength, rocks, racers, selfIndex, activeCount, passSafeHalf)
        const rightOk = Math.abs(rightCand - leadLat) >= 0.9 &&
          isPassingLaneClear(rightCand, wrappedS, selfTotal, lapLength, rocks, racers, selfIndex, activeCount, passSafeHalf)
        if (leftOk && rightOk) {
          const leftRoom = passSafeHalf - Math.abs(leftCand)
          const rightRoom = passSafeHalf - Math.abs(rightCand)
          if (Math.abs(leftRoom - rightRoom) > 0.15) {
            target = leftRoom >= rightRoom ? leftCand : rightCand
          } else {
            // Seeded deterministic tie-break so identical seeds reproduce the exact passing choice.
            const tieLeft = (((seed >>> 0) ^ Math.imul(profile.index + 1, 2654435761)) & 1) === 0
            target = tieLeft ? leftCand : rightCand
          }
          action = 'overtake'
        } else if (leftOk) {
          target = leftCand
          action = 'overtake'
        } else if (rightOk) {
          target = rightCand
          action = 'overtake'
        } else {
          // Neither passing lane is clear: stay safely tucked behind.
          target = leadLat
          action = 'draft'
        }
      } else {
        target = leadLat
        action = 'draft'
      }
    }
  }

  // Item lover steers toward upcoming gift lanterns.
  if (profile.trait === 'itemLover') {
    for (let i = 0; i < rows.length; i++) {
      const row = rows[i]
      const ahead = wrappedDist(row.s, wrappedS, lapLength)
      if (ahead > 1 && ahead < 12 && row.lats.length > 0) {
        let nearest = row.lats[0]
        for (let j = 1; j < row.lats.length; j++) {
          const l = row.lats[j]
          if (Math.abs(l - currentLat) < Math.abs(nearest - currentLat)) nearest = l
        }
        target = nearest
        break
      }
    }
  }

  // Avoid rocks ahead (always overrides drafting/overtaking/drifting).
  let avoidingRock = false
  for (let i = 0; i < rocks.length; i++) {
    const rock = rocks[i]
    const ahead = wrappedDist(rock.s, wrappedS, lapLength)
    if (ahead > -0.5 && ahead < 8 && Math.abs(target - rock.lat) < 1.1) {
      target = rock.lat >= 0 ? -1.45 : 1.45
      avoidingRock = true
      action = 'avoid'
    }
  }

  // Late braker: charge drift through corners and release cleanly on exit.
  if (profile.trait === 'lateBraker') {
    const turnNow = ctx?.turnNow ?? 0
    const turnAhead = ctx?.turnAhead ?? 0
    const absNow = Math.abs(turnNow)
    const absAhead = Math.abs(turnAhead)
    const carving = Boolean(ctx?.carveActive)
    const nearEdge = Math.abs(currentLat) > halfWidth - 0.55
    if (avoidingRock || nearEdge) {
      carveSteer = 0
    } else if (absNow >= DRIFT_ENTER_TURN_NOW || absAhead >= DRIFT_ENTER_TURN_AHEAD) {
      const turn = absNow >= DRIFT_ENTER_TURN_NOW ? turnNow : turnAhead
      const sign = turn >= 0 ? 1 : -1
      const apexLat = sign * Math.min(1.05, halfWidth - 0.7)
      // Only hug the apex if the inside line does not head into a rock.
      let apexBlocked = false
      for (let i = 0; i < rocks.length; i++) {
        const rock = rocks[i]
        const ahead = wrappedDist(rock.s, wrappedS, lapLength)
        if (ahead > -0.5 && ahead < 8 && Math.abs(apexLat - rock.lat) < 1.1) {
          apexBlocked = true
          break
        }
      }
      if (!apexBlocked) target = apexLat
      carveSteer = sign * 0.9
      action = 'driftCharge'
    } else if (carving && absNow < DRIFT_EXIT_TURN_NOW && absAhead < DRIFT_EXIT_TURN_AHEAD) {
      // Corner exit: drop steer below CARVE_RELEASE_THRESHOLD to trigger real boost.
      carveSteer = 0
      action = 'driftRelease'
    } else {
      carveSteer = Math.max(-0.4, Math.min(0.4, (target - currentLat) * 1.4))
    }
  }

  // Rookie wanders slightly more; steady stays closer to center.
  if (profile.trait === 'rookie') target += 0.25 * Math.sin(elapsedMs / 1100 + phase)
  target = Math.max(-safeHalf, Math.min(safeHalf, target))

  if (profile.trait !== 'lateBraker') {
    carveSteer = Math.max(-1, Math.min(1, (target - currentLat) * 2.2))
  }

  out.targetLat = target
  out.carveSteer = carveSteer
  out.action = action
  return out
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
  return stepBotDecisionInto(
    DEFAULT_BOT_DECISION,
    profile,
    wrappedS,
    currentLat,
    lapLength,
    rocks,
    racers,
    selfIndex,
    elapsedMs,
    rows,
  ).targetLat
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
