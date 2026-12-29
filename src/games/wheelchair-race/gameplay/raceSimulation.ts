import {
  advanceRaceCar, botDesiredLat, computeTopSpeed, createCarveState, DRAFT_BOOST_MS, extendBoostUntil, isDraftingBehind, isInRumbleZone, lanternRows, onlineRaceLat,
  RACER_PROFILES, resolveChairContact, ROCK_WOBBLE_MS, ROCK_XU_DROP, stepCarve, stepChairContactMotion, stepDraft,
  hitsTailwindStrip, tailwindStrips, TAILWIND_BOOST_MS, type ContactState, type LanternRow, type PaceClass, type TailwindStrip,
} from './raceRules.ts'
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
export type RaceInput = { steer: number }
export type SimulationSeat = { id: string; pace?: PaceClass }
export type SimulationCar = ContactState & RaceItemSnapshot & {
  id: string
  bot: boolean
  pace: PaceClass
  lap: number
  finishTick: number | null
  humanFinish?: boolean
  carve: ReturnType<typeof createCarveState>
  boostUntil: number
  draftTimer: number
  draftBoostUntil: number
  drafting: boolean
  kiteUntil: number
  xuCount: number
  coinMask: number
  strip: number
  wobbleUntil: number
  fallSec?: number
}
export type RaceSimulation = {
  tick: number
  laps: number
  trackId: RaceTrackId
  points: readonly TrackPoint[]
  length: number
  kite: KiteSegment
  rocks: readonly RockObstacle[]
  strips: readonly TailwindStrip[]
  rows: readonly LanternRow[]
  lanterns: readonly { s: number; lat: number }[]
  coinS: readonly number[]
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
  const coinS: number[] = []
  for (let i = 1; i <= 16; i++) {
    const s = (length * i) / 17
    if (!isInKiteFlightGap(s, kite)) coinS.push(s)
  }
  const cars = Array.from({ length: fieldSize }, (_, index): SimulationCar => ({
    id: seats[index]?.id ?? `bot:${index}`,
    bot: index >= seats.length,
    pace: seats[index]?.pace ?? 'brisk',
    total: -Math.floor(index / 2) * 2.5,
    lat: index % 2 === 0 ? -1 : 1,
    speed: 0, lap: 0, finishTick: null, carve: createCarveState(), boostUntil: 0,
    draftTimer: 0, draftBoostUntil: 0, drafting: false, wobbleUntil: 0,
    kiteUntil: 0, xuCount: 0, coinMask: 0, strip: -1, item: null, charges: 0, itemReadyAt: 0, usedItem: null, itemUseCount: 0,
  }))
  return {
    tick: 0, laps, trackId, points, length, kite, rocks, strips, rows, lanterns, coinS,
    cars, order: cars.map(car => car.id), pairCooldowns: new Map(), botOffset: seed >>> 0,
    items: createRaceItems(seed, lanterns.length),
  }
}

