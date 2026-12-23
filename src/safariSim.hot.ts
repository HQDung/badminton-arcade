// One frame of the safari: what every animal has in mind, where the cars roll and
// what lies about. Nothing here allocates (docs/HOT-PATH.md).
//
// Nobody is ever hurt. A predator that catches a walker tosses them in the air; at
// a car it scratches the paint.
import { cars, type AnimalKind } from './safariKinds'
import { groundY, inSafariLake, nearestRoad, safariGateX, safariLake, safariLand, safariMiddleZ, safariSwamp, stepOnLand } from './safariLand'
import { bendTrunk, dropWeight, trunkTip } from './safariSpray.hot'
import type { Animal, CarState, Safari } from './safariSim'

const dry = 0.9 - 2.3
const high = 26 - 2.3
const thinks = 95
export const walkingRun = 5.2

export function chance(safari: Safari): number {
  safari.seed = safari.seed * 16807 % 2147483647
  return safari.seed / 2147483647
}
export function canStand(kind: AnimalKind, x: number, z: number): boolean {
  if (x > safariGateX - 2) return false
  const y = groundY(x, z)
  return y > (kind.swims ? -3 : dry) && y < high && (kind.swims === true || !inSafariLake(x, z, 1.05))
}
function turnTo(from: number, to: number, most: number): number {
  const d = Math.atan2(Math.sin(to - from), Math.cos(to - from))
  return from + Math.max(-most, Math.min(most, d))
}

export function scare(safari: Safari, x: number, z: number, reach: number, fierceFor: number, calm: number, hop: number, puff: number) {
  const { animals } = safari
  for (let i = 0; i < animals.length; i++) {
    const a = animals[i]
    if (a.mode === 'ride' || Math.hypot(a.x - x, a.z - z) > reach) continue
    a.mode = 'flee'
    a.timer = a.kind.fierce ? fierceFor : 2.4
    if (a.kind.fierce) a.cool = calm
    a.jump = hop
    a.puff = puff
  }
}

function burst(safari: Safari, look: 'dust' | 'spark' | 'heart', count: number, x: number, y: number, z: number, wide: number, rise: number, size: number, life: number) {
  for (let i = 0; i < count; i++) {
    safari.puff(look, x + (chance(safari) - 0.5) * 0.6, y, z + (chance(safari) - 0.5) * 0.6,
      (chance(safari) - 0.5) * wide, rise * (0.4 + chance(safari) * 0.8), (chance(safari) - 0.5) * wide, size, life)
  }
}

// At the side of a car: claw the paint, or bump it.
function attackCar(safari: Safari, a: Animal, car: CarState, dx: number, dz: number, d: number, dt: number) {
  a.yaw = turnTo(a.yaw, Math.atan2(dx, dz), dt * 7)
  a.rear = 0.55 + 0.35 * Math.sin(safari.time * 15)
  car.shake = 1
  if (a.kind.rams && car.id === 'truck') {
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
    if (car.id !== 'truck') car.scars = Math.min(12, car.scars + 1)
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
    car.scars = Math.max(0, car.scars - dt * 11)
    if (!car.scars) safari.sound('mend')
  }
  if (a.spray > lifting + blowing) {
    a.spray = 0
    a.cool = 18
  }
}

