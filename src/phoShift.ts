import { phoLevels, type PhoLevel } from './phoLevels.ts'

export const perfectNoodlesFrom = 3_000
export const perfectNoodlesUntil = 5_000
export const phoDiscardCost = 5

export const phoRoom = { x0: -44.6, x1: -38.4, z0: 13, z1: 24.9 }
export const phoEntrance = { x: -41.5, z: 24.45 }
export const phoStart = { x: -41.5, z: 22.95 }
export const phoCashier = { x: -40.42, z: 23.60 }
export const phoTrash = { x: -39.05, z: 13.85, halfWidth: 0.32, halfDepth: 0.31, height: 0.84 }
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

export const phoKitchenApproach = 1.07
export const phoTableApproach = -1.22

export type PhoTarget = (typeof phoKitchen)[number]['id'] | 'trash' | number
export type PhoRecipe = 'tai' | 'nam' | 'taiNam'
export type PhoToppings = { recipe: PhoRecipe; onions: boolean; extra: boolean }
export type PhoQuality = 'undercooked' | 'perfect' | 'overcooked'
export const phoQualityPenalty = {
  undercooked: { xu: 2, satisfaction: 20 },
  overcooked: { xu: 1, satisfaction: 10 },
  perfect: { xu: 0, satisfaction: 0 },
} as const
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
  arrivedAt: number
  seatedAt: number | null
  position: Point
  motion: PhoMotion | null
  due: number
}

