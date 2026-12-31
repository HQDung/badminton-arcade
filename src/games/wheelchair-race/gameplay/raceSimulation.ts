import { createRaceJump, raceJumpButton, raceRampPositions, stepRaceJump, type RaceJump, RACE_JUMP_TUNING } from './raceJump.ts'
import {
  advanceRaceCar, botDesiredLat, computeTopSpeed, createCarveState, DRAFT_BOOST_MS, extendBoostUntil, isDraftingBehind, isInRumbleZone, lanternRows,
  RACER_PROFILES, resolveChairContact, ROCK_WOBBLE_MS, ROCK_XU_DROP, stepCarve, stepChairContactMotion, stepDraft,
  hitsTailwindStrip, inSeabedShortcut, seabedShortcutRange, tailwindStrips, TAILWIND_BOOST_MS, type ContactState, type LanternRow, type PaceClass, type TailwindStrip,
} from './raceRules.ts'
import {
  createManualDriftState,
  driftTurboMultiplier,
  magnetPickupInRange,
  resetManualDriftState,
  stepFreeDrive,
  stepManualDrift,
  type ManualDriftState,
} from './raceTuning.ts'
import {
  pointAt, rockBlocks, rockObstacles, slopeFactor, streetHalfWidth, trackLength, turnDelta, type RockObstacle, type TrackPoint,
} from '../track/grandPrix.ts'
import { trackPathFor, type RaceTrackId } from '../track/tracks.ts'

import {
  computeKiteSegment, evaluateTakeoffSpeed, isInKiteFlightGap, KITE_RESCUE_FALL_SEC,
  KITE_RESCUE_SPEED_FACTOR, KITE_WIND_BOOST_MS, kiteLaneOffsetForLap, kiteMinTakeoffSpeed, type KiteSegment,
} from './raceKite.ts'

import { createRaceItems, stepRaceItems, type RaceItemSnapshot } from './raceSimulationItems.ts'

export const raceTickMs = 50
export type RaceInput = { steer: number; throttle?: number; brake?: number; drift?: boolean; driftCancel?: boolean }
export type SimulationSeat = { id: string; pace?: PaceClass }
export type SimulationCar = ContactState & RaceItemSnapshot & {
  id: string
  bot: boolean
  pace: PaceClass
  heading: number
  yawRate: number
  velS: number
  velLat: number
  lap: number
  finishTick: number | null
  humanFinish?: boolean
  carve: ReturnType<typeof createCarveState>
  manualDrift: ManualDriftState
  turboUntil: number
  turboLevel: 0 | 1 | 2
  boostUntil: number
  draftTimer: number
  draftBoostUntil: number
  drafting: boolean
  kiteUntil: number
  xuCount: number
  coinMask: number
  coinsCollected: number
  pickupSeq: number
  strip: number
  wobbleUntil: number
  fallSec?: number
  jump: RaceJump
  lastTrickZone: number
  trickUntil: number
  driftReleaseTick: number
  driftReleaseLevel: 0 | 1 | 2 | 3
}
export type RaceSimulation = {
  tick: number
  laps: number
  trackId: RaceTrackId
  points: readonly TrackPoint[]
  length: number
  kite: KiteSegment
  ramps: readonly number[]
  rocks: readonly RockObstacle[]
  strips: readonly TailwindStrip[]
  rows: readonly LanternRow[]
  lanterns: readonly { s: number; lat: number }[]
  coinS: readonly number[]
  shortcut: ReturnType<typeof seabedShortcutRange>
  cars: SimulationCar[]
  order: string[]
  pairCooldowns: Map<number, number>
  botOffset: number
  items: ReturnType<typeof createRaceItems>
}

