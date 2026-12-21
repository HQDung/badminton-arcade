import { phoLevels, type PhoLevel } from './phoLevels'

export const phoShiftMs = 5 * 60_000
export const perfectNoodlesFrom = 3_000
export const perfectNoodlesUntil = 5_000

export const phoRoom = { x0: -44.6, x1: -38.4, z0: 13, z1: 24.9 }
export const phoEntrance = { x: -41.5, z: 24.45 }
export const phoStart = { x: -41.5, z: 22.95 }
export const phoCashier = { x: -40.42, z: 23.60 }
export const phoCashierCounter = { x: -39.71, z: 23.60 }
export const phoQueueSlots = [
  { x: -43.02, z: 21.58 }, { x: -43.02, z: 22.46 },
  { x: -43.02, z: 23.34 }, { x: -43.02, z: 24.22 },
] as const

type Point = { x: number; z: number }
export type PhoMotion = { points: readonly Point[]; start: number; end: number; distance: number }
const guestWalkSpeed = 2.9
const checkoutMs = 900

// Shared by the furniture, walk-map colliders, and proximity interactions.
export const phoKitchen = [
  { id: 'noodles', x: -43.5, z: 19.7 },
  { id: 'assembly', x: -43.5, z: 17.45 },
  { id: 'broth', x: -43.5, z: 15.2 },
] as const
export const phoTables = [
  { x: -39.7, z: 21.5 },
  { x: -39.7, z: 18.8 },
  { x: -39.7, z: 16.1 },
] as const

export type PhoTarget = (typeof phoKitchen)[number]['id'] | number
export type PhoRecipe = 'tai' | 'nam' | 'taiNam'
export type PhoToppings = { recipe: PhoRecipe; onions: boolean; extra: boolean }
export type PhoQuality = 'undercooked' | 'perfect' | 'overcooked'
type PhoBowl =
  | { stage: 'empty' }
  | { stage: 'cooking'; since: number }
  | { stage: 'noodles'; quality: PhoQuality }
  | { stage: 'assembled' | 'ready'; quality: PhoQuality; toppings: PhoToppings }

export type PhoCustomer = {
  id: number
  slot: number
  order: PhoToppings
  phase: 'entering' | 'queued' | 'waiting' | 'eating' | 'awaiting-checkout' | 'expired' | 'checkout' | 'leaving'
  since: number
  position: Point
  motion: PhoMotion | null
  due: number
}

export type PhoShift = {
  level: PhoLevel
  elapsed: number
  tutorial: 'practice' | 'ready' | null
  lastServe: { table: number; score: number; at: number } | null
  lastPayment: { guest: number; coins: number; at: number } | null
  nextArrival: number
  arrivals: number
  customers: (PhoCustomer | null)[]
  queue: PhoCustomer[]
  departing: PhoCustomer | null
  trafficUntil: number
  closing: boolean
  abandoned: boolean
  finished: boolean
  bowl: PhoBowl
  completed: number
  failed: number
  satisfaction: number
  coins: number
}

export const phoRecipes: readonly PhoRecipe[] = ['tai', 'nam', 'taiNam']

export function phoSeat(table: number): Point {
  return { x: phoTables[table].x - 0.75, z: phoTables[table].z }
}

export function phoEatMs(guest: number): number {
  return 5_000 + (guest % 4) * 1_000
}

function makeGuest(id: number, slot: number, position: Point, since: number): PhoCustomer {
  return { id, slot, order: { recipe: phoRecipes[id % phoRecipes.length], onions: id % 5 !== 1, extra: id % 4 >= 2 },
    phase: 'entering', since, position, motion: null, due: 0 }
}

export function startPhoShift(tutorial = false, level = phoLevels[0]): PhoShift {
  const host = tutorial ? makeGuest(0, 0, phoSeat(0), 0) : null
  if (host) {
    host.phase = 'waiting'
    host.order = { recipe: 'tai', onions: false, extra: true }
  }
  return {
    level, elapsed: 0, nextArrival: 0, arrivals: 0, tutorial: tutorial ? 'practice' : null,
    lastServe: null, lastPayment: null, customers: [host, null, null], queue: [], departing: null,
    trafficUntil: 0, closing: false, abandoned: false, finished: false, bowl: { stage: 'empty' }, completed: 0, failed: 0, satisfaction: 0, coins: 0,
  }
}

function moveGuest(guest: PhoCustomer, elapsed: number, points: Point[]) {
  let distance = 0
  for (let i = 1; i < points.length; i++) {
    distance += Math.hypot(points[i].x - points[i - 1].x, points[i].z - points[i - 1].z)
  }
  const end = elapsed + Math.max(350, Math.ceil(distance * 1_000 / guestWalkSpeed))
  guest.position = points[points.length - 1]
  guest.motion = { points, start: elapsed, end, distance }
  return end
}

function viaAisle(from: Point, to: Point): Point[] {
  return [from, { x: phoEntrance.x, z: from.z }, { x: phoEntrance.x, z: to.z }, to]
}

