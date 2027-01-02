// One frame of the safari: what every animal has in mind, where the cars roll and
// what lies about. Nothing here allocates (docs/HOT-PATH.md).
//
// Nobody is ever hurt. A predator that catches a walker tosses them in the air; at
// a car it scratches the paint. A car sends the gentle ones flying the same way.
import { cars, footPace, meetReach, pacing } from './safariKinds'
import { creekY, groundY, nearestRoad, safariGateX, safariLand, safariLanding, safariLava, safariMiddleZ, safariSwamp, stepOnLand, surfaceAt } from './safariLand'
import { surfaces } from './safariSurface'
import { bendTrunk, dropWeight, trunkTip } from './safariSpray.hot'
import { aim, caught, crash, seated, strike, usual, wearOut } from './safariAttack.hot'
import { burst, canStand, chance, turnTo, waterY } from './safariTools.hot'
import type { Animal, CarState, Safari } from './safariSim'

export { canStand, chance, waterY }

const thinks = 95
// How fast the visitor goes on foot: longer strides on the island, a run when something
// is after them, and in running shoes much faster, from the ticket desk on. 0: as in the city.
export function onFoot(safari: Safari, x: number): number {
  const shod = safari.worn && safari.shoes
  if (x > safariGateX) return shod && x < safariLanding.x1 ? footPace.shoes : 0
  return safari.visitor.hunted ? (shod ? footPace.shoesRun : footPace.run) : shod ? footPace.shoes : footPace.walk
}


// Off the roof of a car, to its side: the monkeys hop, a big cat goes flying.
function letGo(safari: Safari, a: Animal, host: CarState) {
  host.riders--
  a.host = null
  a.x += Math.cos(host.yaw) * 2.4
  a.z -= Math.sin(host.yaw) * 2.4
  a.mode = 'flee'
  a.timer = 2
  a.jump = 0.6
  if (!a.kind.fierce) return
  a.inAir = true
  a.rise = 4
  a.fallX = Math.cos(host.yaw) * 4
  a.fallZ = -Math.sin(host.yaw) * 4
  a.rear = 0
  safari.sound('toss')
}

export function scare(safari: Safari, x: number, z: number, reach: number, fierceFor: number, calm: number, hop: number, puff: number) {
  const { animals } = safari
  for (let i = 0; i < animals.length; i++) {
    const a = animals[i]
    if (Math.hypot(a.x - x, a.z - z) > reach) continue
    if (a.mode === 'ride') {
      // A tiger lets go of the roof; the monkeys do not mind.
      if (a.kind.fierce) {
        letGo(safari, a, a.host!)
        a.timer = fierceFor
        a.cool = calm
        a.puff = puff
      }
      continue
    }
    a.move = 0
    a.mode = 'flee'
    a.timer = a.kind.fierce ? fierceFor : 2.4
    if (a.kind.fierce) a.cool = calm
    a.jump = hop
    a.puff = puff
  }
}

// A quick run, picked on the map or by a tap on the ground, is on: no animal hunts, boards,
// sprays, performs or asks anything of the visitor until it is over.
export const quickRun = (safari: Safari): boolean => safari.run || (safari.visitor.car !== null && safari.drive.goal)

// Whether the predator has had its fun, for real or for show.
const fed = (safari: Safari): boolean => safari.toll >= (safari.mock ? pacing.bites : pacing.enough)

// At the side of a car: claw the paint, or bump it.
function attackCar(safari: Safari, a: Animal, car: CarState, dx: number, dz: number, d: number, dt: number) {
  a.yaw = turnTo(a.yaw, Math.atan2(dx, dz), dt * 7)
  a.rear = 0.55 + 0.35 * Math.sin(safari.time * 15)
  // For show it keeps up with the car, which does not slow down for it.
  if (safari.mock) {
    const x = a.x + Math.sin(car.yaw) * car.speed * dt
    const z = a.z + Math.cos(car.yaw) * car.speed * dt
    if (canStand(a.kind, x, z)) {
      a.x = x
      a.z = z
    }
  }
  if (a.kind.rams && car.id === 'buggy') {
    a.rear = 1
    a.jump = 0.8
    a.mode = 'flee'
    a.timer = 3
    a.cool = 12
    safari.sound('bonk')
    burst(safari, 'spark', 8, a.x + dx / d, a.y + 1.8, a.z + dz / d, 3, 3, 0.14, 0.9)
  } else if (a.kind.rams) {
    car.pushX = dx / d * 9
    car.pushZ = dz / d * 9
    a.mode = 'idle'
    a.timer = 1
    a.cool = 7
    safari.sound('bump')
    burst(safari, 'dust', 12, a.x, a.y + 0.6, a.z, 5, 4, 0.25, 0.9)
  } else {
    a.claw += dt
    if (a.claw < 0.55) return
    a.claw = 0
    wearOut(car, 1)
    safari.sound('scratch')
    burst(safari, 'spark', 4, (a.x + car.x) / 2, a.y + 1.1, (a.z + car.z) / 2, 4, 3, 0.08, 0.5)
  }
}