export function createRaceSimulation(
  seats: readonly SimulationSeat[],
  seed: number,
  fieldSize = 6,
  laps = 1,
  trackId: RaceTrackId = 'city',
): RaceSimulation {
  if (!Number.isInteger(fieldSize) || fieldSize < 2 || fieldSize > 6 || seats.length < 2 || seats.length > fieldSize
    || !Number.isInteger(laps) || laps < 1 || laps > 3 || new Set(seats.map(seat => seat.id)).size !== seats.length
    || seats.some(seat => !seat.id || seat.id.startsWith('bot:'))) throw new RangeError('Invalid race grid')
  const points = trackPathFor(trackId)
  const length = trackLength(points)
  const kite = computeKiteSegment(points)
  const rocks = rockObstacles(points)
  const strips = tailwindStrips(points)
  const rows = lanternRows(points)
  const lanterns = rows.flatMap(row => row.lats.map(lat => ({ s: row.s, lat })))
  const coinS = Array.from({ length: 50 }, (_, i) => length * i / 50)
  const cars = Array.from({ length: fieldSize }, (_, index): SimulationCar => ({
    id: seats[index]?.id ?? `bot:${index}`,
    bot: index >= seats.length,
    pace: seats[index]?.pace ?? 'brisk',
    total: -Math.floor(index / 2) * 2.5,
    lat: index % 2 === 0 ? -1 : 1,
    speed: 0, heading: 0, yawRate: 0, velS: 0, velLat: 0, lap: 0, finishTick: null, carve: createCarveState(), manualDrift: createManualDriftState(), turboUntil: 0, turboLevel: 0, boostUntil: 0,
    draftTimer: 0, draftBoostUntil: 0, drafting: false, wobbleUntil: 0,
    kiteUntil: 0, xuCount: 0, coinMask: 0, coinsCollected: 0, pickupSeq: 0, strip: -1, item: null, charges: 0, itemReadyAt: 0, usedItem: null, itemUseCount: 0, jump: createRaceJump(), lastTrickZone: -1, trickUntil: 0, driftReleaseTick: 0, driftReleaseLevel: 0,
  }))
  return {
    tick: 0, laps, trackId, points, length, kite, ramps: raceRampPositions(points, kite), rocks, strips, rows, lanterns, coinS, shortcut: seabedShortcutRange(points),
    cars, order: cars.map(car => car.id), pairCooldowns: new Map(), botOffset: seed >>> 0,
    items: createRaceItems(seed, lanterns.length),
  }
}

/** Accept only a fresh input edge while the authoritative car has just left a lip. */
export function triggerSimulationTrick(state: RaceSimulation, car: SimulationCar): boolean {
  if (car.finishTick !== null || car.fallSec !== undefined) return false
  if (!raceJumpButton(car.jump, true)) return false
  resetManualDriftState(car.manualDrift)
  car.carve.active = false
  car.carve.level = 0
  car.trickUntil = state.tick * raceTickMs + RACE_JUMP_TUNING.spinSec * 1000
  return true
}