function moveToTable(shift: PhoShift, guest: PhoCustomer, table: number) {
  guest.phase = 'entering'
  guest.since = moveGuest(guest, shift.elapsed, viaAisle(guest.position, phoSeat(table)))
  shift.customers[table] = guest
  shift.trafficUntil = guest.since
}

function openGuestSlot(shift: PhoShift): number {
  const occupied = [...shift.customers, ...shift.queue, shift.departing]
  for (let slot = 0; slot < phoTables.length + phoQueueSlots.length + 1; slot++) {
    if (!occupied.some((guest) => guest?.slot === slot)) return slot
  }
  return -1
}

export function closePhoShift(shift: PhoShift) {
  if (shift.closing || shift.tutorial) return
  shift.closing = true
  shift.abandoned = shift.elapsed < phoShiftMs
  shift.bowl = { stage: 'empty' }
  shift.failed += shift.queue.length
  for (const guest of shift.customers) {
    if (guest?.phase !== 'entering' && guest?.phase !== 'waiting') continue
    guest.phase = 'expired'
    shift.failed++
  }
}

function moveToExit(shift: PhoShift, guest: PhoCustomer) {
  guest.phase = 'leaving'
  guest.since = shift.elapsed
  shift.departing = guest
  shift.trafficUntil = moveGuest(guest, shift.elapsed, viaAisle(guest.position, phoEntrance))
}

function stepCustomers(shift: PhoShift) {
  const now = shift.elapsed
  if (now === phoShiftMs) closePhoShift(shift)
  for (const guest of shift.customers) {
    if (guest?.phase === 'entering' && now >= guest.since) guest.phase = 'waiting'
    if (guest?.phase === 'waiting' && now >= guest.since + shift.level.patienceMs) {
      guest.phase = 'expired'
      shift.failed++
    }
    if (guest?.phase === 'eating' && now >= guest.since + phoEatMs(guest.id)) guest.phase = 'awaiting-checkout'
  }
  if (now < shift.trafficUntil) return

  const departing = shift.departing
  if (departing?.phase === 'checkout') {
    shift.coins += departing.due
    shift.lastPayment = { guest: departing.id, coins: departing.due, at: now }
    departing.due = 0
    moveToExit(shift, departing)
    return
  }
  shift.departing = null

  // A single moving party uses the aisle at a time. Keep finished meals first
  // so a closing shift pays all served guests before clearing expired orders.
  let outgoing = shift.customers.findIndex((guest) => guest?.phase === 'awaiting-checkout')
  if (outgoing < 0) outgoing = shift.customers.findIndex((guest) => guest?.phase === 'expired')
  if (outgoing >= 0) {
    const guest = shift.customers[outgoing]!
    shift.customers[outgoing] = null
    if (!guest.due) {
      moveToExit(shift, guest)
      return
    }
    guest.phase = 'checkout'
    guest.since = now
    shift.departing = guest
    const arrived = moveGuest(guest, now, viaAisle(guest.position, phoCashier))
    shift.trafficUntil = arrived + checkoutMs
    return
  }

  const table = shift.customers.indexOf(null)
  if (shift.queue.length && (table >= 0 || shift.closing)) {
    const head = shift.queue.shift()!
    if (shift.closing) moveToExit(shift, head)
    else moveToTable(shift, head, table)
    // Start advancing the line once the head has stepped into the aisle.
    const packAt = now + 600
    for (let i = 0; i < shift.queue.length; i++) {
      const guest = shift.queue[i]
      const end = moveGuest(guest, packAt, [guest.position, phoQueueSlots[i]])
      shift.trafficUntil = Math.max(shift.trafficUntil, end)
    }
    return
  }

  if (shift.closing) {
    shift.finished = shift.customers.every((guest) => guest === null)
    return
  }
  if (now < shift.nextArrival || now >= phoShiftMs - 18_000) return
  shift.nextArrival = now + shift.level.arrivalMs
  if (table < 0 && shift.queue.length >= phoQueueSlots.length) return
  const slot = openGuestSlot(shift)
  if (slot < 0) return
  const guest = makeGuest(shift.arrivals++, slot, phoEntrance, now)
  if (table >= 0) {
    moveToTable(shift, guest, table)
  } else {
    guest.phase = 'queued'
    shift.trafficUntil = moveGuest(guest, now, viaAisle(phoEntrance, phoQueueSlots[shift.queue.length]))
    shift.queue.push(guest)
  }
}

function nextGuestEvent(shift: PhoShift) {
  const now = shift.elapsed
  let next = shift.closing ? Infinity : phoShiftMs
  const traffic = Math.max(now, shift.trafficUntil)
  if (traffic > now) next = Math.min(next, traffic)
  if (!shift.closing && shift.nextArrival < phoShiftMs - 18_000) {
    next = Math.min(next, Math.max(traffic, shift.nextArrival))
  }
  for (const guest of shift.customers) {
    if (guest?.phase === 'waiting') next = Math.min(next, guest.since + shift.level.patienceMs)
    if (guest?.phase === 'eating') next = Math.min(next, guest.since + phoEatMs(guest.id))
  }
  return next
}