// Up goes the trunk; once it points at the visitor it blows, in gushes, so that the
// water comes down on them. A scratched car is washed clean by it.
const lifting = 0.7
const blowing = 1.9
function blow(safari: Safari, a: Animal, car: CarState | null, dx: number, dz: number, d: number, dt: number) {
  const aim = Math.atan2(dx, dz)
  a.yaw = turnTo(a.yaw, aim, dt * 3)
  const off = Math.abs(Math.atan2(Math.sin(aim - a.yaw), Math.cos(aim - a.yaw)))
  const before = a.spray
  if (before < lifting || off < 0.3) a.spray += dt
  if (a.spray < lifting || off >= 0.3) return
  if (before < lifting) safari.sound('spray')
  bendTrunk(a.x, a.y, a.z, a.yaw, a.kind.size, a.lift, 0)
  const x = trunkTip[0]
  const y = trunkTip[1]
  const z = trunkTip[2]
  const range = Math.max(1.6, d - Math.hypot(x - a.x, z - a.z))
  const flight = 0.4 + range * 0.045
  const drops = Math.floor(dt * 130 + chance(safari))
  const goal = groundY(a.x + dx, a.z + dz) + (car ? 1.7 : 1.2)
  const gush = 1 + 0.07 * Math.sin(a.spray * 17)
  const ahead = range / flight * gush
  const up = (goal - y) / flight + dropWeight * flight / 2
  for (let i = 0; i < drops; i++) {
    const late = chance(safari) * dt
    const vx = dx / d * ahead + (chance(safari) - 0.5) * 1.1
    const vy = up + (chance(safari) - 0.5) * 1.1
    const vz = dz / d * ahead + (chance(safari) - 0.5) * 1.1
    safari.puff('water', x + vx * late, y + vy * late, z + vz * late, vx, vy, vz, 0.05 + chance(safari) * 0.07, flight * (0.96 + chance(safari) * 0.1))
  }
  if (chance(safari) < dt * 9) safari.puff('mist', x + dx / d * 0.4, y, z + dz / d * 0.4, dx / d * ahead * 0.6, up * 0.5, dz / d * ahead * 0.6, 0.25, 0.7)
  if (car && car.scars > 0 && a.spray > lifting + flight) {
    // Hot metal hisses.
    if (car.scars >= cars[car.id === 'parked' ? 'jeep' : car.id].armour * 0.5 && chance(safari) < dt * 14) {
      safari.puff('steam', car.x + Math.sin(car.yaw) * 1.4, car.y + 1.5, car.z + Math.cos(car.yaw) * 1.4, 0, 1.8, 0, 0.45, 1.6)
    }
    car.scars = Math.max(0, car.scars - dt * cars[car.id === 'parked' ? 'jeep' : car.id].armour * 1.85)
    if (!car.scars) safari.sound('mend')
  }
  if (a.spray > lifting + blowing) {
    a.spray = 0
    a.cool = 18
  }
}

// Under the bonnet: steam that thickens from half worn on, then dark smoke with a
// bigger cloud and a few sparks now and then. The car itself never shakes.
function fume(safari: Safari, car: CarState, dt: number) {
  const share = car.scars / cars[car.id === 'parked' ? 'jeep' : car.id].armour
  if (share < 0.5) return
  const x = car.x + Math.sin(car.yaw) * 1.55
  const y = car.y + 1.35
  const z = car.z + Math.cos(car.yaw) * 1.55
  const vx = Math.sin(car.yaw) * car.speed * 0.5
  const vz = Math.cos(car.yaw) * car.speed * 0.5
  if (share < 1) {
    if (chance(safari) < dt * (4 + (share - 0.5) * 22)) safari.puff('steam', x, y, z, vx + chance(safari) - 0.5, 1.5, vz + chance(safari) - 0.5, 0.28, 1.5)
    return
  }
  if (chance(safari) < dt * Math.min(26, 8 + share * 9)) {
    safari.puff('smoke', x + (chance(safari) - 0.5) * 0.7, y, z + (chance(safari) - 0.5) * 0.7, vx + chance(safari) - 0.5, 1.9 + chance(safari) * 0.7, vz + chance(safari) - 0.5, 0.42, 2.3 + chance(safari) * 0.7)
  }
  car.cough -= dt
  if (car.cough > 0) return
  car.cough = 1.6 + chance(safari) * 1.6
  if (car === safari.visitor.car) safari.sound('cough')
  for (let i = 0; i < 5; i++) safari.puff('smoke', x, y, z, vx + (chance(safari) - 0.5) * 3, 2.4 + chance(safari), vz + (chance(safari) - 0.5) * 3, 0.5, 1.8)
  burst(safari, 'spark', 4, x, y, z, 3, 3, 0.07, 0.5)
}

function toss(safari: Safari, a: Animal, dx: number, dz: number, d: number) {
  const { visitor } = safari
  visitor.inAir = true
  visitor.rise = 7.5
  visitor.fallX = dx / d * 5
  visitor.fallZ = dz / d * 5
  // One toss, and the others let it be too.
  safari.toll = pacing.enough
  a.mode = 'idle'
  a.timer = 3
  a.cool = 10
  a.jump = 1
  safari.sound('toss')
  burst(safari, 'dust', 16, visitor.x, visitor.y + 0.5, visitor.z, 6, 4, 0.3, 1)
}

// A moving car sends a gentle animal in its way up and off to the side.
function knock(safari: Safari, a: Animal, car: CarState, calm: boolean) {
  const { kind } = a
  if (kind.fierce || Math.abs(car.speed) < 2 || safari.time - a.hitAt < 2.5) return
  const sin = Math.sin(car.yaw)
  const cos = Math.cos(car.yaw)
  const dx = a.x - car.x
  const dz = a.z - car.z
  const ahead = dx * sin + dz * cos
  const side = dx * cos - dz * sin
  const reach = kind.size * 0.5
  if (Math.abs(ahead) > 1.9 + reach || Math.abs(side) > 0.95 + reach) return
  const on = Math.sign(car.speed) * (3 + Math.abs(car.speed) * 0.4)
  const off = side < 0 ? -4 : 4
  a.inAir = true
  a.hitAt = safari.time
  a.rise = 7.5
  a.fallX = sin * on + cos * off
  a.fallZ = cos * on - sin * off
  a.act = a.over = a.tuck = a.rear = a.up = a.spray = a.jump = a.pushX = a.pushZ = 0
  // A run that is on is not slowed by whoever is in the way.
  if (!calm) car.speed *= 0.8
  safari.sound('toss')
  burst(safari, 'dust', 16, a.x, a.y + 0.5, a.z, 6, 4, 0.3, 1)
}
// Head over heels, down on its feet again, and off.
function fly(safari: Safari, a: Animal, dt: number) {
  a.rise -= 15 * dt
  a.y += a.rise * dt
  a.over += dt * 12.5
  a.lift *= Math.exp(-5 * dt)
  const x = a.x + a.fallX * dt
  const z = a.z + a.fallZ * dt
  if (canStand(a.kind, x, z)) {
    a.x = x
    a.z = z
  } else {
    a.fallX *= -0.5
    a.fallZ *= -0.5
  }
  const floor = standing(a)
  if (a.y > floor || a.rise > 0) return
  a.y = floor
  a.inAir = false
  a.over = 0
  a.mode = 'flee'
  a.timer = 2.4
  a.jump = 0.35
  burst(safari, 'dust', 8, a.x, a.y + 0.2, a.z, 4, 2, 0.25, 0.8)
}
function standing(a: Animal): number {
  const ground = groundY(a.x, a.z)
  return a.kind.swims ? Math.max(ground, waterY(a.x, a.z) - (a.id === 'honghac' ? 0.6 : 0.5)) : ground
}

