import {
  BELL_RANGE_M, decideBotItemUse, extendBoostUntil, KITE_TOW_MS, lanternRows, LANTERN_RESPAWN_MS,
  PEEL_WOBBLE_MS, rollRaceItem, SHUTTLE_WOBBLE_MS, THERMOS_BOOST_MS, wrappedDist, type RaceItemId,
} from './raceRules.ts'
import { streetHalfWidth, trackLength } from '../track/grandPrix.ts'
import { magnetPickupInRange } from './raceTuning.ts'
import type { RaceSimulation, SimulationCar } from './raceSimulation.ts'

const length = trackLength()
const lanterns = lanternRows().flatMap(row => row.lats.map(lat => ({ s: row.s, lat })))
export type RaceHazard = {
  kind: 'shuttlecock' | 'mangoPeel'
  owner: string
  s: number
  lat: number
  expires: number
}

export function createRaceItems(seed: number, lanternCount = lanterns.length) {
  return { seed, lanterns: Array.from({ length: lanternCount }, () => 0), hazards: [] as RaceHazard[] }
}

export function useSimulationItem(state: RaceSimulation, car: SimulationCar, now: number) {
  const item = car.item
  if (car.finishTick !== null || car.fallSec !== undefined || !item || now < car.itemReadyAt) return
  if (item === 'shuttlecock' || item === 'mangoPeel') {
    const flying = item === 'shuttlecock'
    if (state.items.hazards.filter(hazard => hazard.kind === item).length >= (flying ? 6 : 8)) return
    state.items.hazards.push({
      kind: item, owner: car.id, s: car.total + (flying ? 1.1 : -1), lat: car.lat,
      expires: now + (flying ? 2600 : 14_000),
    })
  }
  car.usedItem = item
  car.itemUseCount++
  if (--car.charges === 0) car.item = null
  if (item === 'thermos' || item === 'thermos3')
    car.boostUntil = extendBoostUntil(car.boostUntil, now, THERMOS_BOOST_MS)
  if (item === 'kiteTow') car.kiteUntil = now + KITE_TOW_MS
  if (item === 'xuPouch') car.xuCount += 3
  if (item === 'bicycleBell') {
    for (const other of state.cars) {
      const gap = other.total - car.total
      if (other.finishTick === null && other.fallSec === undefined && gap > 0 && gap <= BELL_RANGE_M) {
        const away = other.lat >= car.lat ? 0.9 : -0.9
        other.lat = Math.max(-streetHalfWidth, Math.min(streetHalfWidth, other.lat + away))
      }
    }
    const target = state.items.hazards.findIndex(hazard => hazard.kind === 'shuttlecock' &&
      hazard.owner !== car.id && car.total - hazard.s >= -2 && car.total - hazard.s <= 12)
    if (target >= 0) state.items.hazards.splice(target, 1)
  }
}

export function stepRaceItems(state: RaceSimulation, now: number, dt: number) {
  const activeLength = state.length ?? length
  const activeLanterns = state.lanterns ?? lanterns
  for (const [index, car] of state.cars.entries()) {
    if (car.finishTick !== null || car.fallSec !== undefined) continue
    if (car.item) {
      if (car.bot && now >= car.itemReadyAt + 300 &&
        decideBotItemUse(car.item, index, state.cars, activeLength, false, true)) useSimulationItem(state, car, now)
      continue
    }
    const pickup = activeLanterns.findIndex(({ s, lat }, i) => state.items.lanterns[i] <= now &&
      magnetPickupInRange(((car.total % activeLength) + activeLength) % activeLength, s, car.lat - lat, activeLength,
        state.kite.gapStartS, state.kite.gapEndS, true, 1.3, 0.95))
    if (pickup < 0) continue
    const place = 1 + state.cars.filter(other => other.total > car.total).length
    const roll = rollRaceItem(state.items.seed, place, state.cars.length, car.total / (activeLength * state.laps))
    state.items.seed = roll.nextSeed
    state.items.lanterns[pickup] = now + LANTERN_RESPAWN_MS
    car.pickupSeq++
    car.item = roll.item
    car.charges = roll.item === 'thermos3' ? 3 : 1
    car.itemReadyAt = now + 800
  }
  state.items.hazards = state.items.hazards.filter(hazard => {
    if (now >= hazard.expires) return false
    const flying = hazard.kind === 'shuttlecock'
    if (flying) hazard.s += 24 * dt
    const target = state.cars.find(car => {
      if (car.finishTick !== null || car.fallSec !== undefined || (car.id === hazard.owner && (flying || now < hazard.expires - 13_500))) return false
      const gap = flying ? car.total - hazard.s : wrappedDist(car.total % activeLength, hazard.s % activeLength, activeLength)
      return Math.abs(gap) < (flying ? 1.15 : 0.9) && Math.abs(car.lat - hazard.lat) < (flying ? 0.85 : 0.8)
    })
    if (!target) return true
    target.wobbleUntil = Math.max(target.wobbleUntil, now + (flying ? SHUTTLE_WOBBLE_MS : PEEL_WOBBLE_MS))
    if (flying) target.speed *= 0.7
    return false
  })
}

export type RaceItemSnapshot = { item: RaceItemId | null; charges: number; itemReadyAt: number;
  usedItem: RaceItemId | null; itemUseCount: number }