/** Advance exactly one authoritative tick. Inputs are keyed by server-assigned seat IDs. */
export function stepRaceSimulation(state: RaceSimulation, inputs: ReadonlyMap<string, RaceInput>) {
  const { points, length, kite, rocks, strips, rows, coinS } = state
  const now = ++state.tick * raceTickMs
  const dt = raceTickMs / 1000
  for (const [index, car] of state.cars.entries()) {
    if (car.finishTick !== null) continue
    if (car.fallSec !== undefined) {
      car.fallSec += dt
      if (car.fallSec >= KITE_RESCUE_FALL_SEC) {
        car.fallSec = undefined
        car.total = car.lap * length + kite.gapEndS + 1
        car.speed = kiteMinTakeoffSpeed(car.pace) * KITE_RESCUE_SPEED_FACTOR
        car.lat = 0
        car.wobbleUntil = Math.max(car.wobbleUntil, now + 900)
      }
      continue
    }
    const wrapped = ((car.total % length) + length) % length
    const here = pointAt(car.total, points)
    const inFlight = car.total >= 0 && isInKiteFlightGap(wrapped, kite)
    const hill = inFlight ? 1 : slopeFactor(pointAt(car.total + 1, points).y - here.y)
    const kiteTow = now < car.kiteUntil
    const rock = !inFlight && !kiteTow && rockBlocks(wrapped, car.lat, rocks, length)
    if (rock && now >= car.wobbleUntil) {
      car.wobbleUntil = now + ROCK_WOBBLE_MS
      car.speed *= 0.35
      car.xuCount = Math.max(0, car.xuCount - ROCK_XU_DROP)
    }
    const strip = hitsTailwindStrip(wrapped, car.lat, strips, length)
    if (strip >= 0 && strip !== car.strip) car.boostUntil = extendBoostUntil(car.boostUntil, now, TAILWIND_BOOST_MS)
    car.strip = strip
    // Track coin pickups (+1% top speed per coin, capped at XU_SPEED_CAP in computeTopSpeed).
    if (!inFlight && Math.abs(car.lat) < 0.95) {
      for (let c = 0; c < coinS.length; c++) {
        const bit = 1 << c
        if (car.coinMask & bit) continue
        const dist = Math.abs(wrapped - coinS[c])
        if (Math.min(dist, length - dist) < 1.5) {
          car.coinMask |= bit
          car.xuCount++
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

    const requested = inputs.get(car.id)?.steer ?? 0
    const steer = Number.isFinite(requested) ? Math.max(-1, Math.min(1, requested)) : 0
    const rumble = !inFlight && isInRumbleZone(car.lat)
    const carve = stepCarve(car.carve, { steer: car.bot ? 0 : steer, speed: car.speed, dt, onEdge: rumble, hitRock: rock })
    if (carve.boostMs) car.boostUntil = extendBoostUntil(car.boostUntil, now, carve.boostMs)
    const profile = RACER_PROFILES[1 + (state.botOffset + index) % (RACER_PROFILES.length - 1)]
    const desiredLat = car.bot ? botDesiredLat(profile, wrapped, car.lat, length, rocks, state.cars, index, now, rows) : 0
    advanceRaceCar(car, computeTopSpeed({
      slope: hill, xuCount: car.xuCount, kiteTow, paceClass: car.pace,
      boosting: now < car.boostUntil || now < car.draftBoostUntil,
      drafting: car.drafting,
      rumbleEdge: rumble,
      wobble: now < car.wobbleUntil,
    }) * (car.bot ? profile.baseSpeed / 9 : 1), dt)
    const nextLat = kiteTow ? car.lat * (1 - dt * 4) : car.bot
      ? car.lat + (desiredLat - car.lat) * dt * 3.2
      : onlineRaceLat(car.lat, inFlight ? 0 : turnDelta(here.yaw, pointAt(car.total, points).yaw), steer, dt, car.speed, car.carve.active)
    car.lat = Math.max(-streetHalfWidth, Math.min(streetHalfWidth, nextLat))

    const travelled = car.total - car.lap * length
    if (wrapped < kite.gapStartS && travelled >= kite.gapStartS &&
      !car.bot && !kiteTow && !evaluateTakeoffSpeed(car.speed, car.pace).sufficient) {
      car.total = car.lap * length + kite.gapStartS
      car.speed = 0
      car.fallSec = 0
      car.bumpVel = 0
      car.bumpLean = 0
      continue
    }
    if (inFlight && wrapped < kite.awardS && travelled >= kite.awardS && !kiteTow &&
      Math.abs(car.lat - kiteLaneOffsetForLap(kite, car.lap)) <= kite.laneHalfWidth) {
      car.boostUntil = extendBoostUntil(car.boostUntil, now, KITE_WIND_BOOST_MS)
    }
    const nextLap = Math.min(state.laps, Math.floor(Math.max(0, car.total) / length))
    if (nextLap > car.lap) {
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