export function advancePhoShift(shift: PhoShift, elapsed: number) {
  if (shift.finished) return
  const until = Math.max(shift.elapsed, elapsed)
  if (shift.tutorial) {
    shift.elapsed = until
    return
  }
  stepCustomers(shift)
  while (!shift.finished) {
    const next = nextGuestEvent(shift)
    if (next > until) {
      shift.elapsed = until
      break
    }
    shift.elapsed = next
    stepCustomers(shift)
  }
}

export function nearbyPhoTarget(x: number, z: number, shift?: PhoShift): PhoTarget | null {
  let nearest: PhoTarget | null = null
  let distance = 0.96
  for (const station of phoKitchen) {
    if (shift && !canUsePhoStation(shift, station.id)) continue
    const gap = Math.hypot(x - (station.x + 1.07), z - station.z)
    if (gap >= distance) continue
    distance = gap
    nearest = station.id
  }
  for (let i = 0; i < phoTables.length; i++) {
    if (shift && !canUsePhoStation(shift, i)) continue
    const table = phoTables[i]
    const gap = Math.hypot(x - (table.x - 1.22), z - table.z)
    if (gap >= distance) continue
    distance = gap
    nearest = i
  }
  return nearest
}

export function nextPhoTarget(shift: PhoShift): PhoTarget | null {
  if (shift.tutorial === 'ready' || shift.closing) return null
  switch (shift.bowl.stage) {
    case 'empty':
    case 'cooking': return 'noodles'
    case 'noodles': return 'assembly'
    case 'assembled': return 'broth'
    case 'ready': {
      const table = shift.customers.findIndex((customer) => customer?.phase === 'waiting')
      return shift.tutorial && table >= 0 ? table : null
    }
  }
}

export function noodleQuality(ms: number): PhoQuality {
  if (ms < perfectNoodlesFrom) return 'undercooked'
  return ms <= perfectNoodlesUntil ? 'perfect' : 'overcooked'
}

function canUsePhoStation(shift: PhoShift, target: PhoTarget) {
  if (shift.closing || shift.tutorial === 'ready') return false
  const stage = shift.bowl.stage
  if (target === 'noodles') return stage === 'empty' || stage === 'cooking'
  if (target === 'assembly') return stage === 'noodles'
  if (target === 'broth') return stage === 'assembled'
  return stage === 'ready' && shift.customers[target]?.phase === 'waiting'
}

export function discardPhoBowl(shift: PhoShift) {
  if (shift.closing || shift.tutorial || shift.bowl.stage === 'empty' || shift.bowl.stage === 'cooking') return false
  shift.bowl = { stage: 'empty' }
  return true
}

export function phoCoinDelta(shift: PhoShift, credited: number) {
  return Math.max(0, shift.coins - credited)
}

export function usePhoStation(shift: PhoShift, target: PhoTarget, toppings?: PhoToppings): boolean {
  if (!canUsePhoStation(shift, target)) return false
  const bowl = shift.bowl
  if (target === 'noodles' && bowl.stage === 'empty') {
    shift.bowl = { stage: 'cooking', since: shift.elapsed }
  } else if (target === 'noodles' && bowl.stage === 'cooking') {
    shift.bowl = { stage: 'noodles', quality: noodleQuality(shift.elapsed - bowl.since) }
  } else if (target === 'assembly' && bowl.stage === 'noodles' && toppings) {
    shift.bowl = { stage: 'assembled', quality: bowl.quality, toppings }
  } else if (target === 'broth' && bowl.stage === 'assembled') {
    shift.bowl = { ...bowl, stage: 'ready' }
  } else if (typeof target === 'number' && bowl.stage === 'ready') {
    const customer = shift.customers[target]
    if (customer?.phase !== 'waiting') return false
    const { order } = customer
    const accuracy = (order.recipe === bowl.toppings.recipe ? 34 : 0)
      + (order.onions === bowl.toppings.onions ? 8 : 0)
      + (order.extra === bowl.toppings.extra ? 8 : 0)
    const quality = bowl.quality === 'perfect' ? 30 : bowl.quality === 'undercooked' ? 10 : 5
    const wait = shift.tutorial ? 20 : 20 * (1 - (shift.elapsed - customer.since) / shift.level.patienceMs)
    const score = Math.round(accuracy + quality + wait)
    const coins = Math.max(1, Math.round(score / 10))
    customer.phase = 'eating'
    customer.since = shift.elapsed
    shift.bowl = { stage: 'empty' }
    shift.lastServe = { table: target, score, at: shift.elapsed }
    if (shift.tutorial) {
      shift.tutorial = 'ready'
      return true
    }
    customer.due = coins
    shift.completed++
    shift.satisfaction += score
  } else return false
  return true
}

export function phoAverageSatisfaction(shift: PhoShift): number {
  const total = shift.completed + shift.failed
  return total ? Math.round(shift.satisfaction / total) : 0
}
