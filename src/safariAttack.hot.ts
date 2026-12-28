// How each predator goes for a visitor: every one has a way of its own, that can be seen
// coming and got out of. Between two of them it runs up and claws as before. Nobody is
// ever hurt. Nothing here allocates (docs/HOT-PATH.md).
import { cars } from './safariKinds'
import { groundY } from './safariLand'
import { burst, canStand, chance, turnTo } from './safariTools.hot'
import type { Animal, CarState, Safari } from './safariSim'

// What `strike` answers besides a pace: nothing special now, the walker is caught, it
// sits on the roof, or it ran into the car.
export const usual = -1
export const caught = -2
export const seated = -3
export const crash = -4
// Where it is heading, when `strike` gives a pace.
export const aim = { x: 0, z: 0 }

export const armourOf = (car: CarState): number => cars[car.id === 'parked' ? 'jeep' : car.id].armour
export function wearOut(car: CarState, by: number) {
  car.scars = Math.min(armourOf(car) * 2, car.scars + by)
}

const leap = 0.55
const crouch = 0.5
const spring = 1.05
const slide = 1.8
const windUp = 0.9
const flight = 0.65
const hold = 2.4
const pull = 1.5
const paw = 1.1
const charge = 2.7
const circling = 4

function starts(a: Animal, car: CarState | null, d: number): boolean {
  switch (a.kind.attack) {
    case 'pack': return car !== null && d < 13
    case 'roof': return car !== null && d > 2 && d < 7 && car.riders < 1
    case 'pounce': return d > 4 && d < 11
    case 'snowball': return d > 6 && d < 16
    case 'hug': return car !== null && d < 3
    case 'drag': return car !== null && d < 3.2
    case 'tail': return car !== null && d < 3.4
    case 'ram': return d > 7 && d < 16
    default: return false
  }
}
function rest(a: Animal, seconds: number) {
  a.move = 0
  a.rest = seconds
}
// It gives up for now and trots home.
function leave(a: Animal, seconds: number) {
  rest(a, seconds)
  a.mode = 'idle'
  a.timer = 1
  a.cool = seconds
  a.goalX = a.homeX
  a.goalZ = a.homeZ
}
// Straight on along its aim, and no further than it can stand.
function dash(a: Animal, step: number): boolean {
  const x = a.x + a.aimX * step
  const z = a.z + a.aimZ * step
  if (!canStand(a.kind, x, z)) return false
  a.x = x
  a.z = z
  a.yaw = Math.atan2(a.aimX, a.aimZ)
  return true
}
// Towards where the visitor will be in a moment.
function take(a: Animal, car: CarState | null, dx: number, dz: number, ahead: number) {
  const x = dx + (car ? Math.sin(car.yaw) * car.speed * ahead : 0)
  const z = dz + (car ? Math.cos(car.yaw) * car.speed * ahead : 0)
  const d = Math.hypot(x, z) || 1
  a.aimX = x / d
  a.aimZ = z / d
}

