// Who lives on the safari island, and what the ticket desk sells. Plain numbers:
// metres, metres per second, seconds and Xu. No DOM or Babylon.
import type { HabitatId } from './safariLand'

export const animalIds = ['voi', 'huou', 'vang', 'dadieu', 'sutu', 'tegiac', 'hama', 'honghac', 'casau', 'khi', 'ho', 'heovoi', 'gautruc', 'nai', 'canhcut', 'gautrang', 'denui', 'gaunau', 'lacda', 'cay', 'trau', 'cuu',
  'saola', 'vooc', 'tete', 'gaudo', 'hotrang', 'cong', 'chuottui', 'ruabien', 'haicau', 'rongdat', 'ruadat', 'okapi', 'baotuyet'] as const
export type AnimalId = typeof animalIds[number]
// What each does by itself when a visitor is near; predators only once fed.
export type Trick = 'greet' | 'splash' | 'dance' | 'sniff' | 'roll' | 'leap' | 'stand' | 'snow' | 'spit' | 'curl' | 'hide' | 'fan' | 'box' | 'gift' | 'clap' | 'dig'
export type Attack = 'pack' | 'roof' | 'pounce' | 'snowball' | 'hug' | 'drag' | 'tail' | 'ram'
export type AnimalKind = {
  count: number
  home: HabitatId
  walk: number
  run: number
  // Runs off when a walker comes this close.
  shy: number
  size: number
  // Hunts visitors, and only ever tosses them in the air.
  fierce?: boolean
  // A way of its own to go for a visitor, between clawing.
  attack?: Attack
  // Charges and bumps instead of clawing.
  rams?: boolean
  trick?: Trick
  // One of the few of its kind, marked on the island's map.
  rare?: boolean
  // Comes up only to a walker who stands still.
  curious?: boolean
  // Gets about in hops.
  hops?: boolean
  swims?: boolean
  // Keeps to the water and its edge.
  bank?: boolean
  // Falls in behind a walker.
  follows?: boolean
  // Rides on the roof of a car.
  rides?: boolean
  // Runs along beside a car.
  races?: boolean
  // Sprays water, which washes a car clean.
  sprays?: boolean
}
const herd = (count: number) => Math.round(count * 1.05)
const kind = (count: number, home: HabitatId, walk: number, run: number, more: Partial<AnimalKind> = {}): AnimalKind =>
  ({ count: herd(count), home, walk, run, shy: 0, size: 1, ...more })
const rare = (count: number, home: HabitatId, walk: number, run: number, more: Partial<AnimalKind>): AnimalKind =>
  ({ ...kind(0, home, walk, run, more), count, rare: true })