// Every so often, in every habitat, one gentle animal comes over by itself: to a walker,
// or to the side of the road ahead of a car.
function callOver(safari: Safari, dt: number) {
  const { visitor, animals } = safari
  safari.callIn -= dt
  if (safari.callIn > 0) return
  safari.callIn = 1.5
  if (visitor.x > safariGateX - 12 || visitor.inAir) return
  const { car } = visitor
  const driven = car !== null && Math.abs(car.speed) > 3
  let best = -1
  let near = 36
  for (let i = 0; i < animals.length; i++) {
    const a = animals[i]
    if (a.mode === 'visit') return
    if (a.kind.fierce || a.kind.run < 1 || a.mode !== 'idle' || a.inAir || a.act > 0 || a.tame > 0 || a.place >= 0) continue
    const dx = a.x - visitor.x
    const dz = a.z - visitor.z
    const d = Math.hypot(dx, dz)
    if (d < 6 || d >= near || (driven && dx * Math.sin(car.yaw) + dz * Math.cos(car.yaw) < 12)) continue
    near = d
    best = i
  }
  if (best < 0) return
  animals[best].mode = 'visit'
  animals[best].timer = 11
  safari.callIn = 9 + chance(safari) * 6
}
// On its way over. Returns false once it is there, and then does what its kind does.
const meeting = { x: 0, z: 0 }
function visit(safari: Safari, a: Animal, car: CarState | null, dx: number, dz: number, d: number): boolean {
  const speed = car ? Math.abs(car.speed) : 0
  const room = (car ? 3.6 : 2) + a.kind.size * 0.5
  if (car && speed > 3) {
    // Beside the road, where the car will be when it gets there.
    const sin = Math.sin(car.yaw)
    const cos = Math.cos(car.yaw)
    const side = -dx * cos + dz * sin < 0 ? -1 : 1
    meeting.x = car.x + sin * speed + cos * side * (room + 0.8)
    meeting.z = car.z + cos * speed - sin * side * (room + 0.8)
  } else {
    meeting.x = a.x + dx / d * (d - room)
    meeting.z = a.z + dz / d * (d - room)
  }
  if (d > room + (speed > 3 ? 4 : 0.7)) {
    if (a.timer < 0 || d > 48) a.mode = 'idle'
    return a.timer >= 0 && d <= 48
  }
  a.mode = 'idle'
  a.timer = 5
  a.goalX = a.x
  a.goalZ = a.z
  a.tame = 7
  // One with a gift has to find the next first.
  if (a.kind.trick !== 'gift') a.wait = 0
  a.jump = 0.6
  burst(safari, 'heart', 4, a.x, a.y + 1.7, a.z, 0.4, 1.1, 0.2, 1.2)
  safari.sound('love')
  return false
}

