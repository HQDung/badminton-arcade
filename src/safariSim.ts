// The safari as a set of numbers: every animal, car, thrown fruit and blow-up
// zebra. `stepSafari` (safariSim.hot.ts) moves it all on by one frame; this file
// sets it up and carries out what the visitor asks for. No DOM or Babylon.
import {
  animalIds, animalKinds, cars, emptyBag, type AnimalId, type AnimalKind, type Bag, type CarId, type RideId,
} from './safariKinds'
import { groundY, habitatAt, habitats, nearestRoad, onSafari, safariLand, safariMiddleZ, safariGateX } from './safariLand'
import { canStand, chance, scare, stepSafari } from './safariSim.hot'

export type AnimalMode = 'idle' | 'flee' | 'hunt' | 'food' | 'play' | 'ride'
export type Animal = {
  id: AnimalId; kind: AnimalKind; index: number
  x: number; y: number; z: number; yaw: number
  homeX: number; homeZ: number; goalX: number; goalZ: number
  mode: AnimalMode
  timer: number; cool: number; tame: number
  // For the drawing: step, stride, hop, rearing up, fur on end.
  phase: number; stride: number; jump: number; rear: number; puff: number
  claw: number; bite: number; spray: number; lift: number; race: number
  host: CarState | null; seat: number; place: number
}
export type CarState = {
  id: CarId | 'parked'
  x: number; y: number; z: number; yaw: number; pitch: number
  speed: number; scars: number; shake: number; pushX: number; pushZ: number; riders: number; shockIn: number; cough: number
}
export type Morsel = { on: boolean; down: boolean; fish: boolean; x: number; y: number; z: number; vx: number; vy: number; vz: number; left: number; life: number }
export type Decoy = { on: boolean; x: number; z: number; yaw: number; life: number; hit: number }
export type SafariSound = 'growl' | 'snap' | 'scratch' | 'bump' | 'bonk' | 'toss' | 'horn' | 'shock' | 'inflate' | 'love' | 'mend' | 'monkey' | 'spray' | 'cough'
export type PuffLook = 'dust' | 'snow' | 'spark' | 'water' | 'heart' | 'smoke' | 'steam' | 'mist' | 'shock'
export type Safari = {
  animals: Animal[]
  cars: CarState[]
  own: CarState | null
  food: Morsel[]
  decoys: Decoy[]
  bag: Bag
  // The person. Their steps are taken by the lobby; being tossed or driven by the safari.
  visitor: { x: number; y: number; z: number; yaw: number; car: CarState | null; inAir: boolean; rise: number; fallX: number; fallZ: number; spin: number; hunted: boolean }
  // Where they last walked, for the penguins behind them.
  trail: { x: Float32Array; z: Float32Array; head: number; count: number }
  line: Animal[]
  drive: { steer: number; gas: number; auto: boolean; idle: number; goal: boolean; goalX: number; goalZ: number }
  time: number
  seed: number
  // How far from the visitor animals think and are drawn.
  sound: (name: SafariSound) => void
  puff: (look: PuffLook, x: number, y: number, z: number, vx: number, vy: number, vz: number, size: number, life: number) => void
}
export { stepSafari }

const nothing = () => {}
const car = (id: CarState['id'], x: number, z: number, yaw: number): CarState =>
  ({ id, x, y: groundY(x, z), z, yaw, pitch: 0, speed: 0, scars: 0, shake: 0, pushX: 0, pushZ: 0, riders: 0, shockIn: 0, cough: 0 })
// How worn a car is: 0 as new, 1 and more limping and smoking.
export const wear = ({ id, scars }: CarState) => scars / carRules(id).armour
export const carRules = (id: CarState['id']) => cars[id === 'parked' ? 'jeep' : id]

export function makeSafari(seed = 11): Safari {
  const safari: Safari = {
    animals: [], cars: safariLand().huts.map((hut) => car('parked', hut.car.x, hut.car.z, hut.yaw)), own: null,
    food: Array.from({ length: 12 }, () => ({ on: false, down: false, fish: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, left: 0, life: 0 })),
    decoys: Array.from({ length: 3 }, () => ({ on: false, x: 0, z: 0, yaw: 0, life: 0, hit: 0 })),
    bag: emptyBag(),
    visitor: { x: 0, y: 0, z: 0, yaw: 0, car: null, inAir: false, rise: 0, fallX: 0, fallZ: 0, spin: 0, hunted: false },
    trail: { x: new Float32Array(180), z: new Float32Array(180), head: 0, count: 0 }, line: [],
    drive: { steer: 0, gas: 0, auto: true, idle: 9, goal: false, goalX: 0, goalZ: 0 },
    time: 0, seed, sound: nothing, puff: nothing,
  }
  const { road } = safariLand()
  for (const id of animalIds) {
    const kind = animalKinds[id]
    const home = habitats.find((habitat) => habitat.id === kind.home)!
    for (let index = 0; index < kind.count; index++) {
      let x = home.x
      let z = home.z
      for (let tries = 0; tries < 200; tries++) {
        const angle = chance(safari) * 2 * Math.PI
        const far = Math.sqrt(chance(safari)) * (tries < 60 ? 61 : 101)
        x = home.x + Math.cos(angle) * far
        z = home.z + Math.sin(angle) * far
        const bend = road[nearestRoad(x, z)]
        if (habitatAt(x, z) === kind.home && canStand(kind, x, z) && Math.hypot(bend.x - x, bend.z - z) > (kind.fierce ? 9 : 5)) break
      }
      safari.animals.push({
        id, kind, index, x, y: groundY(x, z), z, yaw: chance(safari) * 6.3, homeX: x, homeZ: z, goalX: x, goalZ: z,
        mode: 'idle', timer: chance(safari) * 5, cool: 0, tame: 0, phase: chance(safari) * 6, stride: 0, jump: 0, rear: 0, puff: 0,
        claw: 0, bite: 0, spray: 0, lift: 0, race: 0, host: null, seat: 0, place: -1,
      })
    }
  }
  return safari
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
  if (ride === 'foot') return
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
