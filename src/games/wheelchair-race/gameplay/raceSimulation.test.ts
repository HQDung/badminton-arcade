import { expect, it } from 'vitest'
import { computeTopSpeed, lanternRows, onlineRaceLat, trickZones, TRICK_BOOST_MS, type RaceItemId } from './raceRules'
import { computeKiteSegment, isInKiteFlightGap, KITE_RESCUE_FALL_SEC } from './raceKite'
import { pointAt, slopeFactor, streetHalfWidth } from '../track/grandPrix'
import { stepRaceItems, useSimulationItem } from './raceSimulationItems'
import { createRaceSimulation, raceTickMs, stepRaceSimulation, triggerSimulationTrick } from './raceSimulation'

const seats = [{ id: 'a' }, { id: 'b', pace: 'stroll' as const }]

it.each(['city', 'skySerpent'] as const)('validates online tricks in each track zone on %s', track => {
  const state = createRaceSimulation(seats, 42, 2, 2, track)
  const [car, rival] = state.cars
  state.tick = 20
  expect(triggerSimulationTrick(state, car)).toBe(false)
  car.total = trickZones(state.points)[0].s
  expect(triggerSimulationTrick(state, car)).toBe(true)
  expect(car.boostUntil).toBe(state.tick * raceTickMs + TRICK_BOOST_MS)
  expect(car.trickUntil).toBe(state.tick * raceTickMs + 550)
  expect(rival.boostUntil).toBe(0)
  expect(triggerSimulationTrick(state, car)).toBe(false)
  car.total = trickZones(state.points)[1].s
  car.fallSec = 0
  expect(triggerSimulationTrick(state, car)).toBe(false)
  car.fallSec = undefined
  car.finishTick = 20
  expect(triggerSimulationTrick(state, car)).toBe(false)
})

it('applies the boosted seabed shortcut to online distance', () => {
  const state = createRaceSimulation(seats, 42, 2)
  const car = state.cars[0]
  car.total = (state.shortcut.startS + state.shortcut.endS) / 2
  car.lat = state.shortcut.minLat + 0.1
  car.speed = 10
  car.boostUntil = 1000
  const before = car.total
  stepRaceSimulation(state, new Map())
  expect(car.total - before).toBeCloseTo(car.speed * raceTickMs / 1000 * 1.24, 8)
})

it('awards draft speed only after the slipstream charge, like local play', () => {
  const state = createRaceSimulation(seats, 42, 2)
  const [rear, lead] = state.cars
  rear.total = 10; rear.lat = 0; rear.speed = 8
  lead.total = 14; lead.lat = 0; lead.speed = 8
  const slope = slopeFactor(pointAt(rear.total + 3, state.points).y - pointAt(rear.total, state.points).y)
  const target = computeTopSpeed({ slope, xuCount: 0, paceClass: rear.pace })
  stepRaceSimulation(state, new Map())
  expect(rear.drafting).toBe(true)
  expect(rear.speed).toBeCloseTo(8 + (target - 8) * 0.05 * 3.4, 8)
})

it('steers two human seats independently and fills the field with AI', () => {
  const first = createRaceSimulation(seats, 42)
  const second = createRaceSimulation(seats, 42)
  const firstInputs = new Map([['a', { steer: 1 }], ['b', { steer: -1 }]])
  const secondInputs = new Map([['a', { steer: -1 }], ['b', { steer: 1 }]])
  for (let i = 0; i < 10; i++) {
    stepRaceSimulation(first, firstInputs)
    stepRaceSimulation(second, secondInputs)
  }
  expect(first.cars[0].lat).toBeGreaterThan(second.cars[0].lat)
  expect(first.cars[1].lat).toBeLessThan(second.cars[1].lat)
  expect(first.cars.filter(car => car.bot)).toHaveLength(4)
  expect(first.cars[2].total).toBeGreaterThan(-2.5)
})

it('replays seed and input through two laps with a stable finish order', () => {
  function run() {
    const state = createRaceSimulation(seats, 42, 4, 2)
    const inputs = new Map([['a', { steer: 0 }], ['b', { steer: 0 }]])
    for (let i = 0; i < 6000 && state.cars.some(car => car.finishTick === null); i++) stepRaceSimulation(state, inputs)
    return state
  }
  const result = run()
  expect(result).toEqual(run())
  expect(result.cars.every(car => car.lap === 2 && car.finishTick !== null)).toBe(true)
  const finish = result.order.map(id => result.cars.find(car => car.id === id)!.finishTick!)
  expect(finish).toEqual([...finish].sort((a, b) => a - b))
})