// Each kind's own trick, done for a visitor who is near. Returns false when it is
// over or broken off; `trickPace` is how fast it walks towards its goal meanwhile.
let trickPace = 0
function perform(safari: Safari, a: Animal, car: CarState | null, dx: number, dz: number, d: number, dt: number): boolean {
  const { visitor } = safari
  const { kind } = a
  const trick = kind.trick
  // Penguins hop for a car, and fall in behind whoever walks.
  if (kind.follows && !car) {
    a.act = 0
    return false
  }
  // A car that drives by sees it from the road, further off.
  const passing = car !== null && Math.abs(car.speed) > 5
  const far = passing ? 20 : Math.max(10, kind.shy + 6)
  const trusting = a.tame > 0 || (kind.curious === true && visitor.calm > 1.5)
  trickPace = 0
  if (a.act <= 0) {
    if (a.wait > 0 || d > far || visitor.inAir || (kind.fierce && a.tame <= 0) || (kind.curious && !trusting && !passing)) return false
  }
  if ((!trusting && kind.shy > 0 && d < (passing ? kind.shy * 0.7 : kind.shy)) || d > far + 8 || (passing && trick === 'box')) {
    a.act = 0
    a.wait = 3
    return false
  }
  const before = a.act
  a.act += dt
  const t = a.act
  let long = 2.4
  a.goalX = a.x
  a.goalZ = a.z
  if (trick !== 'dance' && trick !== 'fan') a.yaw = turnTo(a.yaw, Math.atan2(dx, dz), dt * 4)
  if (passing && (trick === 'greet' || trick === 'gift')) {
    // No catching up with it, so it waves from where it stands.
    long = 2.4
    a.rear = 0.5 * Math.abs(Math.sin(t * 4))
    a.up = Math.abs(Math.sin(t * 8)) * 0.35
    if (before < 0.4 && t >= 0.4) {
      burst(safari, 'heart', 5, a.x, a.y + 1.7, a.z, 0.4, 1.1, 0.2, 1.2)
      safari.sound('love')
    }
  } else if (trick === 'greet' || trick === 'box' || trick === 'gift') {
    long = 9
    const stop = (car ? 3.4 : 1.7) + kind.size * 0.4
    if (d > stop) {
      a.goalX = a.x + dx
      a.goalZ = a.z + dz
      trickPace = trick === 'box' ? 4.4 : Math.max(kind.walk * 1.5, 1.6)
    } else {
      if (trick === 'box' && !car) toss(safari, a, dx, dz, d)
      else if (trick === 'gift' && safari.bag.fruit < 10) safari.bag.fruit++
      if (trick === 'box') safari.sound('boing')
      else {
        burst(safari, 'heart', 5, a.x, a.y + 1.7, a.z, 0.4, 1.1, 0.2, 1.2)
        safari.sound('love')
      }
      a.jump = 0.6
      a.act = long
    }
  } else if (trick === 'splash') {
    a.rear = 0.35 * Math.sin(Math.min(1, t / 0.8) * Math.PI)
    if (before < 0.5 && t >= 0.5) {
      const y = Math.max(a.y, waterY(a.x, a.z)) + 0.6
      for (let i = 0; i < 60; i++) {
        const angle = chance(safari) * 6.3
        const out = 1 + chance(safari) * 3
        safari.puff('water', a.x + Math.sin(a.yaw) * 1.4, y, a.z + Math.cos(a.yaw) * 1.4, Math.cos(angle) * out + dx / d * 2, 4 + chance(safari) * 4, Math.sin(angle) * out + dz / d * 2, 0.06 + chance(safari) * 0.08, 1.8)
      }
      safari.sound('splash')
    }
  } else if (trick === 'dance') {
    // The whole flock keeps the same time.
    long = 5
    a.yaw = turnTo(a.yaw, Math.floor(safari.time * 1.6) * 1.57, dt * 9)
    a.up = Math.abs(Math.sin(safari.time * 5)) * 0.25
  } else if (trick === 'sniff' || trick === 'dig') {
    a.rear = -0.22
    if (chance(safari) < dt * 12) safari.puff('dust', a.x + Math.sin(a.yaw), a.y + 0.2, a.z + Math.cos(a.yaw), (chance(safari) - 0.5) * 2, 1.6, (chance(safari) - 0.5) * 2, 0.16, 0.6)
  } else if (trick === 'roll') {
    // Belly up for a friend who brought fish; the panda goes all the way round.
    long = kind.fierce ? 4 : 1.8
    a.over = kind.fierce ? Math.PI * Math.min(1, t * 2, (long - t) * 2) + Math.sin(t * 9) * 0.12 : Math.min(1, t / 1.5) * 2 * Math.PI
    if (kind.fierce && chance(safari) < dt * 2) burst(safari, 'heart', 1, a.x, a.y + 1.5, a.z, 0.4, 1.1, 0.2, 1.2)
  } else if (trick === 'leap') {
    long = 0.9 + a.index % 3 * 0.35
    const k = Math.max(0, t - a.index % 3 * 0.35) / 0.9
    a.up = Math.sin(Math.min(1, k) * Math.PI) * 1.3
  } else if (trick === 'stand' || trick === 'clap') {
    long = 3
    a.rear = 0.95 * Math.min(1, t * 3, (long - t) * 3)
    if (trick === 'clap') a.up = Math.abs(Math.sin(t * 7)) * 0.3
  } else if (trick === 'snow' || trick === 'spit') {
    long = 1.4
    a.rear = 0.3 * Math.sin(Math.min(1, t / 0.7) * Math.PI)
    if (before < 0.6 && t >= 0.6) {
      const flight = 0.35 + d * 0.05
      for (let i = 0; i < 16; i++) {
        safari.puff(trick === 'snow' ? 'snow' : 'water', a.x + dx / d * 1.4, a.y + 1.6, a.z + dz / d * 1.4, dx / d * (d - 1.4) / flight + chance(safari) - 0.5, 1.6 + chance(safari), dz / d * (d - 1.4) / flight + chance(safari) - 0.5, trick === 'snow' ? 0.22 : 0.09, flight + 0.3)
      }
      safari.sound('splash')
    }
  } else if (trick === 'curl') {
    // Tucked into a ball, it can be kicked along like one.
    long = 7
    a.tuck = Math.min(1, t * 4, (long - t) * 3)
    if (a.tuck > 0.8 && d < (car ? 2.4 : 1.3)) {
      a.pushX = -dx / d * 7
      a.pushZ = -dz / d * 7
      safari.sound('boing')
    }
  } else if (trick === 'hide') {
    long = 5
    a.tuck = Math.min(1, t * 3, (long - t) * 1.5)
  } else if (trick === 'fan') {
    long = 6
    a.yaw = Math.atan2(dx, dz) + Math.sin(t * 1.4) * 0.5
    if (chance(safari) < dt * 5) safari.puff('spark', a.x + (chance(safari) - 0.5) * 2, a.y + 1.4 + chance(safari), a.z + (chance(safari) - 0.5) * 2, 0, 1.5, 0, 0.08, 0.5)
  }
  if (a.act < long) return true
  a.act = 0
  a.wait = (trick === 'gift' && !passing ? 60 : 9) + chance(safari) * 9
  a.mode = 'idle'
  a.timer = 1 + chance(safari) * 2
  a.goalX = a.x
  a.goalZ = a.z
  return false
}

// Rolls on after a kick, over the ground and off trees and slopes.
function tumble(a: Animal, dt: number) {
  const x = a.x + a.pushX * dt
  const z = a.z + a.pushZ * dt
  if (canStand(a.kind, x, z)) {
    a.x = x
    a.z = z
  } else {
    a.pushX *= -0.6
    a.pushZ *= -0.6
  }
  const speed = Math.hypot(a.pushX, a.pushZ)
  a.yaw = Math.atan2(a.pushX, a.pushZ)
  a.over -= speed * dt / 0.45
  const ease = Math.exp(-0.9 * dt)
  a.pushX *= ease
  a.pushZ *= ease
  if (speed < 0.5) a.pushX = a.pushZ = 0
}