/** Advance exactly one authoritative tick. Inputs are keyed by server-assigned seat IDs. */
export function stepRaceSimulation(state: RaceSimulation, inputs: ReadonlyMap<string, RaceInput>) {
  const { points, length, kite, rocks, strips, rows, coinS } = state
  const now = ++state.tick * raceTickMs
  const dt = raceTickMs / 1000
  for (const [index, car] of state.cars.entries()) {
    if (car.finishTick !== null) continue
    const previousTotal = car.total
    if (car.fallSec !== undefined) {
      car.fallSec += dt
      if (car.fallSec >= KITE_RESCUE_FALL_SEC) {
        car.fallSec = undefined
        car.total = car.lap * length + kite.gapEndS + 1
        car.speed = kiteMinTakeoffSpeed(car.pace) * KITE_RESCUE_SPEED_FACTOR
        car.heading = 0
        car.yawRate = 0
        car.velS = car.speed
        car.velLat = 0
        car.lat = 0
        car.wobbleUntil = Math.max(car.wobbleUntil, now + 900)
      }
      continue
    }
    const wrapped = ((car.total % length) + length) % length
    const here = pointAt(car.total, points)
    const inFlight = car.total >= 0 && isInKiteFlightGap(wrapped, kite)
    const hill = inFlight ? 1 : slopeFactor(pointAt(car.total + 3, points).y - here.y)
    const kiteTow = now < car.kiteUntil
    const rock = !inFlight && !kiteTow && rockBlocks(wrapped, car.lat, rocks, length)
    if (rock && now >= car.wobbleUntil) {
      car.wobbleUntil = now + ROCK_WOBBLE_MS
      car.speed *= 0.35
      car.velS *= 0.35
      car.velLat *= 0.35
      car.xuCount = Math.max(0, car.xuCount - ROCK_XU_DROP)
    }
    const strip = hitsTailwindStrip(wrapped, car.lat, strips, length)
    if (strip >= 0 && strip !== car.strip) car.boostUntil = extendBoostUntil(car.boostUntil, now, TAILWIND_BOOST_MS)
    car.strip = strip
    // Track coin pickups (+1% top speed per coin, capped at XU_SPEED_CAP in computeTopSpeed).
    if (car.total >= 0 && car.velS > 0) {
      for (let c = 0; c < coinS.length; c++) {
        const bit = 2 ** c
        if (Math.floor(car.coinMask / bit) % 2 === 1) continue
        if (magnetPickupInRange(wrapped, coinS[c], car.lat, length, kite.gapStartS, kite.gapEndS, true, 1.5, 0.85)) {
          car.coinMask += bit
          car.xuCount++
          car.coinsCollected++
          car.pickupSeq++
          break
        }
      }
    }
    // Drafting slipstream behind any active car ahead.
    const behindCar = !inFlight && !kiteTow && isDraftingBehind(car.total, car.lat, state.cars, index)
    const draft = stepDraft(car.draftTimer, behindCar, dt)
    car.draftTimer = draft.nextTimer
    car.drafting = behindCar
    if (draft.triggered) car.draftBoostUntil = extendBoostUntil(car.draftBoostUntil, now, DRAFT_BOOST_MS)

    const rawInput = inputs.get(car.id)
    const requested = rawInput?.steer ?? 0
    const steer = Number.isFinite(requested) ? Math.max(-1, Math.min(1, requested)) : 0
    // Legacy clients omit both throttle and brake and expect auto-drive; new clients send explicit values (0 stays stopped).
    const legacyDrive = rawInput !== undefined && rawInput.throttle === undefined && rawInput.brake === undefined
    const rawThrottle = legacyDrive ? 1 : (rawInput?.throttle ?? 0)
    const throttle = Number.isFinite(rawThrottle) ? Math.max(0, Math.min(1, rawThrottle)) : 0
    const rawBrake = rawInput?.brake ?? 0
    const brake = Number.isFinite(rawBrake) ? Math.max(0, Math.min(1, rawBrake)) : 0
    if (!car.bot) {
      if (rawInput?.driftCancel || !rawInput) raceJumpButton(car.jump, false, true)
      else if (rawInput.drift) triggerSimulationTrick(state, car)
      else raceJumpButton(car.jump, false)
    }
    const driftHeld = Boolean(rawInput?.drift) && !car.jump.consumed
    const rumble = !inFlight && isInRumbleZone(car.lat)
    let driftActive = false
    let driftSign = 0
    if (car.bot) {
      const carve = stepCarve(car.carve, { steer: 0, speed: car.speed, dt, onEdge: rumble, hitRock: rock })
      if (carve.boostMs) {
        car.boostUntil = extendBoostUntil(car.boostUntil, now, carve.boostMs)
        car.driftReleaseTick = state.tick
        car.driftReleaseLevel = carve.releasedLevel
      }
    } else {
      if (kiteTow || rawInput?.driftCancel) {
        resetManualDriftState(car.manualDrift)
        car.carve.active = false
        car.carve.level = 0
        car.carve.sign = 0
      } else {
        const manual = stepManualDrift(car.manualDrift, {
          driftHeld,
          steer,
          speed: car.speed,
          dt,
          onEdge: rumble,
          hitRock: rock,
          airborne: inFlight || car.jump.active,
        })
        car.carve.active = car.manualDrift.active
        car.carve.level = car.manualDrift.level
        car.carve.sign = car.manualDrift.sign
        driftActive = car.manualDrift.active
        driftSign = car.manualDrift.sign
        if (manual.boostMs > 0 && manual.releasedLevel > 0) {
          car.boostUntil = extendBoostUntil(car.boostUntil, now, manual.boostMs)
          car.turboUntil = extendBoostUntil(car.turboUntil, now, manual.boostMs)
          car.turboLevel = manual.releasedLevel >= car.turboLevel || now >= car.turboUntil ? manual.releasedLevel : car.turboLevel
          car.driftReleaseTick = state.tick
          car.driftReleaseLevel = manual.releasedLevel
        }
      }
    }
    if (now >= car.turboUntil) car.turboLevel = 0
    const turboActive = !car.bot && now < car.turboUntil && car.turboLevel > 0
    const profile = RACER_PROFILES[1 + (state.botOffset + index) % (RACER_PROFILES.length - 1)]
    const topSpeed = computeTopSpeed({
      slope: hill, xuCount: car.xuCount, kiteTow, paceClass: car.pace,
      boosting: now < car.boostUntil && !turboActive,
      drafting: now < car.draftBoostUntil,
      rumbleEdge: rumble,
      wobble: now < car.wobbleUntil,
    }) * (turboActive ? driftTurboMultiplier(car.turboLevel) : 1) * (car.bot ? profile.baseSpeed / 9 : 1)
    const distScale = inSeabedShortcut(wrapped, car.lat, now < car.boostUntil || kiteTow, state.shortcut) ? 1.24 : 1
    if (car.bot) {
      const desiredLat = botDesiredLat(profile, wrapped, car.lat, length, rocks, state.cars, index, now, rows)
      advanceRaceCar(car, topSpeed, dt, distScale)
      const nextLat = kiteTow ? car.lat * (1 - dt * 4) : car.lat + (desiredLat - car.lat) * dt * 3.2
      car.lat = Math.max(-streetHalfWidth, Math.min(streetHalfWidth, nextLat))
      car.velS = car.speed
      car.velLat = 0
      car.heading = 0
      car.yawRate = 0
    } else {
      const prevTotal = car.total
      stepFreeDrive(car, {
        steer,
        throttle,
        brake,
        maxSpeed: topSpeed,
        dt,
        trackTurn: inFlight ? 0 : turnDelta(here.yaw, pointAt(prevTotal, points).yaw),
        halfWidth: streetHalfWidth,
        distanceScale: distScale,
        airborne: inFlight || kiteTow || car.jump.active,
        driftActive,
        driftSign,
        turboBoost: turboActive,
      })
      const postTurn = inFlight ? 0 : turnDelta(here.yaw, pointAt(car.total, points).yaw)
      if (postTurn !== 0 && !inFlight && !kiteTow) {
        car.heading = turnDelta(0, car.heading - postTurn)
      }
    }

    const travelled = car.total - car.lap * length
    if (car.total >= 0 && car.velS > 0 && wrapped < kite.gapStartS && travelled >= kite.gapStartS &&
      !car.bot && !kiteTow && !evaluateTakeoffSpeed(car.speed, car.pace).sufficient) {
      car.total = car.lap * length + kite.gapStartS
      car.speed = 0
      car.velS = 0
      car.velLat = 0
      car.yawRate = 0
      car.fallSec = 0
      raceJumpButton(car.jump, false, true)
      car.bumpVel = 0
      car.bumpLean = 0
      continue
    }
    const trickLanded = stepRaceJump(car.jump, previousTotal, car.total, car.speed, dt, length, state.ramps, kite, true, car.fallSec !== undefined)
    if (trickLanded) {
      car.turboUntil = now + RACE_JUMP_TUNING.boostMs
      car.turboLevel = 1
      car.boostUntil = Math.max(car.boostUntil, car.turboUntil)
    }
    if (inFlight && wrapped < kite.awardS && travelled >= kite.awardS && !kiteTow &&
      Math.abs(car.lat - kiteLaneOffsetForLap(kite, car.lap)) <= kite.laneHalfWidth) {
      car.boostUntil = extendBoostUntil(car.boostUntil, now, KITE_WIND_BOOST_MS)
    }
    const nextLap = Math.min(state.laps, Math.floor(Math.max(0, car.total) / length))
    if (nextLap > car.lap && car.velS > 0) {
      car.lap = nextLap
      car.coinMask = 0
    }
    if (car.lap === state.laps) {
      car.finishTick = state.tick
      car.humanFinish = !car.bot
    }
  }
  resolveChairContact(state.cars, streetHalfWidth, {
    dt, nowMs: now, pairCooldowns: state.pairCooldowns, skip: index => state.cars[index].finishTick !== null || state.cars[index].fallSec !== undefined,
  })
  for (const car of state.cars) if (car.finishTick === null && car.fallSec === undefined) stepChairContactMotion(car, dt, streetHalfWidth)
  stepRaceItems(state, now, dt)
  state.order = [...state.cars].sort((a, b) =>
    (a.finishTick ?? Infinity) - (b.finishTick ?? Infinity) || b.total - a.total
  ).map(car => car.id)
}
