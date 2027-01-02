import { describe, expect, it } from 'vitest'
import { RACE_CONTACT_TUNING, createRacerAnimState, pickupMagnetStrength, pickupSameSurface, magnetPickupInRange, resetRacerAnimState, stepFreeDrive, stepRacerAnim } from './raceTuning'
import { createRaceSimulation, stepRaceSimulation } from './raceSimulation'
import { stepRaceItems } from './raceSimulationItems'
import { LANTERN_RESPAWN_MS } from './raceRules'
import { streetHalfWidth } from '../track/grandPrix'
import { clearRaceFx, raceFxMatrices, raceFxOrigin, stepRaceFx } from '../rendering/fx/raceFx.hot'

it('only attracts nearby visuals on the same surface', () => {
  expect(pickupMagnetStrength(0, 0, true)).toBe(RACE_CONTACT_TUNING.magnetPullMax)
  expect(pickupMagnetStrength(RACE_CONTACT_TUNING.magnetAlongM, 0, true)).toBe(0)
  expect(pickupMagnetStrength(0, RACE_CONTACT_TUNING.magnetAcrossM, true)).toBe(0)
  expect(pickupMagnetStrength(0.1, 0.1, false)).toBe(0)
  expect(pickupSameSurface(9.9, 10.1, 10, 20, true)).toBe(false)
  expect(pickupSameSurface(19.9, 20.1, 10, 20, true)).toBe(false)
  expect(pickupSameSurface(10.1, 19.9, 10, 20, true)).toBe(true)
  expect(pickupSameSurface(9.9, 10.1, 10, 20, false)).toBe(true)
})

describe.each([-1, 1])('rail side %s', side => {
  it('removes only outward velocity, retains tangential velocity and allows inward travel', () => {
    const car = { total: 0, lat: side * (streetHalfWidth - 0.01), speed: 8, heading: side * Math.atan2(3, 8), yawRate: 0, velS: 8, velLat: side * 3 }
    stepFreeDrive(car, { steer: 0, throttle: 1, brake: 0, maxSpeed: 9, dt: 0.05, trackTurn: 0, halfWidth: streetHalfWidth })
    expect(car.lat).toBeCloseTo(side * streetHalfWidth)
    expect(car.velLat * side).toBeLessThanOrEqual(0)
    expect(car.velS).toBeGreaterThan(0)
    expect(car.velS).toBeLessThan(8.5)
    car.velLat = -side * 1
    car.heading = Math.atan2(car.velLat, car.velS)
    stepFreeDrive(car, { steer: 0, throttle: 0, brake: 0, maxSpeed: 9, dt: 0.05, trackTurn: 0, halfWidth: streetHalfWidth })
    expect(Math.abs(car.lat)).toBeLessThan(streetHalfWidth)
  })
  it.each([false, true])('steers away from a standstill facing the rail, reverse=%s', reverse => {
    const car = { total: 0, lat: side * streetHalfWidth, speed: 0, heading: side * Math.PI / 2, yawRate: 0, velS: 0, velLat: 0 }
    const start = car.heading
    stepFreeDrive(car, { steer: reverse ? side : -side, throttle: reverse ? 0 : 1, brake: reverse ? 1 : 0, maxSpeed: 9, dt: 0.05, trackTurn: 0, halfWidth: streetHalfWidth })
    expect(Math.abs(car.heading - start)).toBeGreaterThan(0.001)
    for (let i = 0; i < 80; i++) stepFreeDrive(car, { steer: reverse ? side : -side, throttle: reverse ? 0 : 1, brake: reverse ? 1 : 0, maxSpeed: 9, dt: 0.05, trackTurn: 0, halfWidth: streetHalfWidth })
    expect(Math.abs(car.lat)).toBeLessThan(streetHalfWidth - 0.1)
  })
})

it('only awards one contested lantern before its respawn', () => {
  const state = createRaceSimulation([{ id: 'a' }, { id: 'b' }], 42, 2)
  const spot = state.lanterns[0]
  for (const car of state.cars) { car.total = spot.s - 1.45; car.lat = spot.lat }
  stepRaceItems(state, 1000, 0.05)
  expect(state.cars.filter(car => car.item).length).toBe(1)
  expect(state.cars.reduce((sum, car) => sum + car.pickupSeq, 0)).toBe(1)
  stepRaceItems(state, 1050, 0.05)
  expect(state.cars.reduce((sum, car) => sum + car.pickupSeq, 0)).toBe(1)
  stepRaceItems(state, 1000 + LANTERN_RESPAWN_MS, 0.05)
  expect(state.cars.reduce((sum, car) => sum + car.pickupSeq, 0)).toBe(2)
})

it('pulses once for each confirmed pickup, resets and respects reduced motion', () => {
  const anim = createRacerAnimState()
  const input = { speed: 8, yawRate: 0, driftActive: false, driftSign: 0, hopActive: false, airborne: false, boosting: false, racing: true, dt: 0.05, reducedMotion: false, pickupSeq: 1 }
  stepRacerAnim(anim, input)
  expect(anim.scaleY).toBeGreaterThan(1)
  expect(anim.scaleXZ).toBeCloseTo(anim.scaleY)
  for (let i = 0; i < 10; i++) stepRacerAnim(anim, input)
  expect(anim.scaleY).toBe(1)
  stepRacerAnim(anim, { ...input, pickupSeq: 2, reducedMotion: true })
  expect(anim.scaleY).toBe(1)
  expect(anim.pickupTimer).toBe(0)
  resetRacerAnimState(anim)
  expect(anim.prevPickupSeq).toBe(0)
})