function think(safari: Safari, a: Animal, dt: number) {
  const { visitor, food, decoys, trail } = safari
  const { kind } = a
  const car = visitor.car
  const mx = car ? car.x : visitor.x
  const mz = car ? car.z : visitor.z
  const dx = mx - a.x
  const dz = mz - a.z
  const d = Math.hypot(dx, dz) || 1
  a.cool -= dt
  a.tame -= dt
  a.timer -= dt
  a.puff = Math.max(0, a.puff - dt)
  a.jump = Math.max(0, a.jump - dt)
  a.rear *= Math.exp(-6 * dt)
  a.wait -= dt
  a.up *= Math.exp(-12 * dt)
  const raced = a.race
  a.race = 0
  const calm = quickRun(safari)
  if (calm && (a.mode === 'hunt' || a.mode === 'visit')) {
    // Whatever it was after, it lets go: nothing is left to strike, and it keeps away for a while.
    a.mode = 'idle'
    a.timer = 1
    a.cool = Math.max(a.cool, 8)
    a.act = a.spray = 0
    a.goalX = a.x
    a.goalZ = a.z
  }
  const loose = a.act > 0 && kind.trick !== undefined
  if (!loose) {
    a.tuck *= Math.exp(-6 * dt)
    a.over = 0
  }
  if (a.mode === 'ride') {
    const host = a.host!
    const back = 0.5 + (a.seat - 1) * 0.8
    a.x = host.x - Math.sin(host.yaw) * back
    a.z = host.z - Math.cos(host.yaw) * back
    a.y = host.y + cars[host.id === 'parked' ? 'jeep' : host.id].roof + Math.abs(Math.sin(safari.time * 7 + a.index)) * 0.18
    a.yaw = host.yaw + Math.sin(safari.time * 3 + a.index)
    a.phase = safari.time * 9
    a.stride = 0.3
    if (kind.fierce && a.timer > 0 && host === car) {
      a.yaw = host.yaw + Math.sin(safari.time * 2) * 0.4
      a.rear = 0.12 + 0.12 * Math.sin(safari.time * 14)
      // Swerving shakes it off.
      if (Math.abs(host.spin) > 0.7) a.timer -= dt * 4
      a.claw += dt
      if (a.claw > 0.9) {
        a.claw = 0
        wearOut(host, 1)
        safari.sound('scratch')
        burst(safari, 'spark', 4, a.x, a.y, a.z, 4, 3, 0.08, 0.5)
      }
    }
    if (a.timer > 0 && host === car && !calm && !(kind.fierce && fed(safari))) return
    letGo(safari, a, host)
    return
  }
  if (car && !a.inAir && d < 5) knock(safari, a, car, calm)
  if (a.inAir) {
    fly(safari, a, dt)
    return
  }
  if (d > thinks) {
    a.stride = 0
    return
  }

  if (d < meetReach && !safari.met.has(a.id)) {
    safari.met.add(a.id)
    safari.sound('found')
    burst(safari, 'spark', 14, a.x, a.y + 1.6, a.z, 3, 3, 0.1, 0.8)
  }
  if (Math.abs(a.pushX) + Math.abs(a.pushZ) > 0) tumble(a, dt)
  let blew = false
  let pace = 0
  let gx = a.goalX
  let gz = a.goalZ
  let near = 0.6
  // Food comes before everything, even a car.
  let meal = -1
  let far = 24
  // What is thrown to the one they came for is not snatched from it.
  const guest = safari.sought, leaves = guest !== null && guest !== a && guest.tame <= 0 && safari.truce > 0
  if (a.mode !== 'flee' && !leaves) {
    for (let i = 0; i < food.length; i++) {
      const f = food[i]
      if (!f.on || !f.down || (f.fish ? !(kind.fierce || kind.follows || a.id === 'honghac') : kind.fierce)) continue
      const e = Math.hypot(f.x - a.x, f.z - a.z)
      if (e < far) { far = e; meal = i }
    }
  }
  let toy = -1
  if (kind.fierce && a.mode !== 'flee') {
    for (let i = 0; i < decoys.length; i++) if (decoys[i].on && Math.hypot(decoys[i].x - a.x, decoys[i].z - a.z) < 30) toy = i
  }
  if (toy >= 0) {
    const q = decoys[toy]
    a.mode = 'play'
    gx = q.x
    gz = q.z
    pace = kind.run
    a.cool = 9
    if (Math.hypot(gx - a.x, gz - a.z) < 2.4) {
      pace = 0
      a.yaw = turnTo(a.yaw, Math.atan2(gx - a.x, gz - a.z), dt * 6)
      a.rear = 0.4 + 0.35 * Math.sin(safari.time * 10 + a.index)
      q.hit = 1
    }
  } else if (a.mode === 'play') {
    a.mode = 'idle'
    a.timer = 2
    a.cool = 9
  } else if (meal >= 0) {
    const f = food[meal]
    a.mode = 'food'
    gx = f.x
    gz = f.z
    pace = kind.fierce ? kind.run * 0.9 : Math.min(kind.run, 3.2)
    if (far < 1.5) {
      pace = 0
      a.bite += dt
      a.jump = 0.2
      if (a.bite > 1.1) {
        a.bite = 0
        f.left--
        if (f.left <= 0) f.on = false
        a.tame = 25
        a.cool = 9
        a.mode = 'idle'
        a.timer = 1.5
        burst(safari, 'heart', 5, a.x, a.y + 1.7, a.z, 0.4, 1.1, 0.2, 1.2)
      }
    }
  } else if (a.mode === 'food') {
    a.mode = 'idle'
    a.timer = 1
  } else if (a === safari.sought && d < 30) {
    // Somebody is coming to befriend it: it stands and looks at them, comes up to them once it has eaten, and nothing hunts meanwhile.
    const comes = a.tame > 0 && !car && d > 3
    a.mode = 'idle'
    a.timer = Math.max(a.timer, 1)
    a.goalX = gx = comes ? visitor.x : a.x
    a.goalZ = gz = comes ? visitor.z : a.z
    if (comes) pace = kind.walk
    a.yaw = turnTo(a.yaw, Math.atan2(dx, dz), dt * 3)
    if (!car) safari.truce = Math.max(safari.truce, 3)
  } else if (a.mode === 'flee') {
    pace = kind.run
    gx = a.x - dx / d * 9
    gz = a.z - dz / d * 9
    if (a.timer < 0 && (d > 14 || kind.fierce)) {
      a.mode = 'idle'
      a.timer = 1
      a.goalX = a.x
      a.goalZ = a.z
    }
  } else if (a.mode === 'visit' && !calm && !visitor.inAir && visit(safari, a, car, dx, dz, d)) {
    gx = meeting.x
    gz = meeting.z
    pace = Math.max(3.4, Math.min(7, kind.run * 1.5))
  } else if (kind.trick !== undefined && a.mode !== 'hunt' && !calm && perform(safari, a, car, dx, dz, d, dt)) {
    blew = true
    gx = a.goalX
    gz = a.goalZ
    pace = trickPace
    if (kind.trick !== 'fan') a.lift = 0
  } else if (kind.fierce) {
    // One at a time, or one pride, and only after a rest from the last.
    const show = car !== null && safari.hunters === 0 && safari.showIn <= 0 && safari.truce > pacing.breath
    const turn = !calm && (show || (safari.truce <= 0 && (safari.hunters === 0 || (kind.attack === 'pack' && safari.pride && safari.hunters < 3))))
    if (a.mode !== 'hunt' && turn && a.cool <= 0 && d < (car ? 17 : 14) && !visitor.inAir && mx < safariGateX - 8) {
      a.mode = 'hunt'
      a.timer = 11
      a.jump = 0.5
      safari.hunters++
      safari.pride = kind.attack === 'pack' && !show
      safari.mock = show
      safari.sound(a.id === 'casau' ? 'snap' : 'growl')
    }
    if (a.mode === 'hunt' && ((a.move <= 0 && fed(safari)) || (safari.mock && !car))) {
      // It has had its fun and runs off.
      a.mode = 'flee'
      a.timer = 2.5
      a.cool = 20
    } else if (a.mode === 'hunt') {
      pace = car ? kind.run * 1.68 : kind.run
      if (safari.mock) pace = Math.max(pace, Math.abs(car!.speed) * 1.2)
      gx = mx
      gz = mz
      // Busy with an attack of its own, it sees that through.
      const own = visitor.inAir || mx > safariGateX - 6 ? usual : strike(safari, a, car, dx, dz, d, dt)
      if (own === seated) return
      if (own === caught) {
        pace = 0
        toss(safari, a, dx, dz, d)
      } else if (own === crash) {
        pace = 0
        attackCar(safari, a, car!, dx, dz, d, dt)
      } else if (own !== usual) {
        pace = own
        gx = aim.x
        gz = aim.z
        near = 0.3
      } else if (a.timer < 0 || d > 34 || Math.hypot(a.x - a.homeX, a.z - a.homeZ) > 100 || mx > safariGateX - 6) {
        a.mode = 'idle'
        a.cool = 8
        a.goalX = a.homeX
        a.goalZ = a.homeZ
      } else if (car && d < 3) {
        pace = 0
        attackCar(safari, a, car, dx, dz, d, dt)
      } else if (!car && d < 1.5 && !visitor.inAir) {
        pace = 0
        toss(safari, a, dx, dz, d)
      }
    }
  } else if (kind.rides && !calm && car && d < 8 && a.cool <= 0 && car.riders < 3) {
    if (d < 2.6) {
      a.mode = 'ride'
      a.timer = 9 + chance(safari) * 5
      a.host = car
      a.seat = car.riders++
      a.cool = 25
      safari.sound('monkey')
      return
    }
    pace = kind.run * 1.7
    gx = mx
    gz = mz
  } else if (kind.races && car && car.speed > 3 && d < 18 && a.cool <= 0 && (raced > 0 || (safari.raceIn <= 0 && safari.racers < pacing.racers))) {
    if (!raced) safari.racers++
    a.race = raced + dt
    const side = a.index % 2 ? 4.6 : -4.6
    const ahead = 6 + a.index % 3
    gx = car.x + Math.sin(car.yaw) * ahead + Math.cos(car.yaw) * side
    gz = car.z + Math.cos(car.yaw) * ahead - Math.sin(car.yaw) * side
    pace = kind.run * 1.15
    if (a.race > 9) {
      a.race = 0
      a.cool = 30
    }
  } else if (kind.sprays && !calm && (a.spray > 0 ? d < 18 : d < 13 && (a.cool <= 0 || (a.cool <= 4 && car !== null && car.scars > 0)))) {
    blow(safari, a, car, dx, dz, d, dt)
    blew = true
    a.goalX = gx = a.x
    a.goalZ = gz = a.z
  } else if (kind.follows && !car && d < 11 && a.cool <= 0) {
    if (a.place < 0) {
      a.place = safari.line.length
      safari.line.push(a)
    }
    const back = Math.min(trail.count - 1, 8 + a.place * 5)
    if (back >= 0) {
      const at = (trail.head - 1 - back + trail.x.length * 2) % trail.x.length
      gx = trail.x[at]
      gz = trail.z[at]
      pace = Math.min(4.2, Math.hypot(gx - a.x, gz - a.z) * 1.6)
      near = 0.25
    }
  } else if (kind.shy && a.tame <= 0 && d < (car ? Math.min(4.5, kind.shy * 0.7) : kind.shy)) {
    // They know cars, and only step out of the way of one.
    a.mode = 'flee'
    a.timer = 1.6
    a.jump = 0.35
  }
  if (a.mode !== 'hunt') a.move = 0
  if (!blew) a.spray = 0
  if (kind.trick !== undefined && a.mode !== 'idle') a.act = 0
  a.lift += ((blew ? 1 : 0) - a.lift) * Math.min(1, dt * 5)
  if (pace === 0 && a.mode === 'idle' && !blew && a.rear < 0.3) {
    if (a.timer < 0) {
      a.timer = 4 + chance(safari) * 7
      const angle = chance(safari) * 6.3
      const away = 9 + chance(safari) * 8
      const x = a.homeX + Math.cos(angle) * away
      const z = a.homeZ + Math.sin(angle) * away
      if (canStand(kind, x, z)) {
        a.goalX = x
        a.goalZ = z
      }
    }
    gx = a.goalX
    gz = a.goalZ
    pace = kind.walk
  }

  const ex = gx - a.x
  const ez = gz - a.z
  const e = Math.hypot(ex, ez)
  let going = 0
  if (pace > 0 && e > near) {
    a.yaw = turnTo(a.yaw, Math.atan2(ex, ez), dt * (pace > 3 ? 6 : 2.6))
    const step = Math.min(pace * dt, e)
    const x = a.x + Math.sin(a.yaw) * step
    const z = a.z + Math.cos(a.yaw) * step
    if (canStand(kind, x, z) || !canStand(kind, a.x, a.z)) {
      a.x = x
      a.z = z
      going = pace
    } else {
      a.yaw += dt * 3
      a.goalX = a.x
      a.goalZ = a.z
    }
  }
  a.phase += dt * (3 + going * 2.3)
  a.stride += ((going ? Math.min(0.8, 0.25 + going * 0.12) : 0) - a.stride) * Math.min(1, dt * 8)
  if (kind.hops) {
    a.stride = 0
    if (going) a.up = Math.abs(Math.sin(a.phase * 0.3)) * 0.55
  }
  a.y = standing(a)
}