it('gives a lantern to one seat and applies item effects only after the spin delay', () => {
  const state = createRaceSimulation(seats, 42, 2)
  const [host, guest] = state.cars
  host.total = guest.total = lanternRows()[0].s
  host.lat = guest.lat = 0
  stepRaceItems(state, 100, 0.05)
  expect(host.item).toBeTruthy()
  expect(guest.item).toBeNull()
  host.item = 'thermos3'
  host.charges = 3
  useSimulationItem(state, host, 899)
  expect(host.charges).toBe(3)
  useSimulationItem(state, host, 900)
  expect(host.boostUntil).toBe(2000)
  expect(host.charges).toBe(2)
  expect(guest.boostUntil).toBe(0)
})

it('resolves server-side shuttle, peel and bell interactions without changing local offline state', () => {
  const state = createRaceSimulation(seats, 42, 2)
  const [host, guest] = state.cars
  const use = (item: RaceItemId) => {
    host.item = item
    host.charges = 1
    useSimulationItem(state, host, 1000)
  }
  host.total = 10
  guest.total = 12.3
  host.lat = guest.lat = 0
  guest.speed = 10
  use('shuttlecock')
  stepRaceItems(state, 1050, 0.05)
  expect(guest.speed).toBe(7)
  expect(guest.wobbleUntil).toBe(1850)
  expect(state.items.hazards).toHaveLength(0)
  use('bicycleBell')
  expect(guest.lat).toBeCloseTo(0.9)
  guest.total = 9
  guest.lat = 0
  use('mangoPeel')
  stepRaceItems(state, 1600, 0.05)
  expect(guest.wobbleUntil).toBe(2200)
})

it('advances a fast racer through the gap and holds a missed takeoff until rescue', () => {
  const state = createRaceSimulation(seats, 42, 2)
  const [fast, slow] = state.cars
  const kite = computeKiteSegment()
  fast.total = slow.total = kite.gapStartS - 0.01
  fast.speed = 10
  slow.speed = 1

  stepRaceSimulation(state, new Map())
  expect(isInKiteFlightGap(fast.total, kite)).toBe(true)
  expect(fast.fallSec).toBeUndefined()
  expect(slow.fallSec).toBe(0)
  expect(slow.speed).toBe(0)

  const steps = Math.ceil(KITE_RESCUE_FALL_SEC * 1000 / raceTickMs)
  for (let i = 1; i < steps; i++) {
    stepRaceSimulation(state, new Map())
    expect(slow.total).toBe(kite.gapStartS)
    expect(slow.fallSec).toBeGreaterThan(0)
  }
  stepRaceSimulation(state, new Map())
  expect(slow.fallSec).toBeUndefined()
  expect(slow.total).toBeGreaterThan(kite.gapEndS)
  expect(slow.lat).toBe(0)
  expect(fast.total).toBeGreaterThan(kite.gapStartS)
})

it('lets even gentle input steer away from either rail while retaining the outward limit', () => {
  for (const side of [-1, 1]) {
    const edge = side * streetHalfWidth
    expect(Math.abs(onlineRaceLat(edge, -side * 0.2, -side * 0.15, 0.05, 3))).toBeLessThan(streetHalfWidth)
    expect(onlineRaceLat(edge, -side * 0.2, side, 0.05, 3)).toBe(edge)
  }
})

it('supports Sky Serpent online, tracks coin pickups, and triggers drafting slipstream', () => {
  const state = createRaceSimulation(seats, 42, 2, 2, 'skySerpent')
  expect(state.trackId).toBe('skySerpent')
  expect(state.coinS.length).toBeGreaterThan(8)
  const [rear, lead] = state.cars
  lead.total = 14
  rear.total = 10
  lead.lat = 0
  rear.lat = 0
  stepRaceSimulation(state, new Map())
  expect(rear.drafting).toBe(true)
  expect(rear.draftTimer).toBeGreaterThan(0)

  // Place rear car right on the first track coin and verify xuCount increments.
  rear.total = state.coinS[0]
  rear.lat = 0
  stepRaceSimulation(state, new Map())
  expect(rear.xuCount).toBeGreaterThanOrEqual(1)
})


it.each(['city', 'skySerpent'] as const)('keeps 50 per-seat coins independent across laps on %s', track => {
  const state = createRaceSimulation(seats, 42, 2, 2, track)
  const [a, b] = state.cars
  expect(state.coinS).toHaveLength(50)
  a.total = state.coinS[40]; a.lat = 0; a.speed = 0
  b.total = state.coinS[20]; b.lat = 0; b.speed = 0
  stepRaceSimulation(state, new Map())
  expect(a.coinMask).toBe(2 ** 40)
  expect(b.coinMask).toBe(2 ** 20)
  expect([a.xuCount, b.xuCount]).toEqual([1, 1])
  stepRaceSimulation(state, new Map())
  expect(a.coinsCollected).toBe(1)
  a.total = state.length - 0.01; a.speed = 10; a.lat = 2
  stepRaceSimulation(state, new Map())
  expect(a.lap).toBe(1)
  expect(a.coinMask).toBe(0)
})
