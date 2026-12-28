import { describe, expect, it } from 'vitest'
import { route } from './walkmap'
import { phoLevels } from './phoLevels'

const stressLevel = { ...phoLevels[0], mode: 'timed', target: 99, durationMs: 300_000, spawnMs: [8_000, 8_000], patienceMs: 46_000, foodPatienceMs: 46_000 } as const
const fixedRandom = () => 0.5
const startPhoShift = (tutorial = false) => startConfiguredPhoShift(tutorial, stressLevel, fixedRandom)
import {
  advancePhoShift, closePhoShift, discardPhoBowl, nearbyPhoTarget, noodleQuality, phoArrivalAction, phoAverageSatisfaction,
  phoCashier, phoCoinDelta, phoWaitingSatisfaction, phoEatMs, phoInteractionZone, phoKitchen, phoQueueSlots, phoStart, phoTables, phoTrash, phoTableApproach,
  startPhoShift as startConfiguredPhoShift, usePhoStation, type PhoShift,
} from './phoShift'

function cook(shift: PhoShift, table: number, drainAfter = 3_600) {
  const order = shift.customers[table]!.order
  expect(usePhoStation(shift, 'noodles')).toBe(true)
  advancePhoShift(shift, shift.elapsed + drainAfter)
  expect(usePhoStation(shift, 'noodles')).toBe(true)
  expect(usePhoStation(shift, 'assembly', order)).toBe(true)
  expect(usePhoStation(shift, 'broth')).toBe(true)
}

