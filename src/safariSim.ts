// The safari as a set of numbers: every animal, car, thrown fruit and blow-up
// zebra. `stepSafari` (safariSim.hot.ts) moves it all on by one frame; this file
// sets it up and carries out what the visitor asks for. No DOM or Babylon.
import {
  animalIds, animalKinds, cars, emptyBag, pacing, type AnimalId, type AnimalKind, type Bag, type CarId, type RideId,
} from './safariKinds'
import { driveRoute, groundY, habitatAt, habitats, nearestRoad, onSafari, safariLand, safariMiddleZ, safariGateX, type HabitatId, type LandPoint } from './safariLand'
import { canStand, chance, quickRun, scare, stepSafari } from './safariSim.hot'
import type { Spray } from './safariSurface'
import { burst } from './safariTools.hot'
import { struck } from './folkStage.hot'

export type AnimalMode = 'idle' | 'flee' | 'hunt' | 'food' | 'play' | 'ride' | 'visit'
export type Animal = {
  id: AnimalId; kind: AnimalKind; index: number
  x: number; y: number; z: number; yaw: number
  homeX: number; homeZ: number; goalX: number; goalZ: number
  mode: AnimalMode
  timer: number; cool: number; tame: number
  // For the drawing: step, stride, hop, rearing up, fur on end.
  phase: number; stride: number; jump: number; rear: number; puff: number
  claw: number; bite: number; spray: number; lift: number;
  // Its own trick: seconds in, seconds until the next, how far it is turned over,
  // how tightly it is tucked in, how high it leaps, and where a kick sends it.
  act: number; wait: number; over: number; tuck: number; up: number; pushX: number; pushZ: number; race: number
  // Knocked into the air by a car, and when that last happened.
  inAir: boolean; rise: number; fallX: number; fallZ: number; hitAt: number
  // Its attack: seconds in, seconds until the next, where it is aimed, and if it struck.
  move: number; rest: number; aimX: number; aimZ: number; struck: boolean
  host: CarState | null; seat: number; place: number
}
export type CarState = {
  id: CarId | 'parked'
  x: number; y: number; z: number; yaw: number; pitch: number
  speed: number; scars: number; pushX: number; pushZ: number; riders: number; shockIn: number; cough: number
  // How fast it is turning, eased so that nothing on screen jerks.
  spin: number
  // Sent round by a blow, how freely it rolls this moment, and snow on its windscreen.
  whirl: number; grip: number; frost: number
  // Its wheels are in water.
  wet: boolean
}
export type Morsel = { on: boolean; down: boolean; fish: boolean; x: number; y: number; z: number; vx: number; vy: number; vz: number; left: number; life: number }
export type Decoy = { on: boolean; x: number; z: number; yaw: number; life: number; hit: number }
export type SafariSound = 'growl' | 'snap' | 'scratch' | 'bump' | 'bonk' | 'toss' | 'horn' | 'shock' | 'inflate' | 'love' | 'mend' | 'monkey' | 'spray' | 'cough' | 'splash' | 'boing' | 'found'
export type PuffLook = Spray | 'spark' | 'water' | 'heart' | 'smoke' | 'steam' | 'mist' | 'shock'
export type Safari = {
  // Every kind of animal this visitor has come close to.
  met: Set<AnimalId>
  animals: Animal[]
  cars: CarState[]
  own: CarState | null
  food: Morsel[]
  decoys: Decoy[]
  bag: Bag
  // Running shoes paid for on this visit, and whether they are on.
  shoes: boolean
  worn: boolean
  // The person. Their steps are taken by the lobby; being tossed or driven by the safari.
  visitor: { x: number; y: number; z: number; yaw: number; car: CarState | null; inAir: boolean; rise: number; fallX: number; fallZ: number; spin: number; hunted: boolean; calm: number; lastX: number; lastZ: number }
  // Where they last walked, for the penguins behind them.
  trail: { x: Float32Array; z: Float32Array; head: number; count: number }
  line: Animal[]
  // `home`: the lap is done, so out through the gate and over the bridge.
  drive: { steer: number; gas: number; auto: boolean; idle: number; goal: boolean; goalX: number; goalZ: number; home: boolean
    /** The bends on the way to a place picked on the map, which of them is next, how near to stop, how near it has come to the next of them and how long ago, how long it still backs out, how often it has, and whether it got there. */
    way: readonly LandPoint[]; at: number; near: number; best: number; held: number; back: number; tries: number; there: boolean }
  // Another car on the way that the visitor is asked about, since when, those already
  // answered, and the one they are pulling up to.
  offer: CarState | null
  offeredAt: number
  hushed: Set<CarState>
  swapTo: CarState | null
  // The pace of it all (`pacing`): seconds until a predator may hunt and until animals may run
  // along again, how many do each now, and the scratches of the hunt that is on.
  truce: number
  raceIn: number
  hunters: number
  // It is a pride of lions, who come together.
  pride: boolean
  racers: number
  toll: number
  // The hunt that is on is only for show, and how long until the one of this quiet while.
  mock: boolean
  // The visitor is on foot on a quick run, set by the lobby; a car's run is `drive.goal`.
  run: boolean
  // The animal the visitor is on the way to befriend: it waits for them.
  sought: Animal | null
  showIn: number
  // Until the next gentle animal comes over by itself.
  callIn: number
  time: number
  seed: number
  // How far from the visitor animals think and are drawn.
  sound: (name: SafariSound) => void
  puff: (look: PuffLook, x: number, y: number, z: number, vx: number, vy: number, vz: number, size: number, life: number) => void
}
export { stepSafari }

