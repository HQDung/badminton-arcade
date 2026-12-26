// One step of a fight. Runs every frame, so nothing here may allocate.
import { dropLight, field, flightTime, foeKinds, lanes, type Battle, type Foe, type Planted, type Shot } from './battle'

const reach = 0.9
// How far ahead a zombie sees somebody, how far to the side of its lane, and how
// fast it turns off towards them. The lanes lie 2.15 apart, so whoever stands
// between two of them is still in the way of one.
const sight = 2.8
const beside = 1.1
const sidle = 0.9
const fruitEvery = 6
const doorDropEvery = 8
const dropStays = 6
const rest = 12
const emptyFor = 4

const lotusEvery = 10

function ache(foe: Foe, amount: number) {
  foe.hp -= amount
  foe.hurt = 0
}

// Hurting one of a stuck bunch hurts the whole bunch, once.
function hurt(b: Battle, foe: Foe, amount: number) {
  if (foe.linked <= 0) {
    ache(foe, amount)
    return
  }
  for (let i = 0; i < b.foes.length; i++) {
    const other = b.foes[i]
    if (other.on && other.linked > 0) ache(other, amount)
  }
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
    foe.x = lanes[foe.lane]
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

const farFrom = (foe: Foe, shot: Shot) => {
  const x = foe.x - shot.x, z = foe.z - shot.z
  return Math.sqrt(x * x + z * z)
}

function burst(b: Battle, shot: Shot) {
  const pieces = 1 + shot.hearts * 2
  for (let i = 0; i < pieces; i++) {
    const hit = nearest(b, (shot.lane + i) % lanes.length, shot.z, 3)
    if (hit >= 0) hurt(b, b.foes[hit], 1)
  }
}

function stun(b: Battle, shot: Shot) {
  const wide = shot.hearts === 1 ? 2.5 : 5
  for (let i = 0; i < b.foes.length; i++) {
    const foe = b.foes[i]
    if (!foe.on || (farFrom(foe, shot) > wide && !(shot.hearts === 3 && foe.lane === shot.lane))) continue
    if (foe.still < 4) foe.still = 4
  }
}

function stick(b: Battle, shot: Shot) {
  for (let n = 0; n < 2 + shot.hearts; n++) {
    let found = -1, best = Infinity
    for (let i = 0; i < b.foes.length; i++) {
      const foe = b.foes[i], away = farFrom(foe, shot)
      if (!foe.on || foe.hp <= 0 || foe.linked >= 5 || away >= best) continue
      best = away
      found = i
    }
    if (found < 0) return
    b.foes[found].linked = 5
  }
}

// Down the lane past the first few, nearest the door first, and home again.
function sweep(b: Battle, shot: Shot) {
  let limit = Infinity
  for (let n = 0; n < shot.hearts; n++) {
    let found = -1
    for (let i = 0; i < b.foes.length; i++) {
      const foe = b.foes[i]
      if (!foe.on || foe.lane !== shot.lane || foe.z >= limit) continue
      if (found < 0 || foe.z > b.foes[found].z) found = i
    }
    if (found < 0) return
    limit = b.foes[found].z
    hurt(b, b.foes[found], 2)
  }
}

function land(b: Battle, shot: Shot) {
  if (shot.id === 'chuoi') {
    sweep(b, shot)
    if (shot.back) shot.on = false
    else {
      shot.back = true
      shot.left += flightTime
    }
    return
  }
  shot.on = false
  const hit = nearest(b, shot.lane, shot.z, 1.3)
  if (hit >= 0) hurt(b, b.foes[hit], 2)
  if (shot.id === 'duaHau') burst(b, shot)
  else if (shot.id === 'ot') b.fire[shot.lane] = 2 + shot.hearts
  else if (shot.id === 'sauRieng') stun(b, shot)
  else if (shot.id === 'chomChom') stick(b, shot)
}

function burn(b: Battle, dt: number) {
  let bunch = 0
  for (let lane = 0; lane < b.fire.length; lane++) {
    const heat = Math.min(dt, b.fire[lane])
    if (heat <= 0) continue
    b.fire[lane] -= heat
    for (let i = 0; i < b.foes.length; i++) {
      const foe = b.foes[i]
      if (!foe.on || foe.lane !== lane) continue
      if (foe.linked > 0) bunch = Math.max(bunch, heat)
      else ache(foe, heat)
    }
  }
  if (!bunch) return
  for (let i = 0; i < b.foes.length; i++) if (b.foes[i].on && b.foes[i].linked > 0) ache(b.foes[i], bunch)
}

function grow(b: Battle, dt: number) {
  let fruiting = false, waiting = false
  for (let i = 0; i < b.beds.length; i++) {
    const bed = b.beds[i]
    if (!bed.on) continue
    bed.grow += dt
    if (bed.id === 'sen') {
      if (bed.grow < lotusEvery) continue
      bed.grow -= lotusEvery
      for (let n = 0; n < bed.hearts; n++) dropAt(b, bed.x + (n - (bed.hearts - 1) / 2) * 0.7, bed.z + 0.6)
      continue
    }
    fruiting = true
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
    // The first one in the way, whom it turns to and then stops at.
    let met = -1, near = sight
    for (let c = 0; c < b.beds.length; c++) {
      const bed = b.beds[c], ahead = bed.z - foe.z, aside = bed.x - lanes[foe.lane]
      if (!bed.on || ahead > near || ahead < -0.3 || aside > beside || aside < -beside) continue
      met = c
      near = ahead
    }
    const off = (met < 0 ? lanes[foe.lane] : b.beds[met].x) - foe.x, side = sidle * dt
    foe.x += off > side ? side : off < -side ? -side : off
    if (met >= 0 && near <= reach) {
      const bed = b.beds[met]
      foe.bite += dt
      bed.hp -= dt
      if (bed.hp <= 0) bed.on = false
      continue
    }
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
  burn(b, dt)
  grow(b, dt)
  shine(b, dt)
  walk(b, dt)
  if (b.phase !== 'play' || b.toCome) return
  for (let i = 0; i < b.foes.length; i++) if (b.foes[i].on) return
  b.phase = 'won'
}