function pullUp(drive: Safari['drive']) {
  drive.goal = false
  drive.auto = false
  drive.there = true
}

function roll(safari: Safari, car: CarState, dt: number) {
  const { visitor, drive } = safari
  const rules = cars[car.id === 'parked' ? 'jeep' : car.id]
  car.shockIn = Math.max(0, car.shockIn - dt)
  car.frost = Math.max(0, car.frost - dt)
  car.yaw += car.whirl * dt
  car.whirl *= Math.exp(-2.4 * dt)
  if (Math.abs(car.pushX) + Math.abs(car.pushZ) > 0.2) {
    stepOnLand(car, car.pushX * dt, car.pushZ * dt, true)
    const ease = Math.exp(-4.4 * dt)
    car.pushX *= ease
    car.pushZ *= ease
  }
  if (car.scars && Math.hypot(car.x - visitor.x, car.z - visitor.z) < thinks) fume(safari, car, dt)
  if (car === visitor.car) {
    // Scratched too often it limps on, slowly, but never stands still.
    const whole = car.scars >= rules.armour ? rules.limp : 1
    const top = rules.speed * whole
    const { huts, road } = safariLand()
    if (car.scars && Math.abs(car.speed) < 1) {
      for (let i = 0; i < huts.length; i++) {
        if (Math.hypot(huts[i].stop.x - car.x, huts[i].stop.z - car.z) > 9) continue
        car.scars = 0
        safari.sound('mend')
        burst(safari, 'heart', 5, car.x, car.y + 2, car.z, 0.4, 1.1, 0.2, 1.2)
        break
      }
    }
    let want = 0
    let turn = 0
    const push = Math.min(1, Math.hypot(drive.steer, drive.gas))
    drive.idle = push > 0.12 ? 0 : drive.idle + dt
    if (push > 0.12) drive.goal = false
    if (drive.goal || (drive.auto && drive.idle >= 1)) {
      let tx = drive.goalX
      let tz = drive.goalZ
      if (drive.goal && drive.at < drive.way.length - 1) {
        // Round the bends of the way first.
        const bend = drive.way[drive.at]
        if (Math.hypot(bend.x - car.x, bend.z - car.z) < 4.5) {
          drive.at++
          drive.best = Infinity
          drive.tries = 0
        }
        tx = drive.way[drive.at].x
        tz = drive.way[drive.at].z
      }
      if (!drive.goal && drive.home) {
        // On to the middle line first, clear of the gate's posts.
        tx = car.x + (car.x < safariGateX && Math.abs(car.z - safariMiddleZ) > 3 ? 2 : 7)
        tz = safariMiddleZ
      } else if (!drive.goal) {
        // Over the bridge first, then round the road.
        const over = car.x > road[0].x + 3 && Math.abs(car.z - safariMiddleZ) < 14
        const bend = nearestRoad(car.x, car.z)
        const off = Math.hypot(road[bend].x - car.x, road[bend].z - car.z)
        // A point that slides along the road ahead of it, never from bend to bend.
        const after = road[(bend + 1) % road.length]
        const ax = after.x - road[bend].x
        const az = after.z - road[bend].z
        const along = ((car.x - road[bend].x) * ax + (car.z - road[bend].z) * az) / (ax * ax + az * az || 1)
        const lead = over ? 0 : bend + road.length + Math.max(-1, Math.min(1, along)) + 5 - 2 * Math.max(0, Math.min(1, (off - 3) / 4))
        const at = Math.floor(lead) % road.length
        const next = road[(at + 1) % road.length]
        const part = lead - Math.floor(lead)
        tx = road[at].x + (next.x - road[at].x) * part
        tz = road[at].z + (next.z - road[at].z) * part
        // Clear of the desk before turning on to the bridge.
        if (car.x > safariGateX && Math.abs(car.z - safariMiddleZ) > 1) tx = car.x - 7
        if (car.x > safariGateX) tz = safariMiddleZ
      }
      const angle = Math.atan2(tx - car.x, tz - car.z)
      const off = Math.abs(Math.atan2(Math.sin(angle - car.yaw), Math.cos(angle - car.yaw)))
      turn = Math.max(-1.9, Math.min(1.9, Math.atan2(Math.sin(angle - car.yaw), Math.cos(angle - car.yaw)) * 4))
      want = top * (off > 0.8 ? 0.5 : 1)
      if (drive.goal) {
        const left = Math.hypot(drive.goalX - car.x, drive.goalZ - car.z)
        want = Math.min(want, Math.max(2, left - drive.near + 1.6) * 1.4)
        // Held up by something it cannot get round, it stops there too instead of driving off on its own.
        const next = Math.hypot(tx - car.x, tz - car.z)
        if (next < drive.best - 0.5) {
          drive.best = next
          drive.held = 0
        } else drive.held += dt
        if (drive.back > 0) {
          // Out of a corner: back, and round to one side and then the other.
          drive.back -= dt
          drive.held = 0
          want = -5
          turn = drive.tries % 2 ? 1.1 : -1.1
        } else if (drive.way.length > 0 && drive.held > 1.8 && drive.tries < 4) {
          drive.tries++
          drive.back = 0.9
          drive.best = Infinity
          // That bend cannot be reached: on to the one after it.
          if (drive.tries % 2 === 0 && drive.at < drive.way.length - 1) drive.at++
        }
        if (left < drive.near || (drive.way.length > 0 && drive.held > 2.6)) pullUp(drive)
      }
    } else if (push > 0.12) {
      want = drive.gas >= 0 ? Math.max(drive.gas, push * 0.55) * rules.rush * whole : Math.max(drive.gas * 4.5, -top)
      turn = -drive.steer * rules.turn * Math.min(1, Math.abs(car.speed) / 3) * (car.speed < 0 ? -1 : 1)
    }
    // Mud, snow, stones and water hold it back.
    const under = surfaces[surfaceAt(car.x, car.z)]
    want *= under.pace * car.grip
    car.grip = 1
    car.spin += (turn - car.spin) * Math.min(1, dt * 9)
    car.yaw += car.spin * dt
    // Where it was sent to it brakes, instead of rolling on.
    car.speed += (want - car.speed) * Math.min(1, dt * (drive.there && want === 0 ? 7 : 1.8))
    if (!stepOnLand(car, Math.sin(car.yaw) * car.speed * dt, Math.cos(car.yaw) * car.speed * dt, true)) {
      car.speed *= 0.6
      // On a way of its own it turns on, and stops only when it gets no further.
      if (drive.goal && drive.way.length === 0) drive.goal = false
    }
    // Through the swamp and the creeks the wheels throw up water instead of dust.
    const wet = Math.max(waterY(car.x, car.z), creekY(car.x, car.z)) > car.y + 0.02
    if (wet && Math.abs(car.speed) > 1.5) {
      if (chance(safari) < dt * 45) {
        const side = chance(safari) < 0.5 ? -1 : 1
        const ox = Math.cos(car.yaw) * side
        const oz = -Math.sin(car.yaw) * side
        safari.puff(under.spray === 'mud' && chance(safari) < 0.6 ? 'mud' : 'water', car.x + ox, car.y + 0.25, car.z + oz, ox * 2.6, 2 + chance(safari) * 1.6, oz * 2.6, 0.16, 0.8)
      }
      if (!car.wet) safari.sound('splash')
    } else if (Math.abs(car.speed) > 2 && chance(safari) < dt * 15) {
      safari.puff(under.spray, car.x - Math.sin(car.yaw) * 2, car.y + 0.3, car.z - Math.cos(car.yaw) * 2, (chance(safari) - 0.5) * 2, 1 + chance(safari), (chance(safari) - 0.5) * 2, 0.22, 0.7)
    }
    car.wet = wet
  } else car.speed *= Math.exp(-6 * dt)
  const y = groundY(car.x, car.z)
  const front = groundY(car.x + Math.sin(car.yaw) * 1.5, car.z + Math.cos(car.yaw) * 1.5)
  const rear = groundY(car.x - Math.sin(car.yaw) * 1.5, car.z - Math.cos(car.yaw) * 1.5)
  const ease = Math.min(1, dt * 14)
  car.y += (y - car.y) * ease
  car.pitch += (Math.atan2(front - rear, 3) - car.pitch) * ease
}