describe('Cô Mike’s shift', () => {
  it('keeps four distinct queue slots, three tables, and seats the oldest queued guest first', () => {
    const shift = startPhoShift()
    advancePhoShift(shift, 41_500)
    expect(shift.customers.map((guest) => guest?.id)).toEqual([0, 1, 2])
    expect(shift.queue.map((guest) => guest.id)).toEqual([3, 4, 5])
    cook(shift, 0)
    expect(usePhoStation(shift, 0)).toBe(true)
    advancePhoShift(shift, 50_000)
    expect(shift.queue.map((guest) => guest.id)).toEqual([3, 4, 5, 6])
    expect(shift.queue.map((guest) => guest.position)).toEqual(phoQueueSlots)

    let seenOldest = false
    for (let time = 50_000; time <= 80_000; time += 100) {
      advancePhoShift(shift, time)
      const guests = [...shift.customers, ...shift.queue, shift.departing].filter(Boolean)
      expect(shift.queue.length).toBeLessThanOrEqual(4)
      expect(new Set(guests.map((guest) => guest!.slot)).size).toBe(guests.length)
      const firstFromLine = shift.customers.find((guest) => guest && guest.id >= 3)
      if (firstFromLine && !seenOldest) {
        expect(firstFromLine.id).toBe(3)
        seenOldest = true
      }
    }
    expect(seenOldest).toBe(true)
  })

  it('uses the exact noodle timing window', () => {
    expect([2_999, 3_000, 5_000, 5_001].map(noodleQuality)).toEqual([
      'undercooked', 'perfect', 'perfect', 'overcooked',
    ])
    expect([0, 1, 2, 3].map(phoEatMs)).toEqual([5000, 6000, 7000, 8000])
  })

  it('scores the bowl at service and pays it exactly once after eating and reaching the cashier', () => {
    const shift = startPhoShift()
    advancePhoShift(shift, 2_000)
    expect(usePhoStation(shift, 'broth')).toBe(false)
    cook(shift, 0)
    expect(usePhoStation(shift, 1)).toBe(false)
    expect(usePhoStation(shift, 0)).toBe(true)
    expect(usePhoStation(shift, 0)).toBe(false)
    expect(shift.lastPayment).toBeNull()
    expect(shift.coins).toBe(0)
    const guest = shift.customers[0]!
    const payment = guest.due
    expect(payment).toBeGreaterThan(0)
    const finishedEating = shift.elapsed + phoEatMs(guest.id)
    advancePhoShift(shift, finishedEating - 1)
    expect(guest.phase).toBe('eating')
    advancePhoShift(shift, finishedEating)
    expect(shift.departing).toBe(guest)
    expect(guest.phase).toBe('checkout')
    expect(guest.position).toEqual(phoCashier)
    advancePhoShift(shift, shift.trafficUntil - 1)
    expect(shift.coins).toBe(0)
    advancePhoShift(shift, shift.trafficUntil)
    expect(shift.coins).toBe(payment)
    expect(phoCoinDelta(shift, 0)).toBe(payment)
    expect(phoCoinDelta(shift, payment)).toBe(0)
    expect(guest.phase).toBe('leaving')
    advancePhoShift(shift, 70_000)
    expect(shift.coins).toBe(payment)
    expect(shift.completed).toBe(1)
  })

  it('serializes the cashier and credits each of two ready guests once', () => {
    const shift = startPhoShift()
    advancePhoShift(shift, 19_500)
    cook(shift, 0)
    usePhoStation(shift, 0)
    const first = shift.customers[0]!
    cook(shift, 1, 0)
    usePhoStation(shift, 1)
    const second = shift.customers[1]!
    const total = first.due + second.due
    advancePhoShift(shift, first.since + phoEatMs(first.id))
    expect(shift.departing).toBe(first)
    advancePhoShift(shift, second.since + phoEatMs(second.id))
    expect(shift.departing).toBe(first)
    expect(second.phase).toBe('awaiting-checkout')
    advancePhoShift(shift, shift.trafficUntil)
    expect(shift.lastPayment?.guest).toBe(first.id)
    advancePhoShift(shift, shift.trafficUntil)
    expect(shift.departing).toBe(second)
    advancePhoShift(shift, shift.trafficUntil)
    expect(shift.lastPayment?.guest).toBe(second.id)
    expect(shift.coins).toBe(total)
    advancePhoShift(shift, 120_000)
    expect(shift.coins).toBe(total)
  })

  it('retains cooking quality and waiting time in satisfaction for correct orders', () => {
    function serve(drain: number, delay: number) {
      const shift = startPhoShift()
      advancePhoShift(shift, 2_000)
      cook(shift, 0, drain)
      advancePhoShift(shift, shift.elapsed + delay)
      expect(usePhoStation(shift, 0)).toBe(true)
      return phoAverageSatisfaction(shift)
    }

    const best = serve(3600, 0)
    expect(best).toBeGreaterThan(serve(3600, 6000))
    expect(best).toBeGreaterThan(serve(5200, 0))
  })

  it('uses an independent food clock and grades waiting time continuously', () => {
    const shift = startConfiguredPhoShift(false, phoLevels[0], fixedRandom)
    advancePhoShift(shift, 0)
    const customer = shift.customers[0]!
    expect(customer.seatedAt).toBeNull()
    advancePhoShift(shift, customer.since)
    const deadline = customer.seatedAt! + shift.level.foodPatienceMs
    const scores = [0, 5_000, 10_000, 20_000, 25_000, 30_000, 39_999].map((waited) =>
      phoWaitingSatisfaction(waited, shift.level.foodPatienceMs))
    expect(scores).toEqual([100, 95, 90, 80, 70, 60, 60])
    advancePhoShift(shift, deadline - 1)
    expect(customer.phase).toBe('waiting')
    advancePhoShift(shift, deadline)
    expect(customer.phase).not.toBe('waiting')
  })

  it.each([
    ['perfect', 80, 8],
    ['undercooked', 60, 4],
    ['overcooked', 70, 6],
  ] as const)('applies both %s penalties once at service and pays the result once', (quality, score, xu) => {
    const shift = startConfiguredPhoShift(false, phoLevels[0], fixedRandom)
    advancePhoShift(shift, 2_000)
    const customer = shift.customers[0]!
    advancePhoShift(shift, customer.seatedAt! + 20_000)
    shift.bowl = { stage: 'ready', quality, toppings: customer.order }
    expect(usePhoStation(shift, 0)).toBe(true)
    expect(usePhoStation(shift, 0)).toBe(false)
    expect(shift.lastServe).toMatchObject({ quality, score })
    expect(shift).toMatchObject({ completed: 1, satisfaction: score, coins: 0 })
    expect(customer.due).toBe(xu)
    advancePhoShift(shift, 120_000)
    expect(shift.coins).toBe(xu)
    expect(customer.due).toBe(0)
  })

  it('rejects each mismatched ingredient and keeps the order timer and bowl intact', () => {
    const shift = startPhoShift()
    advancePhoShift(shift, 3_000)
    const customer = shift.customers[0]!
    const { order, seatedAt } = customer
    for (const toppings of [{ ...order, recipe: 'nam' as const }, { ...order, onions: !order.onions }, { ...order, extra: !order.extra }]) {
      shift.bowl = { stage: 'ready', quality: 'perfect', toppings }
      expect(usePhoStation(shift, 0)).toBe(false)
      expect(shift.bowl).toMatchObject({ stage: 'ready', toppings })
      expect(customer).toMatchObject({ phase: 'waiting', seatedAt, due: 0 })
      expect(shift).toMatchObject({ completed: 0, coins: 0, satisfaction: 0, lastServe: null, lastRejection: { table: 0, at: shift.elapsed } })
    }
    advancePhoShift(shift, seatedAt! + shift.level.foodPatienceMs)
    expect(customer.phase).not.toBe('waiting')
  })

  it('lets a different customer accept the rejected bowl', () => {
    const shift = startPhoShift()
    advancePhoShift(shift, 14_000)
    cook(shift, 1)
    expect(usePhoStation(shift, 0)).toBe(false)
    expect(usePhoStation(shift, 1)).toBe(true)
    expect(shift.completed).toBe(1)
    expect(shift.customers[0]?.phase).toBe('waiting')
    expect(shift.customers[1]?.phase).toBe('eating')
  })

  it('sends expired orders out without collecting money', () => {
    const shift = startPhoShift()
    advancePhoShift(shift, 2_000)
    const guest = shift.customers[0]!
    advancePhoShift(shift, guest.since + shift.level.foodPatienceMs)
    expect(shift.impatient).toBe(1)
    expect(shift.departing).toBe(guest)
    expect(guest.phase).toBe('leaving')
    advancePhoShift(shift, shift.trafficUntil)
    expect(shift.coins).toBe(0)
    expect(shift.lastPayment).toBeNull()
  })

  it('preserves the carried bowl at the deadline and credits late service without changing the score', () => {
    const shift = startPhoShift()
    advancePhoShift(shift, stressLevel.durationMs - 4_300)
    const table = shift.customers.findIndex((guest) => guest?.phase === 'waiting')
    expect(table).toBeGreaterThanOrEqual(0)
    cook(shift, table)
    advancePhoShift(shift, stressLevel.durationMs)
    expect(shift).toMatchObject({ closing: 'expiry', finished: false, coins: 0, completed: 0, satisfaction: 0 })
    const { arrivals, impatient } = shift
    expect(usePhoStation(shift, table)).toBe(true)
    const payment = shift.customers[table]!.due
    expect(payment).toBeGreaterThan(0)
    expect(usePhoStation(shift, table)).toBe(false)
    advancePhoShift(shift, stressLevel.durationMs + 120_000)
    expect(shift).toMatchObject({ finished: true, coins: payment, completed: 0, satisfaction: 0, impatient, arrivals })
    expect(shift.customers).toEqual([null, null, null])
    expect(shift.queue).toEqual([])
    expect(shift.departing).toBeNull()
    advancePhoShift(shift, stressLevel.durationMs + 180_000)
    expect(shift.coins).toBe(payment)
  })

  it('stops new arrivals on the target bowl and keeps seating the existing FIFO queue', () => {
    const shift = startConfiguredPhoShift(false, { ...phoLevels[0], mode: 'target', durationMs: null, target: 1,
      spawnMs: [2_500, 2_500], group: [2, 2] }, fixedRandom)
    advancePhoShift(shift, 20_000)
    const queued = shift.queue[0]
    expect(queued?.phase).toBe('queued')
    cook(shift, 0)
    expect(usePhoStation(shift, 0)).toBe(true)
    expect(shift).toMatchObject({ closing: 'goal', completed: 1, impatient: 0, cancelled: 0, coins: 0 })
    const arrivals = shift.arrivals
    const firstPayment = shift.customers[0]!.due
    while (queued.phase !== 'waiting' && shift.elapsed < 50_000) advancePhoShift(shift, shift.elapsed + 500)
    expect(shift.customers[0]).toBe(queued)
    expect(shift.finished).toBe(false)
    cook(shift, 0)
    expect(usePhoStation(shift, 0)).toBe(true)
    const secondPayment = queued.due
    advancePhoShift(shift, 300_000)
    expect(shift).toMatchObject({ closing: 'goal', finished: true, completed: 1, cancelled: 0,
      arrivals, coins: firstPayment + secondPayment })
    expect(shift.departing).toBeNull()
  })

  it('scores extra timed orders before the deadline after reaching the goal', () => {
    const shift = startConfiguredPhoShift(false, { ...stressLevel, group: [2, 2], target: 1 }, fixedRandom)
    advancePhoShift(shift, 5_000)
    cook(shift, 0)
    expect(usePhoStation(shift, 0)).toBe(true)
    expect(shift.closing).toBe('goal')
    cook(shift, 1)
    expect(usePhoStation(shift, 1)).toBe(true)
    expect(shift.completed).toBe(2)
  })

  it('drains early close once, keeps presentation stable across time steps, and resets cleanly', () => {
    function startPaidMeal() {
      const shift = startPhoShift()
      advancePhoShift(shift, 2_000)
      cook(shift, 0)
      usePhoStation(shift, 0)
      closePhoShift(shift)
      return shift
    }
    const stepwise = startPaidMeal()
    const jumped = startPaidMeal()
    for (let time = stepwise.elapsed; time <= 45_000; time += 50) advancePhoShift(stepwise, time)
    advancePhoShift(jumped, 45_000)
    expect(stepwise).toEqual(jumped)
    expect(jumped.finished).toBe(true)
    expect(jumped.coins).toBeGreaterThan(0)
    expect(startPhoShift()).toMatchObject({ completed: 0, impatient: 0, coins: 0 })
  })

  it('only auto-acts on valid zone entry and keeps the aisle clear', () => {
    const shift = startPhoShift()
    for (const { z } of [...phoKitchen, ...phoTables]) expect(phoInteractionZone(phoStart.x, z)).toBeNull()
    expect(phoArrivalAction(shift, 'assembly', null)).toBeNull()
    expect(phoArrivalAction(shift, 'noodles', null)).toBe('noodles')
    expect(usePhoStation(shift, 'noodles')).toBe(true)
    expect(phoArrivalAction(shift, 'noodles', null)).toBeNull()
    advancePhoShift(shift, 3_600)
    expect(usePhoStation(shift, 'noodles')).toBe(true)
    expect(phoArrivalAction(shift, 'assembly', 'assembly')).toBeNull()
    expect(phoArrivalAction(shift, 'assembly', null)).toBe('assembly')
  })

  it('keeps valid interaction points reachable and lets the player discard a carried bowl', () => {
    const stations = phoKitchen.map(({ id, x, z }) => ({ target: id, x: x + 1.07, z }))
    const tables = phoTables.map(({ x, z }, index) => ({ target: index, x: x - 1.22, z }))
    const shift = startPhoShift()
    for (const { target, x, z } of [...stations, ...tables]) {
      expect(nearbyPhoTarget(x, z)).toBe(target)
      expect(nearbyPhoTarget(x, z, shift)).toBe(target === 'noodles' ? target : null)
      expect(route(phoStart, { x, z }, true, true).at(-1)).toEqual({ x, z })
    }
    expect(discardPhoBowl(shift)).toBe(false)
    advancePhoShift(shift, 2_000)
    cook(shift, 0)
    const spot = { x: phoTrash.x + phoTableApproach, z: phoTrash.z }
    expect(route(phoStart, spot, true, true).at(-1)).toEqual(spot)
    const zone = phoInteractionZone(spot.x, spot.z)
    expect(zone).toBe('trash')
    expect(phoArrivalAction(shift, zone, null)).toBe('trash')
    expect(phoArrivalAction(shift, zone, zone)).toBeNull()
    expect(usePhoStation(shift, 'trash')).toBe(true)
    expect(usePhoStation(shift, 'trash')).toBe(false)
    expect(discardPhoBowl(shift)).toBe(false)
    expect(shift.bowl).toEqual({ stage: 'empty' })
    expect(usePhoStation(shift, 'noodles')).toBe(true)
  })
})