const nothing = () => {}
const car = (id: CarState['id'], x: number, z: number, yaw: number): CarState =>
  ({ id, x, y: groundY(x, z), z, yaw, pitch: 0, speed: 0, scars: 0, pushX: 0, pushZ: 0, riders: 0, shockIn: 0, cough: 0, spin: 0, whirl: 0, grip: 1, frost: 0, wet: false })
// How worn a car is: 0 as new, 1 and more broken down and smoking.
export const wear = ({ id, scars }: CarState) => scars / carRules(id).armour
export const carRules = (id: CarState['id']) => cars[id === 'parked' ? 'jeep' : id]

export function makeSafari(seed = 11): Safari {
  const pieces = safariPieces(seed)
  for (;;) {
    const { done, value } = pieces.next()
    if (done) return value
  }
}
// The same, with a pause after each kind of animal.
export function* safariPieces(seed = 11): Generator<undefined, Safari> {
  const safari: Safari = {
    animals: [], cars: safariLand().huts.map((hut) => car('parked', hut.car.x, hut.car.z, hut.yaw)), own: null, offer: null, offeredAt: 0, hushed: new Set(), swapTo: null, truce: 0, raceIn: 0, hunters: 0, pride: false, racers: 0, toll: 0, mock: false, run: false, sought: null, showIn: Infinity, callIn: 3,
    food: Array.from({ length: 12 }, () => ({ on: false, down: false, fish: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, left: 0, life: 0 })),
    decoys: Array.from({ length: 3 }, () => ({ on: false, x: 0, z: 0, yaw: 0, life: 0, hit: 0 })),
    bag: emptyBag(), shoes: false, worn: true,
    visitor: { x: 0, y: 0, z: 0, yaw: 0, car: null, inAir: false, rise: 0, fallX: 0, fallZ: 0, spin: 0, hunted: false, calm: 0, lastX: 0, lastZ: 0 },
    trail: { x: new Float32Array(180), z: new Float32Array(180), head: 0, count: 0 }, line: [],
    drive: { steer: 0, gas: 0, auto: true, idle: 9, goal: false, goalX: 0, goalZ: 0, home: false, way: [], at: 0, near: 1.6, best: Infinity, held: 0, back: 0, tries: 0, there: false },
    time: 0, met: new Set(), seed, sound: nothing, puff: nothing,
  }
  const { road } = safariLand()
  const ways = new Map<HabitatId, { x: number; z: number }[]>()
  for (const p of road) {
    const id = habitatAt(p.x, p.z)
    const way = ways.get(id)
    if (way) way.push(p)
    else ways.set(id, [p])
  }
  for (const id of animalIds) {
    yield
    const kind = animalKinds[id]
    const home = habitats.find((habitat) => habitat.id === kind.home)!
    // Some of each kind live by the road, spread along it, so every stretch has company.
    // Of the predators only the rare ones do.
    const way = ways.get(kind.home) ?? []
    const beside = kind.fierce && !kind.rare ? 0 : Math.min(14, Math.ceil(kind.count * 0.6))
    for (let index = 0; index < kind.count; index++) {
      let x = home.x
      let z = home.z
      let settled = false
      for (let tries = 0; index < beside && way.length > 0 && !settled && tries < 40; tries++) {
        const { x: px, z: pz } = way[Math.floor((index + chance(safari)) / beside * way.length)]
        const angle = chance(safari) * 2 * Math.PI
        const far = (kind.fierce ? 11 : 7) + chance(safari) * 6
        x = px + Math.cos(angle) * far
        z = pz + Math.sin(angle) * far
        const bend = road[nearestRoad(x, z)]
        settled = habitatAt(x, z) === kind.home && canStand(kind, x, z) && Math.hypot(bend.x - x, bend.z - z) > (kind.fierce ? 9 : 5)
      }
      for (let tries = 0; !settled && tries < 200; tries++) {
        const angle = chance(safari) * 2 * Math.PI
        const far = Math.sqrt(chance(safari)) * (tries < 60 ? 45 : 74)
        x = home.x + Math.cos(angle) * far
        z = home.z + Math.sin(angle) * far
        const bend = road[nearestRoad(x, z)]
        if (habitatAt(x, z) === kind.home && canStand(kind, x, z) && Math.hypot(bend.x - x, bend.z - z) > (kind.fierce ? 9 : 5)) break
      }
      safari.animals.push({
        id, kind, index, x, y: groundY(x, z), z, yaw: chance(safari) * 6.3, homeX: x, homeZ: z, goalX: x, goalZ: z,
        mode: 'idle', timer: chance(safari) * 5, cool: 0, tame: 0, phase: chance(safari) * 6, stride: 0, jump: 0, rear: 0, puff: 0,
        claw: 0, bite: 0, spray: 0, lift: 0, act: 0, wait: 1 + index % 5 * 1.5, over: 0, tuck: 0, up: 0, pushX: 0, pushZ: 0, race: 0, inAir: false, rise: 0, fallX: 0, fallZ: 0, hitAt: -9, move: 0, rest: 0, aimX: 0, aimZ: 0, struck: false, host: null, seat: 0, place: -1,
      })
    }
  }
  yield
  lineRoad(safari)
  return safari
}