// Under the bonnet: a little steam when half worn, thick smoke and coughs when done for.
function fume(safari: Safari, car: CarState, dt: number) {
  const share = car.scars / cars[car.id === 'parked' ? 'jeep' : car.id].armour
  if (share < 0.5) return
  const x = car.x + Math.sin(car.yaw) * 1.55
  const y = car.y + 1.35
  const z = car.z + Math.cos(car.yaw) * 1.55
  const vx = Math.sin(car.yaw) * car.speed * 0.5
  const vz = Math.cos(car.yaw) * car.speed * 0.5
  if (share < 1) {
    if (chance(safari) < dt * 7) safari.puff('steam', x, y, z, vx + chance(safari) - 0.5, 1.5, vz + chance(safari) - 0.5, 0.28, 1.5)
    return
  }
  if (chance(safari) < dt * 17) {
    safari.puff('smoke', x + (chance(safari) - 0.5) * 0.7, y, z + (chance(safari) - 0.5) * 0.7, vx + chance(safari) - 0.5, 1.9 + chance(safari) * 0.7, vz + chance(safari) - 0.5, 0.42, 2.3 + chance(safari) * 0.7)
  }
  car.cough -= dt
  if (car.cough > 0) return
  car.cough = 1.6 + chance(safari) * 1.6
  car.shake = 0.8
  car.speed *= 0.55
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
  a.mode = 'idle'
  a.timer = 3
  a.cool = 10
  a.jump = 1
  safari.sound('toss')
  burst(safari, 'dust', 16, visitor.x, visitor.y + 0.5, visitor.z, 6, 4, 0.3, 1)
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
  if (a.mode === 'ride') {
    const host = a.host!
    const back = 0.5 + (a.seat - 1) * 0.8
    a.x = host.x - Math.sin(host.yaw) * back
    a.z = host.z - Math.cos(host.yaw) * back
    a.y = host.y + cars[host.id === 'parked' ? 'jeep' : host.id].roof + Math.abs(Math.sin(safari.time * 7 + a.index)) * 0.18
    a.yaw = host.yaw + Math.sin(safari.time * 3 + a.index)
    a.phase = safari.time * 9
    a.stride = 0.3
    if (a.timer > 0 && host === car) return
    host.riders--
    a.host = null
    a.x += Math.cos(host.yaw) * 2.4
    a.z -= Math.sin(host.yaw) * 2.4
    a.mode = 'flee'
    a.timer = 2
    a.jump = 0.6
    return
  }
  if (d > thinks) {
    a.stride = 0
    return
  }

  let blew = false
  let pace = 0
  let gx = a.goalX
  let gz = a.goalZ
  let near = 0.6
  // Food comes before everything, even a car.
  let meal = -1
  let far = 24
  if (a.mode !== 'flee') {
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
  } else if (kind.fierce) {
    if (a.mode !== 'hunt' && a.cool <= 0 && d < (car ? 17 : 14) && !visitor.inAir && mx < safariGateX - 8) {
      a.mode = 'hunt'
      a.timer = 14
      a.jump = 0.5
      safari.sound(a.id === 'casau' ? 'snap' : 'growl')
    }
    if (a.mode === 'hunt') {
      pace = car ? kind.run * 1.68 : kind.run
      gx = mx
      gz = mz
      if (a.timer < 0 || d > 34 || Math.hypot(a.x - a.homeX, a.z - a.homeZ) > 100 || mx > safariGateX - 6) {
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
  } else if (kind.rides && car && d < 8 && a.cool <= 0 && car.riders < 3) {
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
  } else if (kind.races && car && car.speed > 3 && d < 18 && a.cool <= 0) {
    a.race += dt
    const side = a.index % 2 ? 4.6 : -4.6
    const ahead = 6 + a.index % 3
    gx = car.x + Math.sin(car.yaw) * ahead + Math.cos(car.yaw) * side
    gz = car.z + Math.cos(car.yaw) * ahead - Math.sin(car.yaw) * side
    pace = kind.run * 1.15
    if (a.race > 9) {
      a.race = 0
      a.cool = 16
    }
  } else if (kind.sprays && (a.spray > 0 ? d < 18 : d < 13 && (a.cool <= 0 || (a.cool <= 4 && car !== null && car.scars > 0)))) {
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
  } else if (kind.shy && a.tame <= 0 && d < (car ? kind.shy * 0.7 : kind.shy)) {
    a.mode = 'flee'
    a.timer = 1.6
    a.jump = 0.35
  }
  if (!blew) a.spray = 0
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
  a.y = groundY(a.x, a.z)
  if (kind.swims) a.y = Math.max(a.y, (inSafariLake(a.x, a.z, 1.1) ? safariLake.y : safariSwamp.y) - (a.id === 'honghac' ? 0.6 : 0.5))
}

function roll(safari: Safari, car: CarState, dt: number) {
  const { visitor, drive } = safari
  const rules = cars[car.id === 'parked' ? 'jeep' : car.id]
  car.shake = Math.max(0, car.shake - dt * 4)
  car.shockIn = Math.max(0, car.shockIn - dt)
  if (Math.abs(car.pushX) + Math.abs(car.pushZ) > 0.2) {
    stepOnLand(car, car.pushX * dt, car.pushZ * dt, true)
    const ease = Math.exp(-4.4 * dt)
    car.pushX *= ease
    car.pushZ *= ease
  }
  if (car.scars && Math.hypot(car.x - visitor.x, car.z - visitor.z) < thinks) fume(safari, car, dt)
  if (car === visitor.car) {
    const limping = car.scars >= rules.armour
    const top = rules.speed * (limping ? 0.45 : 1)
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
    const push = Math.min(1, Math.hypot(drive.steer, drive.gas))
    drive.idle = push > 0.12 ? 0 : drive.idle + dt
    if (push > 0.12) drive.goal = false
    if (drive.goal || (drive.auto && drive.idle >= 1)) {
      let tx = drive.goalX
      let tz = drive.goalZ
      if (!drive.goal) {
        // Over the bridge first, then round the road.
        const over = car.x > road[0].x + 3 && Math.abs(car.z - safariMiddleZ) < 14
        const bend = nearestRoad(car.x, car.z)
        const off = Math.hypot(road[bend].x - car.x, road[bend].z - car.z)
        const at = over ? 0 : (bend + (off > 7 ? 3 : 5)) % road.length
        tx = road[at].x
        tz = road[at].z
        // Clear of the desk before turning on to the bridge.
        if (car.x > safariGateX && Math.abs(car.z - safariMiddleZ) > 1) tx = car.x - 7
        if (car.x > safariGateX) tz = safariMiddleZ
      }
      const angle = Math.atan2(tx - car.x, tz - car.z)
      const off = Math.abs(Math.atan2(Math.sin(angle - car.yaw), Math.cos(angle - car.yaw)))
      car.yaw = turnTo(car.yaw, angle, dt * 1.9)
      want = top * (off > 0.8 ? 0.5 : 1)
      if (drive.goal) {
        const left = Math.hypot(tx - car.x, tz - car.z)
        want = Math.min(want, left * 1.4)
        if (left < 1.6) {
          drive.goal = false
          drive.auto = false
        }
      }
    } else if (push > 0.12) {
      want = drive.gas >= 0 ? Math.max(drive.gas, push * 0.55) * top * 1.1 : drive.gas * 4.5
      car.yaw -= drive.steer * dt * rules.turn * Math.min(1, Math.abs(car.speed) / 3) * (car.speed < 0 ? -1 : 1)
    }
    car.speed += (want - car.speed) * Math.min(1, dt * 1.8)
    if (!stepOnLand(car, Math.sin(car.yaw) * car.speed * dt, Math.cos(car.yaw) * car.speed * dt, true)) {
      car.speed *= 0.6
      drive.goal = false
    }
    if (Math.abs(car.speed) > 3 && chance(safari) < dt * 15) {
      safari.puff('dust', car.x - Math.sin(car.yaw) * 2, car.y + 0.3, car.z - Math.cos(car.yaw) * 2, (chance(safari) - 0.5) * 2, 1 + chance(safari), (chance(safari) - 0.5) * 2, 0.22, 0.7)
    }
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
  let hunted = false
  for (let i = 0; i < animals.length; i++) {
    think(safari, animals[i], dt)
    if (animals[i].mode === 'hunt') hunted = true
  }
  visitor.hunted = hunted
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
    const floor = groundY(f.x, f.z)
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