export function stepSafari(safari: Safari, dt: number) {
  const { visitor, animals, food, decoys, trail, line } = safari
  safari.time += dt
  const list = safari.cars
  for (let i = 0; i < list.length; i++) roll(safari, list[i], dt)
  if (visitor.car) {
    visitor.x = visitor.car.x
    visitor.z = visitor.car.z
    visitor.y = visitor.car.y
    visitor.yaw = visitor.car.yaw
  } else if (visitor.inAir) {
    visitor.rise -= 15 * dt
    visitor.y += visitor.rise * dt
    visitor.spin += dt * 11
    stepOnLand(visitor, visitor.fallX * dt, visitor.fallZ * dt, false)
    const floor = groundY(visitor.x, visitor.z)
    if (visitor.y < floor && visitor.rise < 0) {
      visitor.y = floor
      visitor.inAir = false
      visitor.spin = 0
    }
  } else {
    const last = (trail.head - 1 + trail.x.length) % trail.x.length
    if (!trail.count || Math.hypot(trail.x[last] - visitor.x, trail.z[last] - visitor.z) > 0.2) {
      trail.x[trail.head] = visitor.x
      trail.z[trail.head] = visitor.z
      trail.head = (trail.head + 1) % trail.x.length
      trail.count = Math.min(trail.x.length, trail.count + 1)
    }
  }
  visitor.calm = Math.hypot(visitor.x - visitor.lastX, visitor.z - visitor.lastZ) < 0.3 * dt ? visitor.calm + dt : 0
  // Running shoes kick up dust.
  if (safari.worn && safari.shoes && !visitor.car && !visitor.inAir && visitor.calm === 0 && chance(safari) < dt * 16) {
    safari.puff('dust', visitor.x, visitor.y + 0.12, visitor.z, (chance(safari) - 0.5) * 1.2, 0.9, (chance(safari) - 0.5) * 1.2, 0.2, 0.6)
  }
  visitor.lastX = visitor.x
  visitor.lastZ = visitor.z
  // The volcano smokes for anyone who can see it.
  if (Math.hypot(visitor.x - safariLava.x, visitor.z - safariLava.z) < 260 && chance(safari) < dt * 3) {
    safari.puff('smoke', safariLava.x + (chance(safari) - 0.5) * 8, safariLava.y + 1, safariLava.z + (chance(safari) - 0.5) * 8, 0.6, 3.5 + chance(safari) * 1.5, 0.3, 3.4, 9)
  }
  // Penguins that fell behind leave the line, and the others close up.
  let kept = 0
  for (let i = 0; i < line.length; i++) {
    const a = line[i]
    if (visitor.car || Math.hypot(a.x - visitor.x, a.z - visitor.z) > 26) a.place = -1
    else {
      a.place = kept
      line[kept++] = a
    }
  }
  line.length = kept
  callOver(safari, dt)
  // Whoever comes in over the bridge has some time to look round first.
  const outside = visitor.x > safariGateX
  safari.truce = outside ? pacing.arrival : safari.truce - dt
  safari.raceIn = outside ? pacing.settle : safari.raceIn - dt
  safari.showIn = outside ? pacing.show : safari.showIn - dt
  const { car } = visitor
  const scars = car ? car.scars : 0
  const grip = car ? car.grip : 1
  const whirl = car ? car.whirl : 0
  const frost = car ? car.frost : 0
  const pushX = car ? car.pushX : 0
  const pushZ = car ? car.pushZ : 0
  let hunters = 0
  let racers = 0
  for (let i = 0; i < animals.length; i++) {
    think(safari, animals[i], dt)
    if (animals[i].mode === 'hunt' || (animals[i].mode === 'ride' && animals[i].kind.fierce)) hunters++
    if (animals[i].race > 0) racers++
  }
  if (car) {
    safari.toll += Math.max(0, car.scars - scars)
    // All for show: whatever the predator did, the car is as it was. A wash still counts.
    if (safari.mock || quickRun(safari)) {
      car.scars = Math.min(car.scars, scars)
      car.grip = grip
      car.whirl = whirl
      car.frost = frost
      car.pushX = pushX
      car.pushZ = pushZ
    }
  }
  if (!hunters) {
    if (safari.hunters && safari.mock) {
      // One show in each quiet while, and a moment to breathe after it.
      safari.truce = Math.max(safari.truce, pacing.breath)
      safari.showIn = Infinity
    } else if (safari.hunters) {
      safari.truce = Math.max(safari.truce, pacing.peace + chance(safari) * pacing.more)
      safari.showIn = pacing.show
    }
    safari.toll = 0
    safari.mock = false
  }
  if (!racers && safari.racers) safari.raceIn = pacing.raceRest
  safari.hunters = hunters
  safari.racers = racers
  visitor.hunted = hunters > 0
  for (let i = 0; i < food.length; i++) {
    const f = food[i]
    if (!f.on) continue
    f.life -= dt
    if (f.life < 0) f.on = false
    if (f.down) continue
    f.vy -= 14 * dt
    f.x += f.vx * dt
    f.y += f.vy * dt
    f.z += f.vz * dt
    // It floats.
    const floor = Math.max(groundY(f.x, f.z), waterY(f.x, f.z))
    if (f.y < floor) {
      f.y = floor
      f.down = true
    }
  }
  for (let i = 0; i < decoys.length; i++) {
    const q = decoys[i]
    if (!q.on) continue
    q.life -= dt
    q.hit = Math.max(0, q.hit - dt * 2)
    if (q.life < 0) q.on = false
  }
}