// Where few or none of a habitat's own are gentle, others that like it there come over.
const guests: Partial<Record<HabitatId, readonly AnimalId[]>> = {
  dam: ['honghac'], dem: ['heovoi', 'nai'], lua: ['cay', 'lacda'],
}
// Company all along the road and on both sides of it: wherever a stretch is empty, one
// that lives far off in the wild moves there.
function lineRoad(safari: Safari) {
  const { road } = safariLand()
  const sight = 22
  // Those who live out of sight of the road, by kind.
  const spare = new Map<AnimalId, Animal[]>()
  const close: Animal[] = []
  for (const a of safari.animals) {
    const bend = road[nearestRoad(a.x, a.z)]
    const d = Math.hypot(bend.x - a.x, bend.z - a.z)
    if (d < sight) close.push(a)
    else if (!a.kind.fierce) spare.set(a.id, [...spare.get(a.id) ?? [], a])
  }
  // Every few metres is close enough.
  for (let i = 0; i < road.length; i += 4) {
    const p = road[i]
    if (p.x > safariGateX - 14) continue
    const next = road[(i + 1) % road.length]
    const long = Math.hypot(next.x - p.x, next.z - p.z) || 1
    const ox = (next.z - p.z) / long
    const oz = (p.x - next.x) / long
    const home = habitatAt(p.x, p.z)
    for (const side of [-1, 1]) {
      if (close.some((a) => Math.hypot(a.x - p.x, a.z - p.z) < sight && ((a.x - p.x) * ox + (a.z - p.z) * oz) * side > 0)) continue
      const kinds = [...animalIds.filter((id) => animalKinds[id].home === home), ...guests[home] ?? []].filter((id) => spare.get(id)?.length)
      settle: for (const id of kinds) {
        for (const far of [9, 7, 11, 13]) {
          const x = p.x + ox * side * far
          const z = p.z + oz * side * far
          if (!canStand(animalKinds[id], x, z)) continue
          const bend = road[nearestRoad(x, z)]
          if (Math.hypot(bend.x - x, bend.z - z) < 5.5) continue
          const a = spare.get(id)!.pop()!
          Object.assign(a, { x, z, y: groundY(x, z), homeX: x, homeZ: z, goalX: x, goalZ: z })
          close.push(a)
          break settle
        }
      }
    }
  }
}