export const animalKinds: Record<AnimalId, AnimalKind> = {
  voi: kind(7, 'savan', 1.1, 3.6, { size: 1.25, sprays: true }),
  huou: kind(8, 'savan', 1.2, 5.5, { shy: 4, size: 1.1, trick: 'greet' }),
  vang: kind(16, 'savan', 1.3, 6.3, { shy: 8, races: true }),
  dadieu: kind(6, 'savan', 1.5, 9.4, { shy: 6, races: true }),
  sutu: kind(5, 'savan', 1.1, 4.7, { size: 1.15, fierce: true, attack: 'pack', trick: 'roll' }),
  tegiac: kind(3, 'savan', 1, 4.9, { size: 1.15, fierce: true, attack: 'ram', rams: true }),
  hama: kind(7, 'dam', 0.7, 2, { size: 1.2, swims: true, trick: 'splash' }),
  honghac: kind(22, 'bien', 0.7, 5, { shy: 7, swims: true, trick: 'dance' }),
  casau: kind(8, 'dam', 0.6, 4.5, { size: 1.2, fierce: true, attack: 'drag', swims: true, bank: true }),
  khi: kind(14, 'rung', 1.8, 5.6, { shy: 3, rides: true }),
  ho: kind(4, 'rung', 1.1, 4.8, { size: 1.15, fierce: true, attack: 'roof', trick: 'roll' }),
  heovoi: kind(8, 'rung', 0.9, 4, { shy: 7, trick: 'sniff' }),
  gautruc: kind(7, 'rung', 0.6, 2.6, { trick: 'roll' }),
  nai: kind(14, 'hoa', 1.2, 6.5, { shy: 9, trick: 'leap' }),
  canhcut: kind(20, 'tuyet', 0.8, 2.6, { follows: true, trick: 'leap' }),
  gautrang: kind(4, 'tuyet', 1, 4.6, { size: 1.2, fierce: true, attack: 'snowball', trick: 'snow' }),
  denui: kind(16, 'tuyet', 1.3, 6, { shy: 9, trick: 'leap' }),
  gaunau: kind(3, 'tuyet', 1, 4.6, { size: 1.2, fierce: true, attack: 'hug', trick: 'stand' }),
  lacda: kind(8, 'samac', 1, 4.6, { shy: 3, trick: 'spit' }),
  cay: kind(14, 'samac', 1.2, 4.5, { shy: 6, trick: 'stand' }),
  trau: kind(7, 'dam', 0.8, 3.4, { trick: 'greet' }),
  cuu: kind(14, 'hoa', 0.9, 4.4, { shy: 6, trick: 'leap' }),
  saola: rare(3, 'rung', 1, 6, { shy: 9, curious: true, trick: 'greet' }),
  vooc: rare(9, 'rung', 1.6, 5.4, { shy: 2, trick: 'gift' }),
  tete: rare(6, 'dem', 0.7, 2, { trick: 'curl' }),
  gaudo: rare(8, 'rung', 0.9, 4, { trick: 'stand' }),
  hotrang: rare(2, 'tuyet', 1.1, 4.8, { size: 1.2, fierce: true, attack: 'roof', trick: 'roll' }),
  cong: rare(9, 'hoa', 0.8, 3.6, { trick: 'fan' }),
  chuottui: rare(16, 'samac', 1.8, 7, { hops: true, races: true, trick: 'box' }),
  ruabien: rare(7, 'bien', 0.4, 1.2, { swims: true, trick: 'dig' }),
  haicau: rare(9, 'bien', 0.8, 2.6, { swims: true, trick: 'clap' }),
  rongdat: rare(4, 'lua', 0.8, 4.4, { size: 1.15, fierce: true, attack: 'tail', trick: 'roll' }),
  ruadat: rare(9, 'lua', 0.3, 0.6, { size: 1.2, trick: 'hide' }),
  okapi: rare(10, 'dem', 1.1, 5.6, { shy: 8, curious: true, trick: 'greet' }),
  baotuyet: rare(2, 'tuyet', 1.2, 5, { fierce: true, attack: 'pounce', trick: 'roll' }),
}
export const rareIds = ['saola', 'vooc', 'tete', 'gaudo', 'hotrang', 'cong', 'chuottui', 'ruabien', 'haicau', 'rongdat', 'ruadat', 'okapi', 'baotuyet'] as const satisfies readonly AnimalId[]
// Everyone in the album, the rare ones first.
export const albumIds: readonly AnimalId[] = [...rareIds, ...animalIds.filter((id) => !animalKinds[id].rare)]
// Metres a second on foot: walking, chased, and the same in running shoes.
export const footPace = { walk: 3.6, run: 5.2, shoes: 6.8, shoesRun: 8 }
// How near a visitor has to come for an animal to go into it.
export const meetReach = 18
export const metStorageKey = 'badminton-arcade.safari-met'
export function readMet(raw: string | null | undefined): AnimalId[] {
  try {
    const saved: unknown = JSON.parse(raw ?? '')
    return Array.isArray(saved) ? albumIds.filter((id) => saved.includes(id)) : []
  } catch { return [] }
}

// How the island paces itself, in seconds: one meeting with predators at a time, then a
// good while of nothing but animals to look at.
export const pacing = {
  // After the gate: no hunt, and nobody runs along with the car.
  arrival: 25, settle: 15,
  // Between two hunts, and up to so much longer.
  peace: 26, more: 12,
  // After changing cars: whoever was hunting stays with the old one.
  fresh: 35,
  // Scratches after which a predator has had its fun.
  enough: 2,
  // Once in each quiet while, that long into it, one predator goes for the car all for show:
  // it bites and claws so many times, but the car takes no harm and drives on as before.
  show: 7, bites: 5, breath: 5,
  // As many run along beside a car at once, and the pause until the next do.
  racers: 2, raceRest: 14,
} as const

export const carIds = ['jeep', 'buggy', 'volt'] as const
export type CarId = typeof carIds[number]
// What is paid for to get about: running shoes or a car.
export const paidIds = ['shoes', ...carIds] as const
export type PaidId = typeof paidIds[number]
export type RideId = 'foot' | PaidId
export const rideIds: readonly RideId[] = ['foot', ...paidIds]
export type Car = {
  cost: number
  // How fast it goes by itself, and flat out: a key held down or the stick pushed all the way.
  speed: number
  rush: number
  // Scratches it takes before it limps: the dearer the car, the more. An elephant's shower or a stop by a hut mends it.
  armour: number
  // What is left of its speed then. The two dearest hardly slow down.
  limp: number
  // Height of the roof, where the monkeys sit.
  roof: number
  turn: number
  // The driver can be seen.
  open: boolean
  // Front and back wheels: size against a normal one, and how far from the middle.
  wheels: readonly [number, number, number, number]
  track: number
  shock?: boolean
}
// A car is paid for on every visit, and is gone once its visitor is out again.
// A predator leaves after about two scratches (`enough`), so these are three meetings for a
// jeep and nine for the volt.
export const cars: Record<CarId, Car> = {
  jeep: { cost: 20, speed: 9, rush: 9.9, armour: 6, limp: 0.4, roof: 2.86, turn: 1.7, open: true, wheels: [1, 1.25, 1, -1.3], track: 0.95 },
  buggy: { cost: 65, speed: 9.5, rush: 11.5, armour: 14, limp: 0.87, roof: 2.35, turn: 1.7, open: true, wheels: [0.9, 1.15, 1.25, -1.2], track: 0.95 },
  volt: { cost: 90, speed: 10, rush: 13.5, armour: 18, limp: 0.9, roof: 3.3, turn: 1.7, open: false, wheels: [1.15, 1.4, 1.15, -1.4], track: 1.08, shock: true },
}
export const shoesCost = 3
export const rideCost = (id: RideId) => id === 'foot' ? 0 : id === 'shoes' ? shoesCost : cars[id].cost
export const wheelRadius = 0.46
// Out of five, for the desk's picture bars: speed, and safety from predators.
export const rideBars: Record<RideId, readonly [number, number]> = { foot: [1, 0], shoes: [2, 0], jeep: [3, 2], buggy: [4, 4], volt: [5, 5] }