export function strike(safari: Safari, a: Animal, car: CarState | null, dx: number, dz: number, d: number, dt: number): number {
  const { kind } = a
  a.rest -= dt
  if (a.move <= 0) {
    if (a.rest > 0 || !starts(a, car, d)) return usual
    a.struck = false
    a.aimX = a.x
    a.aimZ = a.z
    if (kind.attack !== 'pack') safari.sound(kind.attack === 'drag' ? 'snap' : 'growl')
  }
  const before = a.move
  a.move += dt
  const t = a.move
  const facing = Math.atan2(dx, dz)
  switch (kind.attack) {
    // Lions go round the car together, and one of them stands in its way.
    case 'pack': {
      if (!car || t > circling) {
        rest(a, 4)
        return usual
      }
      const place = a.index % 3
      const ahead = place === 0 ? 6.5 : place === 1 ? 0.5 : -1
      const side = place === 0 ? 0 : place === 1 ? 4 : -4
      const sin = Math.sin(car.yaw)
      const cos = Math.cos(car.yaw)
      aim.x = car.x + sin * ahead + cos * side
      aim.z = car.z + cos * ahead - sin * side
      if (place === 0 && -dx * sin - dz * cos > 1 && Math.abs(-dx * cos + dz * sin) < 2 && d < 8) car.grip = Math.min(car.grip, 0.3)
      if (Math.hypot(aim.x - a.x, aim.z - a.z) > 1.2) return kind.run * 2.2
      a.yaw = turnTo(a.yaw, facing, dt * 7)
      a.rear = Math.max(0, Math.sin(safari.time * 5 + a.index)) * 0.5
      return 0
    }
    // A tiger springs on the roof. It holds on until shaken off or scared.
    case 'roof': {
      if (!car) {
        rest(a, 3)
        return usual
      }
      const k = Math.min(1, t / leap)
      a.x = a.aimX + (car.x - a.aimX) * k
      a.z = a.aimZ + (car.z - a.aimZ) * k
      a.yaw = turnTo(a.yaw, facing, dt * 12)
      a.up = k * (car.y + cars[car.id === 'parked' ? 'jeep' : car.id].roof - groundY(a.x, a.z)) + Math.sin(k * Math.PI) * 1.3
      if (k < 1) return 0
      rest(a, 6)
      a.mode = 'ride'
      a.host = car
      a.seat = 1
      a.timer = 7
      a.claw = 0
      a.up = 0
      a.cool = 12
      car.riders++
      safari.sound('bump')
      return seated
    }
    // A snow leopard crouches, shoots off, and slides on over the snow when it misses.
    case 'pounce': {
      if (t < crouch) {
        a.tuck = 0.55
        a.yaw = turnTo(a.yaw, facing, dt * 9)
        take(a, car, dx, dz, 0.35)
        return 0
      }
      if (t < spring) {
        a.up = Math.sin((t - crouch) / (spring - crouch) * Math.PI) * 1.4
        if (!dash(a, 17 * dt)) a.move = spring
      } else {
        a.tuck = 0.8
        dash(a, 11 * dt * (1 - (t - spring) / (slide - spring)))
        if (chance(safari) < dt * 40) safari.puff('snow', a.x, a.y + 0.2, a.z, (chance(safari) - 0.5) * 3, 1.5, (chance(safari) - 0.5) * 3, 0.2, 0.7)
      }
      if (!a.struck && t < spring + 0.2 && d < (car ? 2.6 : 1.6)) {
        a.struck = true
        if (!car) {
          rest(a, 6)
          return caught
        }
        wearOut(car, 2)
        car.pushX += a.aimX * 5
        car.pushZ += a.aimZ * 5
        safari.sound('scratch')
        burst(safari, 'snow', 12, a.x, a.y + 0.8, a.z, 5, 4, 0.2, 0.8)
        a.move = spring
      }
      if (t < slide) return 0
      if (a.struck) rest(a, 5)
      else leave(a, 6)
      return 0
    }
    // A polar bear stands up and throws: snow all over the windscreen.
    case 'snowball': {
      if (t < windUp) {
        a.yaw = turnTo(a.yaw, facing, dt * 9)
        a.rear = Math.min(1, t * 2.2)
        // Where it will come down.
        a.aimX = a.x + dx + (car ? Math.sin(car.yaw) * car.speed * flight * 0.8 : 0)
        a.aimZ = a.z + dz + (car ? Math.cos(car.yaw) * car.speed * flight * 0.8 : 0)
        return 0
      }
      if (before < windUp) safari.sound('toss')
      const k = Math.min(1, (t - windUp) / flight)
      const x = a.x + (a.aimX - a.x) * k
      const z = a.z + (a.aimZ - a.z) * k
      const y = (a.y + 2.4) * (1 - k) + (groundY(a.aimX, a.aimZ) + 1.2) * k + Math.sin(k * Math.PI) * 1.8
      safari.puff('snow', x, y, z, 0, 0, 0, 0.62, 0.09)
      if (k < 1) return 0
      rest(a, 5)
      safari.sound('splash')
      burst(safari, 'snow', 26, x, y, z, 7, 4, 0.26, 0.9)
      if (Math.hypot(a.x + dx - x, a.z + dz - z) > 2.6) return 0
      if (!car) return caught
      car.frost = 4
      return 0
    }
    // A brown bear takes the car in its arms. It has to be wriggled out of.
    case 'hug': {
      if (!car || d > 4.5) {
        rest(a, 4)
        return usual
      }
      if (before <= 0) {
        a.aimX = -dx / d * 2.3
        a.aimZ = -dz / d * 2.3
        wearOut(car, 1)
        safari.sound('scratch')
      }
      a.x = car.x + a.aimX
      a.z = car.z + a.aimZ
      a.yaw = facing
      a.rear = 1 + 0.08 * Math.sin(safari.time * 8)
      car.grip = Math.min(car.grip, 0.1)
      if (Math.abs(car.spin) > 0.12) a.move += dt * 1.5
      if (t < hold) return 0
      rest(a, 6)
      safari.sound('boing')
      return 0
    }
    // A crocodile bites into a wheel and pulls the car back towards the water.
    case 'drag': {
      if (!car || d > 5) {
        rest(a, 4)
        return usual
      }
      if (before <= 0) wearOut(car, 1)
      a.yaw = turnTo(a.yaw, facing, dt * 10)
      const back = 2.6 * dt
      const x = a.x - dx / d * back
      const z = a.z - dz / d * back
      if (canStand(kind, x, z)) {
        a.x = x
        a.z = z
      }
      car.pushX = -dx / d * 3.2
      car.pushZ = -dz / d * 3.2
      car.grip = Math.min(car.grip, 0.25)
      a.rear = 0.12 * Math.sin(safari.time * 18)
      if (chance(safari) < dt * 30) safari.puff('mud', a.x, a.y + 0.4, a.z, (chance(safari) - 0.5) * 4, 2.4, (chance(safari) - 0.5) * 4, 0.18, 0.7)
      if (t < pull && d > 1.9) return 0
      rest(a, 6)
      safari.sound('snap')
      return 0
    }
    // A dragon turns its back and swings its tail: round goes the car.
    case 'tail': {
      if (!car) {
        rest(a, 3)
        return usual
      }
      if (t < 0.35) a.yaw = turnTo(a.yaw, facing + Math.PI, dt * 12)
      else a.yaw += dt * 13
      if (before < 0.55 && t >= 0.55 && d < 4.4) {
        car.whirl = a.index % 2 ? 6.5 : -6.5
        wearOut(car, 1)
        safari.sound('bump')
        burst(safari, 'dust', 16, car.x, car.y + 0.4, car.z, 7, 3, 0.28, 0.9)
      }
      if (t > 0.95) rest(a, 6)
      return 0
    }
    // A rhino scrapes the ground, then comes in a straight line. Out of its way it runs past.
    case 'ram': {
      if (t < paw) {
        a.yaw = turnTo(a.yaw, facing, dt * 8)
        a.rear = -0.12
        take(a, car, dx, dz, 0.45)
        if (chance(safari) < dt * 24) safari.puff('dust', a.x, a.y + 0.2, a.z, -a.aimX * 3, 1.4, -a.aimZ * 3, 0.3, 0.8)
        return 0
      }
      if (d < (car ? 2.9 : 1.7)) {
        rest(a, 7)
        if (!car) return caught
        car.whirl = car.id === 'buggy' ? 0 : a.index % 2 ? 3 : -3
        return crash
      }
      if (t < charge && dash(a, 14 * dt)) {
        a.stride = 0.8
        a.phase += dt * 24
        if (chance(safari) < dt * 30) safari.puff('dust', a.x, a.y + 0.2, a.z, 0, 1, 0, 0.3, 0.8)
        return 0
      }
      leave(a, 6)
      return 0
    }
    default: return usual
  }
}