// Who the animals look at: the car, or the person on foot.
const self = (safari: Safari) => safari.visitor.car ?? safari.visitor

// Hands over the ride bought at the desk, on the bridge side of the landing.
export function giveRide(safari: Safari, ride: RideId) {
  if (safari.own) {
    if (safari.visitor.car === safari.own) stepOut(safari)
    safari.cars.splice(safari.cars.indexOf(safari.own), 1)
    safari.own = null
  }
  // New shoes are on, whatever was done with the last pair.
  safari.shoes = ride === 'shoes'
  safari.worn = true
  if (ride === 'foot' || ride === 'shoes') return
  safari.own = car(ride, -181.5, safariMiddleZ + 1.6, -Math.PI / 2)
  safari.cars.push(safari.own)
}

const reachCar = 5
export function nearCar(safari: Safari): CarState | null {
  const { x, z } = safari.visitor
  let best: CarState | null = null
  let near = reachCar
  for (const one of safari.cars) {
    const d = Math.hypot(one.x - x, one.z - z)
    if (d < near) { near = d; best = one }
  }
  return best
}
export const brokenDown = (one: CarState) => wear(one) >= 1
// The nearest car that still runs, for a visitor whose own has broken down.
export function spareCar(safari: Safari): CarState | null {
  const { x, z } = self(safari)
  let best: CarState | null = null
  let near = Infinity
  for (const one of safari.cars) {
    const d = Math.hypot(one.x - x, one.z - z)
    if (d < near && !brokenDown(one)) { near = d; best = one }
  }
  return best
}
export function stepIn(safari: Safari, into = nearCar(safari)): boolean {
  const { visitor, drive } = safari
  if (visitor.inAir || visitor.car || !into) return false
  visitor.car = into
  into.speed = 0
  drive.auto = true
  drive.idle = 9
  drive.goal = false
  return true
}
export function stepOut(safari: Safari): boolean {
  const { visitor } = safari
  const from = visitor.car
  if (!from) return false
  visitor.car = null
  from.speed = 0
  visitor.x = from.x
  visitor.z = from.z
  for (const side of [1.9, -1.9]) {
    const x = from.x + Math.cos(from.yaw) * side
    const z = from.z - Math.sin(from.yaw) * side
    if (!onSafari(x, z) || (x < safariGateX && groundY(x, z) < -1.8)) continue
    visitor.x = x
    visitor.z = z
    break
  }
  visitor.y = groundY(visitor.x, visitor.z)
  visitor.yaw = from.yaw
  return true
}

// --- another car on the way ---
// Asked about from afar, as a car drives past in a moment, and once each time one comes by.
// Only when it is worth it: the other one can take a good deal more than what is left of theirs.
const worthIt = 2
const canTake = (one: CarState) => carRules(one.id).armour - one.scars
const offerReach = 22
const offerEnds = 30
const askAgain = 55
const offerSeconds = 9
const pullUp = 4
const swapSeconds = 8