// What sets each apart, shown as small drawings at the desk.
export type RideTrait = 'hide' | 'view' | 'rush' | 'steady' | 'shock'
export const rideTraits: Record<RideId, readonly RideTrait[]> = { foot: ['hide'], shoes: ['hide', 'rush'], jeep: ['view'], buggy: ['rush', 'steady'], volt: ['rush', 'shock'] }

export const goodIds = ['fruit', 'fish', 'air', 'zebra'] as const
export type GoodId = typeof goodIds[number]
export const goods: Record<GoodId, { cost: number; gives: number; max: number }> = {
  fruit: { cost: 2, gives: 5, max: 4 },
  fish: { cost: 3, gives: 3, max: 4 },
  air: { cost: 4, gives: 3, max: 2 },
  zebra: { cost: 5, gives: 1, max: 3 },
}
export const entryCost = 5

export type Bag = Record<GoodId, number>
export const emptyBag = (): Bag => ({ fruit: 0, fish: 0, air: 0, zebra: 0 })
// What a visitor holds: a ticket, good for one visit and for the day at most, the shoes and
// cars they paid for, and whatever is left of the goods. All of it is used up once they are
// out through the gate again (`inside`: they have been on the island with this ticket).
export type Pass = { day: string; ride: RideId; paid: readonly PaidId[]; bag: Bag; inside: boolean }
export const emptyPass = (): Pass => ({ day: '', ride: 'foot', paid: [], bag: emptyBag(), inside: false })
export type Order = { ride: RideId; packs: Bag }
export const hasTicket = (pass: Pass, day: string) => pass.day === day
// Nothing outlasts its ticket.
const holds = (pass: Pass, day: string, ride: RideId) => ride === 'foot' || (hasTicket(pass, day) && pass.paid.includes(ride))
export function orderCost({ ride, packs }: Order, pass: Pass, day: string): number {
  return (hasTicket(pass, day) ? 0 : entryCost) + (holds(pass, day, ride) ? 0 : rideCost(ride))
    + goodIds.reduce((sum, id) => sum + goods[id].cost * packs[id], 0)
}
export function takeOrder({ ride, packs }: Order, pass: Pass, day: string): Pass {
  const now = hasTicket(pass, day) ? pass : emptyPass()
  const bag = { ...now.bag }
  for (const id of goodIds) bag[id] += packs[id] * goods[id].gives
  return { ...now, day, ride, paid: ride === 'foot' || now.paid.includes(ride) ? now.paid : [...now.paid, ride], bag }
}
export const passStorageKey = 'badminton-arcade.safari-pass'
// The buggy took the truck's place: whoever paid for a truck has a buggy, and whoever paid for both is paid one back.
const placeOf = (id: unknown) => id === 'truck' ? 'buggy' : id
export function owedForOldCars(raw: string | null | undefined): number {
  try {
    const saved = JSON.parse(raw ?? '') as { cars?: unknown } | null
    return Array.isArray(saved?.cars) && saved.cars.includes('truck') && saved.cars.includes('buggy') ? 40 : 0
  } catch { return 0 }
}
// Anything missing or odd in the saved text counts as not owned.
export function readPass(raw: string | null | undefined): Pass {
  const pass = emptyPass()
  try {
    const saved = JSON.parse(raw ?? '') as { day?: unknown; ride?: unknown; paid?: unknown; cars?: unknown; inside?: unknown; bag?: Record<string, unknown> } | null
    if (typeof saved?.day === 'string') pass.day = saved.day
    // Saved before shoes were a ride: cars in a list of their own, shoes in the bag.
    const paid: unknown = saved?.paid ?? saved?.cars
    if (Array.isArray(paid)) pass.paid = paidIds.filter((id) => paid.some((one) => placeOf(one) === id))
    const shod = Number(saved?.bag?.shoes) > 0
    if (shod && !pass.paid.includes('shoes')) pass.paid = ['shoes', ...pass.paid]
    const ride = pass.paid.find((id) => id === placeOf(saved?.ride))
    if (ride) pass.ride = ride
    else if (shod) pass.ride = 'shoes'
    pass.inside = saved?.inside === true
    for (const id of goodIds) {
      const left = Number(saved?.bag?.[id])
      if (Number.isFinite(left) && left > 0) pass.bag[id] = Math.min(99, Math.floor(left))
    }
  } catch { /* a first visit */ }
  return pass
}