export type PhoShift = {
  level: PhoLevel
  elapsed: number
  tutorial: 'practice' | 'ready' | null
  lastServe: { table: number; score: number; quality: PhoQuality; at: number } | null
  lastRejection: { table: number; at: number } | null
  lastPayment: { guest: number; coins: number; at: number } | null
  nextArrival: number
  pendingArrivals: number
  random: () => number
  arrivals: number
  customers: (PhoCustomer | null)[]
  queue: PhoCustomer[]
  departing: PhoCustomer | null
  trafficUntil: number
  closing: 'goal' | 'expiry' | 'impatience' | 'quit' | null
  finished: boolean
  bowl: PhoBowl
  completed: number
  impatient: number
  cancelled: number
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

function makeGuest(id: number, slot: number, position: Point, since: number, modifier = -1): PhoCustomer {
  return { id, slot, order: { recipe: phoRecipes[id % phoRecipes.length], onions: modifier !== 0 && modifier !== 2, extra: modifier > 0 },
    phase: 'entering', since, arrivedAt: since, seatedAt: null, position, motion: null, due: 0 }
}

export function startPhoShift(tutorial = false, level = phoLevels[0], random = Math.random): PhoShift {
  const host = tutorial ? makeGuest(0, 0, phoSeat(0), 0, 2) : null
  if (host) {
    host.phase = 'waiting'
    host.seatedAt = 0
  }
  return {
    level, elapsed: 0, nextArrival: 0, pendingArrivals: 0, random, arrivals: 0, tutorial: tutorial ? 'practice' : null,
    lastServe: null, lastRejection: null, lastPayment: null, customers: [host, null, null], queue: [], departing: null,
    trafficUntil: 0, closing: null, finished: false, bowl: { stage: 'empty' }, completed: 0, impatient: 0, cancelled: 0, satisfaction: 0, coins: 0,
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

export function closePhoShift(shift: PhoShift, reason: NonNullable<PhoShift['closing']> = 'quit') {
  if (shift.finished || shift.tutorial || (shift.closing && reason !== 'quit')) return
  if (shift.closing === 'quit' || shift.closing === 'impatience') return
  shift.closing = reason
  shift.pendingArrivals = 0
  if (reason === 'goal' || reason === 'expiry') return
  shift.bowl = { stage: 'empty' }
  shift.cancelled += shift.queue.length
  for (const guest of shift.customers) {
    if (!guest || guest.phase === 'eating' || guest.phase === 'awaiting-checkout') continue
    guest.phase = 'expired'
    shift.cancelled++
  }
}

function moveToExit(shift: PhoShift, guest: PhoCustomer) {
  guest.phase = 'leaving'
  guest.since = shift.elapsed
  shift.departing = guest
  shift.trafficUntil = moveGuest(guest, shift.elapsed, viaAisle(guest.position, phoEntrance))
}

function leaveUnserved(shift: PhoShift, guest: PhoCustomer) {
  moveToExit(shift, guest)
  if (phoScoresActive(shift) && ++shift.impatient >= (shift.level.impatienceLimit ?? Infinity)) {
    closePhoShift(shift, 'impatience')
  }
}

function takeFromQueue(shift: PhoShift, index: number, table: number) {
  const [guest] = shift.queue.splice(index, 1)
  if (!phoServingOpen(shift) || guest.phase === 'expired') leaveUnserved(shift, guest)
  else moveToTable(shift, guest, table)
  // Repack after the departing guest has stepped sideways into the aisle.
  for (let i = index; i < shift.queue.length; i++) {
    const queued = shift.queue[i]
    const end = moveGuest(queued, shift.elapsed + 600, [queued.position, phoQueueSlots[i]])
    shift.trafficUntil = Math.max(shift.trafficUntil, end)
  }
}

function sample(shift: PhoShift, [min, max]: readonly [number, number]) {
  if (min === max) return min
  return Math.min(max, min + Math.floor(shift.random() * (max - min + 1)))
}

function arrivalsHaveSpace(shift: PhoShift) {
  return shift.customers.includes(null) || shift.queue.length < phoQueueSlots.length
}

function admitGuest(shift: PhoShift, table: number) {
  if (!arrivalsHaveSpace(shift) || (!shift.pendingArrivals && shift.elapsed < shift.nextArrival)) return
  const slot = openGuestSlot(shift)
  if (slot < 0) return
  if (shift.pendingArrivals === 0) {
    shift.pendingArrivals = sample(shift, shift.level.group)
    shift.nextArrival = shift.elapsed + sample(shift, shift.level.spawnMs)
  }
  const chance = shift.level.modifierChance
  const special = chance > 0 && (chance === 1 || shift.random() < chance)
  const guest = makeGuest(shift.arrivals++, slot, phoEntrance, shift.elapsed, special ? sample(shift, [0, 2]) : -1)
  shift.pendingArrivals--
  if (table >= 0) moveToTable(shift, guest, table)
  else {
    guest.phase = 'queued'
    shift.trafficUntil = moveGuest(guest, shift.elapsed, viaAisle(phoEntrance, phoQueueSlots[shift.queue.length]))
    shift.queue.push(guest)
  }
}

function stepCustomers(shift: PhoShift) {
  const now = shift.elapsed
  if (!shift.closing && shift.level.durationMs !== null && now >= shift.level.durationMs) closePhoShift(shift, 'expiry')
  for (const guest of shift.customers) {
    if (!guest) continue
    if (guest.phase === 'entering' && now >= guest.since) {
      guest.phase = 'waiting'
      guest.seatedAt = guest.since
    }
    if (guest.phase === 'waiting' && now >= guest.seatedAt! + shift.level.foodPatienceMs) guest.phase = 'expired'
    if (guest.phase === 'eating' && now >= guest.since + phoEatMs(guest.id)) guest.phase = 'awaiting-checkout'
  }
  for (const guest of shift.queue) {
    if (guest.phase === 'queued' && now >= guest.arrivedAt + shift.level.patienceMs) guest.phase = 'expired'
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

  let outgoing = shift.customers.findIndex((guest) => guest?.phase === 'awaiting-checkout')
  if (outgoing < 0) outgoing = shift.customers.findIndex((guest) => guest?.phase === 'expired')
  if (outgoing >= 0) {
    const guest = shift.customers[outgoing]!
    shift.customers[outgoing] = null
    if (guest.phase === 'expired') {
      leaveUnserved(shift, guest)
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
  const expired = shift.queue.findIndex((guest) => guest.phase === 'expired')
  if (expired >= 0) takeFromQueue(shift, expired, table)
  else if (shift.queue.length && (table >= 0 || !phoServingOpen(shift))) takeFromQueue(shift, 0, table)
  else if (shift.closing) {
    shift.finished = shift.queue.length === 0 && shift.customers.every((guest) => guest === null)
    if (shift.finished) shift.bowl = { stage: 'empty' }
  }
  else admitGuest(shift, table)
}

function nextGuestEvent(shift: PhoShift) {
  const now = shift.elapsed
  let next = shift.closing ? Infinity : (shift.level.durationMs ?? Infinity)
  const traffic = Math.max(now, shift.trafficUntil)
  if (traffic > now) next = Math.min(next, traffic)
  if (!shift.closing && arrivalsHaveSpace(shift)) {
    next = Math.min(next, Math.max(traffic, shift.pendingArrivals ? now : shift.nextArrival))
  }
  for (const guest of shift.customers) {
    if (guest?.phase === 'waiting') next = Math.min(next, guest.seatedAt! + shift.level.foodPatienceMs)
    if (guest?.phase === 'eating') next = Math.min(next, guest.since + phoEatMs(guest.id))
  }
  for (const guest of shift.queue) {
    if (guest.phase === 'queued') next = Math.min(next, guest.arrivedAt + shift.level.patienceMs)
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

export function nearbyPhoTarget(x: number, z: number, shift?: PhoShift, radius = 0.96): PhoTarget | null {
  let nearest: PhoTarget | null = null
  let distance = radius
  for (const station of phoKitchen) {
    if (shift && !canUsePhoStation(shift, station.id)) continue
    const gap = Math.hypot(x - (station.x + phoKitchenApproach), z - station.z)
    if (gap >= distance) continue
    distance = gap
    nearest = station.id
  }
  for (let i = 0; i < phoTables.length; i++) {
    if (shift && !canUsePhoStation(shift, i)) continue
    const table = phoTables[i]
    const gap = Math.hypot(x - (table.x + phoTableApproach), z - table.z)
    if (gap >= distance) continue
    distance = gap
    nearest = i
  }
  if ((!shift || phoCanDiscard(shift)) && Math.hypot(x - (phoTrash.x + phoTableApproach), z - phoTrash.z) < distance) {
    return 'trash'
  }
  return nearest
}

// The auto-action zone stays clear of the central aisle.
export function phoInteractionZone(x: number, z: number) {
  return nearbyPhoTarget(x, z, undefined, 0.5)
}

export function phoArrivalAction(shift: PhoShift, zone: PhoTarget | null, previous: PhoTarget | null) {
  if (zone === null || zone === previous || !canUsePhoStation(shift, zone)) return null
  return zone === 'noodles' && shift.bowl.stage === 'cooking' ? null : zone
}

export function phoServingOpen(shift: PhoShift) {
  return !shift.finished && shift.closing !== 'quit' && shift.closing !== 'impatience' && shift.tutorial !== 'ready'
}

function phoScoresActive(shift: PhoShift) {
  if (!phoServingOpen(shift)) return false
  const { durationMs } = shift.level
  return durationMs === null ? shift.closing === null : shift.elapsed < durationMs
}

export function nextPhoTarget(shift: PhoShift): PhoTarget | null {
  if (!phoServingOpen(shift)) return null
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

export function phoWaitingSatisfaction(waitedMs: number, patienceMs: number) {
  const elapsed = Math.max(0, waitedMs / patienceMs)
  return Math.round(100 - Math.min(elapsed, 0.5) * 40 - Math.min(Math.max(0, elapsed - 0.5), 0.25) * 80)
}

export function noodleQuality(ms: number): PhoQuality {
  if (ms < perfectNoodlesFrom) return 'undercooked'
  return ms <= perfectNoodlesUntil ? 'perfect' : 'overcooked'
}

function canUsePhoStation(shift: PhoShift, target: PhoTarget) {
  if (!phoServingOpen(shift)) return false
  const stage = shift.bowl.stage
  if (target === 'trash') return phoCanDiscard(shift)
  if (target === 'noodles') return stage === 'empty' || stage === 'cooking'
  if (target === 'assembly') return stage === 'noodles'
  if (target === 'broth') return stage === 'assembled'
  return stage === 'ready' && shift.customers[target]?.phase === 'waiting'
}

export function phoCanDiscard(shift: PhoShift) {
  const stage = shift.bowl.stage
  return phoServingOpen(shift) && !shift.tutorial && stage !== 'empty' && stage !== 'cooking'
}

export function discardPhoBowl(shift: PhoShift) {
  if (!phoCanDiscard(shift)) return false
  shift.bowl = { stage: 'empty' }
  shift.lastRejection = null
  return true
}

export function matchesPhoOrder(bowl: PhoToppings, order: PhoToppings) {
  return bowl.recipe === order.recipe && bowl.onions === order.onions && bowl.extra === order.extra
}

export function phoCoinDelta(shift: PhoShift, credited: number) {
  return Math.max(0, shift.coins - credited)
}

export function usePhoStation(shift: PhoShift, target: PhoTarget, toppings?: PhoToppings): boolean {
  if (target === 'trash') return discardPhoBowl(shift)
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
    if (!matchesPhoOrder(bowl.toppings, customer.order)) {
      shift.lastRejection = { table: target, at: shift.elapsed }
      return false
    }
    const waited = shift.tutorial ? 0 : shift.elapsed - customer.seatedAt!
    const penalty = phoQualityPenalty[bowl.quality]
    const score = Math.max(0, phoWaitingSatisfaction(waited, shift.level.foodPatienceMs) - penalty.satisfaction)
    const coins = Math.max(0, Math.round(score / 10) - penalty.xu)
    customer.phase = 'eating'
    customer.since = shift.elapsed
    shift.bowl = { stage: 'empty' }
    shift.lastRejection = null
    shift.lastServe = { table: target, score, quality: bowl.quality, at: shift.elapsed }
    if (shift.tutorial) {
      shift.tutorial = 'ready'
      return true
    }
    customer.due = coins
    if (phoScoresActive(shift)) {
      shift.completed++
      shift.satisfaction += score
      const goal = shift.level.mode === 'rush' ? shift.level.thresholds[2] : shift.level.target
      if (!shift.closing && shift.completed >= goal) closePhoShift(shift, 'goal')
    }
  } else return false
  return true
}

export function phoAverageSatisfaction(shift: PhoShift): number {
  return shift.completed ? Math.round(shift.satisfaction / shift.completed) : 0
}