// Runs a few times a second. Keeps `offer` up to date and finishes a swap.
export function stepOffer(safari: Safari) {
  const { visitor, drive, hushed } = safari
  const from = visitor.car
  if (!from || from.x > safariGateX || drive.home || (quickRun(safari) && !safari.swapTo)) {
    safari.offer = safari.swapTo = null
    return
  }
  const away = (one: CarState) => Math.hypot(one.x - from.x, one.z - from.z)
  for (const one of hushed) if (one !== from && away(one) > askAgain) hushed.delete(one)
  const { swapTo } = safari
  if (swapTo) {
    const late = safari.time - safari.offeredAt > swapSeconds
    if (away(swapTo) < pullUp || (away(swapTo) < offerEnds && late)) changeCar(safari, swapTo)
    // Steering away, or something in between, leaves them in the car they have.
    else if (!drive.goal) {
      if (away(swapTo) < pullUp * 2.2 && drive.idle > 0) changeCar(safari, swapTo)
      else safari.swapTo = null
    }
    return
  }
  const { offer } = safari
  if (offer && safari.cars.includes(offer) && offer !== from && away(offer) < offerEnds && safari.time - safari.offeredAt < offerSeconds) return
  if (offer) hushed.add(offer)
  safari.offer = null
  let near = offerReach
  for (const one of safari.cars) {
    if (one === from || brokenDown(one) || hushed.has(one) || canTake(one) - canTake(from) < worthIt || away(one) >= near) continue
    near = away(one)
    safari.offer = one
    safari.offeredAt = safari.time
  }
}
export function answerOffer(safari: Safari, yes: boolean) {
  const { offer, drive } = safari
  if (!offer) return
  safari.hushed.add(offer)
  safari.offer = null
  if (!yes) return
  safari.swapTo = offer
  safari.offeredAt = safari.time
  // Nobody new comes after them on the way there.
  safari.truce = Math.max(safari.truce, swapSeconds)
  // As after a tap on the ground: the car pulls up there by itself.
  Object.assign(drive, { goal: true, goalX: offer.x, goalZ: offer.z, idle: 9, way: [], near: 1.6 })
}

/** Drives to a place picked on the map, round whatever is in the way, and stops there: `near` metres from it. */
export function driveTo(safari: Safari, x: number, z: number, near = 1.6) {
  const { visitor, drive } = safari
  if (!visitor.car) return
  const way = driveRoute(visitor.car, { x, z })
  Object.assign(drive, { goal: true, goalX: x, goalZ: z, idle: 9, way: way.length ? way : [{ x, z }], at: 0, near, best: Infinity, held: 0, back: 0, tries: 0, there: false })
}
function changeCar(safari: Safari, into: CarState) {
  const { visitor, drive } = safari
  const from = visitor.car!
  const { auto } = safari.drive
  safari.swapTo = null
  // Neither of the two is asked about again until they have driven off.
  safari.hushed.add(from).add(into)
  from.speed = from.spin = 0
  visitor.car = null
  stepIn(safari, into)
  drive.auto = auto
  Object.assign(visitor, { x: into.x, y: into.y, z: into.z, yaw: into.yaw })
  // A real way out: the predators stay and sniff at the car left behind, and the new one gets a head start.
  safari.truce = pacing.fresh
  safari.showIn = pacing.show
  for (const a of safari.animals) {
    if (a.mode !== 'hunt') continue
    const d = Math.hypot(a.x - from.x, a.z - from.z) || 1
    Object.assign(a, { mode: 'idle', move: 0, timer: 8, cool: pacing.fresh, goalX: from.x + (a.x - from.x) / d * 2.8, goalZ: from.z + (a.z - from.z) / d * 2.8 })
  }
  for (let i = 0; i < 6; i++) safari.puff('dust', into.x, into.y + 0.4, into.z, Math.cos(i) * 2, 1.4, Math.sin(i) * 2, 0.26, 0.8)
  safari.sound('boing')
}

// At the gate after a lap the car goes on over the bridge by itself, unless it is steered
// or stopped on the way.
export function headHome({ drive }: Safari, home: boolean) {
  if (home && !drive.home) Object.assign(drive, { auto: true, goal: false })
  drive.home = home
}

// The trip is over: out of whatever car it was, and every parked car back at its hut.
export function endTrip(safari: Safari) {
  stepOut(safari)
  giveRide(safari, 'foot')
  safari.offer = safari.swapTo = null
  safari.drive.home = false
  safari.hushed.clear()
  safariLand().huts.forEach((hut, i) => Object.assign(safari.cars[i], car('parked', hut.car.x, hut.car.z, hut.yaw)))
}

export function throwFood(safari: Safari, fish: boolean): boolean {
  const { bag, visitor } = safari
  const id = fish ? 'fish' : 'fruit'
  const morsel = safari.food.find(({ on }) => !on)
  if (!bag[id] || !morsel) return false
  bag[id]--
  const { x, z, yaw } = self(safari)
  const angle = visitor.car ? yaw + Math.PI / 2 : yaw
  Object.assign(morsel, { on: true, down: false, fish, x, y: groundY(x, z) + 1.4, z, vx: Math.sin(angle) * 8, vy: 5, vz: Math.cos(angle) * 8, left: 3, life: 22 })
  return true
}

