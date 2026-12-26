// One step of a fight. Runs every frame, so nothing here may allocate.
import { cells, dropLight, field, flightTime, foeKinds, lanes, type Battle, type Foe, type Planted, type Shot } from './battle'

const reach = 0.9
const fruitEvery = 6
const doorDropEvery = 8
const dropStays = 6
const rest = 12
const emptyFor = 4

function hurt(b: Battle, foe: Foe, amount: number) {
  foe.hp -= amount
  foe.hurt = 0
}

function addFruit(b: Battle, bed: Planted) {
  for (let i = 0; i < b.sling.length; i++) {
    if (b.sling[i]) continue
    b.sling[i] = bed.id
    return true
  }
  return false
}

function dropAt(b: Battle, x: number, z: number) {
  for (let i = 0; i < b.drops.length; i++) {
    const drop = b.drops[i]
    if (drop.on) continue
    drop.on = true
    drop.x = x
    drop.z = z
    drop.left = dropStays
    return
  }
  b.light += dropLight
}

function send(b: Battle, dt: number) {
  if (!b.toCome) return
  b.wait -= dt
  if (b.wait > 0) return
  const wave = b.level.waves[b.wave]
  for (let i = 0; i < b.foes.length; i++) {
    const foe = b.foes[i]
    if (foe.on) continue
    foe.on = true
    foe.kind = b.sent >= wave.size - wave.tough ? 'toc' : 'thuong'
    foe.lane = b.order[b.total - b.toCome]
    foe.z = field.spawn
    foe.hp = foeKinds[foe.kind].hp
    foe.still = foe.linked = foe.bite = 0
    foe.hurt = 9
    b.toCome--
    b.sent++
    if (b.sent === wave.size) {
      b.wave++
      b.sent = 0
      b.wait += rest
    } else b.wait += b.level.gap
    return
  }
}

function nearest(b: Battle, lane: number, z: number, within: number) {
  let found = -1, best = within
  for (let i = 0; i < b.foes.length; i++) {
    const foe = b.foes[i], away = Math.abs(foe.z - z)
    if (!foe.on || foe.hp <= 0 || foe.lane !== lane || away > best) continue
    best = away
    found = i
  }
  return found
}

function land(b: Battle, shot: Shot) {
  shot.on = false
  const hit = nearest(b, shot.lane, shot.z, 1.3)
  if (hit >= 0) hurt(b, b.foes[hit], 2)
}

function grow(b: Battle, dt: number) {
  let fruiting = false, waiting = false
  for (let i = 0; i < b.beds.length; i++) {
    const bed = b.beds[i]
    if (!bed.on || bed.id === 'sen') continue
    fruiting = true
    bed.grow += dt
    if (bed.grow < fruitEvery) continue
    bed.grow = addFruit(b, bed) ? bed.grow - fruitEvery : fruitEvery
  }
  for (let i = 0; i < b.sling.length; i++) if (b.sling[i]) waiting = true
  b.bare = fruiting || waiting ? 0 : b.bare + dt
  if (b.bare < emptyFor) return
  b.bare = 0
  for (let i = 0; i < b.team.length; i++) {
    const plant = b.team[b.turn++ % b.team.length]
    if (plant.id === 'sen') continue
    b.sling[0] = plant.id
    return
  }
}

function shine(b: Battle, dt: number) {
  for (let i = 0; i < b.drops.length; i++) {
    const drop = b.drops[i]
    if (!drop.on) continue
    drop.left -= dt
    if (drop.left > 0) continue
    drop.on = false
    b.light += dropLight
  }
  b.glow -= dt
  if (b.glow > 0) return
  b.glow += doorDropEvery
  dropAt(b, Math.round(b.time / doorDropEvery) % 2 ? 1.1 : -1.1, 3.7)
}

function walk(b: Battle, dt: number) {
  for (let i = 0; i < b.foes.length; i++) {
    const foe = b.foes[i]
    if (!foe.on) continue
    if (foe.hp <= 0) {
      foe.on = false
      continue
    }
    foe.hurt += dt
    if (foe.linked > 0) foe.linked -= dt
    if (foe.still > 0) {
      foe.still -= dt
      foe.bite = 0
      continue
    }
    let stopped = false
    for (let c = 0; c < cells.length; c++) {
      const bed = b.beds[foe.lane * cells.length + c], ahead = cells[c] - foe.z
      if (!bed.on || ahead > reach || ahead < -0.3) continue
      stopped = true
      foe.bite += dt
      bed.hp -= dt
      if (bed.hp <= 0) bed.on = false
      break
    }
    if (stopped) continue
    foe.bite = 0
    foe.z += foeKinds[foe.kind].speed * dt
    if (foe.z < field.door) continue
    foe.on = false
    b.lamps--
    if (b.lamps <= 0) {
      b.phase = 'lost'
      return
    }
  }
}

export function stepBattle(b: Battle, dt: number): void {
  if (b.phase !== 'play') return
  // A page that was away comes back where it was, not a minute later.
  if (dt > 0.1) dt = 0.1
  b.time += dt
  if (b.reload > 0) b.reload -= dt
  send(b, dt)
  for (let i = 0; i < b.shots.length; i++) {
    const shot = b.shots[i]
    if (!shot.on) continue
    shot.left -= dt
    if (shot.left <= 0) land(b, shot)
  }
  grow(b, dt)
  shine(b, dt)
  walk(b, dt)
  if (b.phase !== 'play' || b.toCome) return
  for (let i = 0; i < b.foes.length; i++) if (b.foes[i].on) return
  b.phase = 'won'
}
