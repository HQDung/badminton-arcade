export const phoShiftMs = 5 * 60_000
export const perfectNoodlesFrom = 3_000
export const perfectNoodlesUntil = 5_000
export const phoPatienceMs = 46_000
export const phoWalkMs = 2_400

export const phoRoom = { x0: -44.6, x1: -38.4, z0: 13, z1: 24.9 }
export const phoEntrance = { x: -41.5, z: 24.45 }
export const phoStart = { x: -41.5, z: 23.15 }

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
  order: PhoToppings
  phase: 'entering' | 'waiting' | 'eating' | 'leaving'
  since: number
}

export type PhoShift = {
  elapsed: number
  tutorial: 'practice' | 'ready' | null
  lastServe: { table: number; coins: number; score: number; at: number } | null
  nextArrival: number
  arrivals: number
  customers: (PhoCustomer | null)[]
  bowl: PhoBowl
  completed: number
  failed: number
  satisfaction: number
  coins: number
}

const recipes: readonly PhoRecipe[] = ['tai', 'nam', 'taiNam']

export function startPhoShift(tutorial = false): PhoShift {
  return {
    elapsed: 0, nextArrival: 0, arrivals: 0,
    tutorial: tutorial ? 'practice' : null, lastServe: null,
    customers: [tutorial ? { order: { recipe: 'tai', onions: false, extra: true }, phase: 'waiting', since: 0 } : null, null, null],
    bowl: { stage: 'empty' }, completed: 0, failed: 0, satisfaction: 0, coins: 0,
  }
}

export function advancePhoShift(shift: PhoShift, elapsed: number) {
  if (shift.tutorial) {
    shift.elapsed = Math.max(shift.elapsed, elapsed)
    return
  }
  if (shift.elapsed >= phoShiftMs) return
  shift.elapsed = Math.min(phoShiftMs, Math.max(shift.elapsed, elapsed))
  const ended = shift.elapsed === phoShiftMs
  for (let i = 0; i < phoTables.length; i++) {
    const customer = shift.customers[i]
    if (!customer) continue
    if (ended) {
      if (customer.phase === 'entering' || customer.phase === 'waiting') shift.failed++
      shift.customers[i] = null
      continue
    }
    if (customer.phase === 'entering' && shift.elapsed >= customer.since + phoWalkMs) {
      customer.phase = 'waiting'
      customer.since += phoWalkMs
    }
    if (customer.phase === 'waiting' && shift.elapsed >= customer.since + phoPatienceMs) {
      shift.failed++
      customer.phase = 'leaving'
      customer.since += phoPatienceMs
    }
    if (customer.phase === 'eating' && shift.elapsed >= customer.since + 4_000) {
      customer.phase = 'leaving'
      customer.since += 4_000
    }
    if (customer.phase === 'leaving' && shift.elapsed >= customer.since + phoWalkMs) shift.customers[i] = null
  }
  if (ended) {
    shift.bowl = { stage: 'empty' }
    return
  }
  if (shift.elapsed < shift.nextArrival || shift.elapsed > phoShiftMs - 18_000) return
  const table = shift.customers.indexOf(null)
  if (table === -1) return
  const id = shift.arrivals++
  shift.customers[table] = {
    phase: 'entering', since: shift.elapsed,
    order: { recipe: recipes[id % recipes.length], onions: id % 5 !== 1, extra: id % 4 >= 2 },
  }
  shift.nextArrival = shift.elapsed + 13_000
}

export function nearbyPhoTarget(x: number, z: number): PhoTarget | null {
  let nearest: PhoTarget | null = null
  let distance = 0.96
  for (const station of phoKitchen) {
    const gap = Math.hypot(x - (station.x + 1.07), z - station.z)
    if (gap >= distance) continue
    distance = gap
    nearest = station.id
  }
  for (let i = 0; i < phoTables.length; i++) {
    const table = phoTables[i]
    const gap = Math.hypot(x - (table.x - 1.22), z - table.z)
    if (gap >= distance) continue
    distance = gap
    nearest = i
  }
  return nearest
}

export function nextPhoTarget(shift: PhoShift): PhoTarget | null {
  if (shift.tutorial === 'ready') return null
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

export function usePhoStation(shift: PhoShift, target: PhoTarget, toppings?: PhoToppings): number {
  if (shift.tutorial === 'ready' || (!shift.tutorial && shift.elapsed >= phoShiftMs)) return 0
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
    if (customer?.phase !== 'waiting') return 0
    const { order } = customer
    const accuracy = (order.recipe === bowl.toppings.recipe ? 34 : 0)
      + (order.onions === bowl.toppings.onions ? 8 : 0)
      + (order.extra === bowl.toppings.extra ? 8 : 0)
    const quality = bowl.quality === 'perfect' ? 30 : bowl.quality === 'undercooked' ? 10 : 5
    const wait = shift.tutorial ? 20 : 20 * (1 - (shift.elapsed - customer.since) / phoPatienceMs)
    const score = Math.round(accuracy + quality + wait)
    const coins = Math.max(1, Math.round(score / 10))
    customer.phase = 'eating'
    customer.since = shift.elapsed
    shift.bowl = { stage: 'empty' }
    shift.lastServe = { table: target, coins: shift.tutorial ? 0 : coins, score, at: shift.elapsed }
    if (shift.tutorial) {
      shift.tutorial = 'ready'
      return 0
    }
    shift.completed++
    shift.satisfaction += score
    shift.coins += coins
    return coins
  }
  return 0
}

export function phoAverageSatisfaction(shift: PhoShift): number {
  const total = shift.completed + shift.failed
  return total ? Math.round(shift.satisfaction / total) : 0
}