export function setDecoy(safari: Safari): boolean {
  const { bag, visitor } = safari
  const decoy = safari.decoys.find(({ on }) => !on)
  if (!bag.zebra || !decoy) return false
  bag.zebra--
  const { x, z, yaw } = self(safari)
  const angle = visitor.car ? yaw + Math.PI / 2 : yaw
  Object.assign(decoy, { on: true, x: x + Math.sin(angle) * 3, z: z + Math.cos(angle) * 3, yaw: angle, life: 16, hit: 0 })
  safari.sound('inflate')
  return true
}

export function honk(safari: Safari): boolean {
  if (!safari.visitor.car) {
    if (!safari.bag.air) return false
    safari.bag.air--
  }
  safari.sound('horn')
  const { x, z } = self(safari)
  scare(safari, x, z, 24, 4, 7, 0.6, 0)
  return true
}

/** The animal nearest to a blow that gets `far`, as `swat` measures it; `clear` says whether it gets to it. */
export function nearestTo(safari: Safari, x: number, z: number, far: number, clear?: (at: { x: number; z: number }) => boolean): { x: number; z: number } | null {
  let best: { x: number; z: number } | null = null, least = Infinity
  for (const one of safari.animals) {
    const d = Math.hypot(one.x - x, one.z - z)
    if (one.mode === 'ride' || one.jump > 0.3 || d >= least || d >= far + one.kind.size * 0.5 || clear && !clear(one)) continue
    least = d
    best = one
  }
  return best && { x: best.x, z: best.z }
}

/** A blow of the racket or the beam: whoever it reaches starts, hops and makes off for a moment. Nobody is hurt. */
export function swat(safari: Safari, x: number, z: number, yaw: number, far: number, wide = 0): number {
  let hit = 0
  for (const one of safari.animals) {
    if (one.mode === 'ride' || one.jump > 0.3 || !struck(x, z, yaw, far + one.kind.size * 0.5, wide, one.x, one.z)) continue
    hit++
    Object.assign(one, { move: 0, mode: 'flee', timer: 2.4, jump: 0.6, puff: 0.5 })
    if (one.kind.fierce) one.cool = 7
    burst(safari, 'spark', 8, one.x, one.y + 1.2, one.z, 2.5, 2.5, 0.1, 0.6)
  }
  return hit
}

// Harmless and silly: fur on end, a hop, and off they go.
export function shock(safari: Safari): boolean {
  const { car: on } = safari.visitor
  if (!on || !carRules(on.id).shock || on.shockIn > 0) return false
  on.shockIn = 7
  safari.sound('shock')
  for (let i = 0; i < 40; i++) {
    const a = i / 40 * 2 * Math.PI
    safari.puff('shock', on.x + Math.sin(a) * 1.6, on.y + 1 + chance(safari), on.z + Math.cos(a) * 1.6, Math.sin(a) * 11, 1 + chance(safari) * 2, Math.cos(a) * 11, 0.13, 0.6)
  }
  scare(safari, on.x, on.z, 12, 5, 14, 1, 2.2)
  return true
}

export function petTarget(safari: Safari): Animal | null {
  const { car: inside, x, z } = safari.visitor
  if (inside) return null
  let best: Animal | null = null
  let near = 3.4
  for (const animal of safari.animals) {
    if (animal.kind.fierce || animal.mode === 'ride') continue
    const d = Math.hypot(animal.x - x, animal.z - z) - animal.kind.size * 0.6
    if (d < near) { near = d; best = animal }
  }
  return best
}
export function pet(safari: Safari): boolean {
  const animal = petTarget(safari)
  if (!animal) return false
  animal.jump = 0.5
  animal.tame = 20
  animal.mode = 'idle'
  animal.timer = 3
  safari.visitor.yaw = Math.atan2(animal.x - safari.visitor.x, animal.z - safari.visitor.z)
  for (let i = 0; i < 5; i++) safari.puff('heart', animal.x + (chance(safari) - 0.5) * 0.8, animal.y + 1.6 + chance(safari) * 0.4, animal.z + (chance(safari) - 0.5) * 0.8, 0, 1.1, 0, 0.2, 1.2)
  safari.sound('love')
  return true
}
