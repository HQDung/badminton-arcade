import { expect, it } from 'vitest'
import { lanternRows, type RaceItemId } from './raceRules'
import { stepRaceItems, useSimulationItem } from './raceSimulationItems'
import { createRaceSimulation, stepRaceSimulation } from './raceSimulation'

const seats = [{ id: 'a' }, { id: 'b', pace: 'stroll' as const }]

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