it('selects the stronger pickup or boost deformation without adding them', () => {
  const base = { speed: 8, yawRate: 0, driftActive: false, driftSign: 0, hopActive: false, airborne: false, boosting: false, racing: true, dt: 0.05, reducedMotion: false, pickupSeq: 0 }
  const boost = createRacerAnimState(), pickup = createRacerAnimState(), combined = createRacerAnimState()
  for (const anim of [boost, pickup, combined]) stepRacerAnim(anim, base)
  stepRacerAnim(boost, { ...base, boosting: true })
  stepRacerAnim(pickup, { ...base, pickupSeq: 1 })
  stepRacerAnim(combined, { ...base, boosting: true, pickupSeq: 1 })
  expect(combined.scaleY - 1).toBeCloseTo(Math.max(boost.scaleY - 1, pickup.scaleY - 1), 7)
})

it.each([-1, 1])('emits scrape sparks on contacted side %s', side => {
  clearRaceFx()
  raceFxOrigin.x = 0; raceFxOrigin.y = 0; raceFxOrigin.z = 0
  raceFxOrigin.yaw = 0; raceFxOrigin.roll = 0; raceFxOrigin.pitch = 0
  const alive = stepRaceFx(0.01, 0, false, true, false, 8, false, 0, 0, false, false, false, side)
  expect(alive).toBeGreaterThan(0)
  const visible = Array.from({ length: 64 }, (_, i) => raceFxMatrices[i * 16 + 13] > -10 ? raceFxMatrices[i * 16 + 12] : null).filter(x => x !== null)
  expect(visible.length).toBeGreaterThan(0)
  expect(visible.every(x => x * side > 0)).toBe(true)
  clearRaceFx()
})

it('does not attract across a whole narrow gap and uses the short path at the finish', () => {
  expect(pickupSameSurface(39, 43, 40, 42, true, 100)).toBe(false)
  expect(pickupSameSurface(99, 1, 40, 42, true, 100)).toBe(true)
})


it.each([
  { kind: 'coin', distance: 1.6, alongLimit: 1.5, acrossLimit: 0.85, expected: true },
  { kind: 'coin', distance: 2.5, alongLimit: 1.5, acrossLimit: 0.85, expected: false },
  { kind: 'lantern', distance: 1.45, alongLimit: 1.3, acrossLimit: 0.95, expected: true },
  { kind: 'lantern', distance: 2.5, alongLimit: 1.3, acrossLimit: 0.95, expected: false },
] as const)('$kind matches local range and server at $distance m', ({ kind, distance, alongLimit, acrossLimit, expected }) => {
  const state = createRaceSimulation([{ id: 'a' }, { id: 'b' }], 42, 2)
  const [car, rival] = state.cars
  const itemS = 100
  car.total = itemS - distance; car.lat = 0; car.velS = 1; car.speed = 1
  rival.total = 50; rival.lat = 2
  const localResult = magnetPickupInRange(car.total, itemS, car.lat, state.length,
    state.kite.gapStartS, state.kite.gapEndS, true, alongLimit, acrossLimit)
  expect(localResult).toBe(expected)
  if (kind === 'coin') {
    state.coinS = [itemS]; state.lanterns = []
    stepRaceSimulation(state, new Map([['a', { steer: 0, throttle: 1 }]]))
    expect(car.coinsCollected > 0).toBe(expected)
    stepRaceSimulation(state, new Map([['a', { steer: 0, throttle: 1 }]]))
    expect(car.coinsCollected).toBe(expected ? 1 : 0)
  } else {
    state.lanterns = [{ s: itemS, lat: 0 }]; state.items.lanterns = [0]
    stepRaceItems(state, 1000, 0.05)
    expect(car.item !== null).toBe(expected)
  }
})

it('does not award pickups across an open gap, even inside the old range', () => {
  expect(magnetPickupInRange(39.8, 40.2, 0, 100, 40, 42, true, 1.5, 0.85)).toBe(false)
  expect(magnetPickupInRange(39.8, 40.2, 0, 100, 40, 42, false, 1.5, 0.85)).toBe(true)
  const state = createRaceSimulation([{ id: 'a' }, { id: 'b' }], 42, 2)
  const [car, rival] = state.cars
  const lip = state.kite.gapStartS
  car.total = lip - 0.2; car.lat = 0; car.speed = 1; car.velS = 1
  rival.total = 0
  state.coinS = [lip + 0.2]; state.lanterns = [{ s: lip + 0.2, lat: 0 }]; state.items.lanterns = [0]
  stepRaceSimulation(state, new Map([['a', { steer: 0, throttle: 1 }]]))
  expect(car.coinsCollected).toBe(0)
  expect(car.item).toBeNull()
})
