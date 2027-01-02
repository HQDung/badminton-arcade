// One step of guarding the house. Runs every frame, so nothing here may allocate.
import type { FighterId } from '../../../friends'
import { areas, nestSpots, otherGate, inWater, areaAt, layouts, restful, otherSolids, ways } from '../../../otherSide.ts'
import { beam, gun, targets, armorOf, lostLand, mostCamped, placeOpen, placesLeft, setOff, brothSlows, downFor, dropOf, foeKinds, news, passes, reachNow, nestNow, payHeld, racketFar, breathe, wayNow, restNow, swingHits, thickOf, tidy, togo, wades, seenAt, calmed, tiredAt, upSafe, type Foe, type Guard, type Me, type Post, type Shot } from './guard.ts'
import { culmSlows } from './culms.ts'
import { overCulm, stepCulms } from './culms.hot.ts'
import { climb } from './holes.ts'
import { climbsDown, perchLeg } from './jungle.ts'
import { act, linger } from './skills.hot.ts'
import { walled } from './stand.hot.ts'

const sight = 1.25
const biteFrom = 0.95
// A place to hold is seen from farther off.
const lampSight = 3.6
const biteLands = 0.5
const biteEvery = 1.5
const elbow = 0.7
const foeWide = 0.28
// It lies a moment to be seen, then comes to the player by itself, faster and faster.
const dropLies = 0.5
const dropGains = 30
const takeDrop = 0.5
// A push of one metre, as the speed it starts with: it wears off by e^-7t.
const metre = 7
// The banana's speed, and how close it comes to whoever it hits.
const bananaFast = 16
const bananaHits = 0.5

const away = (ax: number, az: number, bx: number, bz: number) => Math.sqrt((bx - ax) * (bx - ax) + (bz - az) * (bz - az))
/** The short way round from one heading to another. */
const turnTo = (from: number, to: number) => Math.atan2(Math.sin(to - from), Math.cos(to - from))

function outOfWalls(foe: Foe) {
  for (let i = 0; i < otherSolids.length; i++) {
    const r = otherSolids[i], left = foe.x - r.x0 + foeWide, right = r.x1 + foeWide - foe.x, back = foe.z - r.z0 + foeWide, front = r.z1 + foeWide - foe.z
    if (left <= 0 || right <= 0 || back <= 0 || front <= 0) continue
    const least = Math.min(left, right, back, front)
    if (least === left) foe.x -= left
    else if (least === right) foe.x += right
    else if (least === back) foe.z -= back
    else foe.z += front
  }
}

export function dropAt(g: Guard, x: number, z: number) {
  for (let i = 0; i < g.drops.length; i++) {
    const drop = g.drops[i]
    if (drop.on) continue
    drop.on = true
    drop.x = x
    drop.z = z
    drop.t = 0
    return
  }
  g.light += dropOf(g.level)
}

function ache(g: Guard, foe: Foe, amount: number) {
  // A zombie that was looking up takes it twice as hard.
  if (foe.mark) {
    foe.mark = false
    amount *= 2
  }
  foe.hp -= amount
  foe.hurt = 0
  g.news |= news.hit
}

// Hurting one of a stuck bunch hurts the whole bunch, once.
export function hurt(g: Guard, foe: Foe, amount: number, by?: FighterId) {
  if (foe.safe) return
  if (foe.armor > 0 && (foe.kind === 'xo' || by === 'duaHau')) {
    // Fire burns a bucket off; anything else only dents it.
    foe.armor = by === 'ot' ? 0 : Math.max(0, foe.armor - amount)
    foe.hurt = 0
    g.news |= news.hit
    return
  }
  if (foe.linked <= 0) {
    ache(g, foe, amount)
    return
  }
  for (let i = 0; i < g.foes.length; i++) if (g.foes[i].on && g.foes[i].linked > 0) ache(g, g.foes[i], amount)
}

export function shove(foe: Foe, fromX: number, fromZ: number, far: number) {
  if (foe.safe) return
  const x = foe.x - fromX, z = foe.z - fromZ, d = Math.sqrt(x * x + z * z) || 1
  foe.pushX += x / d * far * metre
  foe.pushZ += z / d * far * metre
}

function standingNest(g: Guard) {
  for (let i = 0; i < g.level.ways.length; i++) if (g.nests[g.level.ways[i]] > 0) return true
  return false
}

function send(g: Guard, dt: number) {
  const nth = g.sent
  if (nth >= g.kinds.length) return
  // With every nest broken nobody else comes until they rise again.
  if (g.nests.length && nth < g.ends[g.turn] && !standingNest(g)) {
    g.sent = g.ends[g.turn]
    if (g.sent < g.gaps.length) g.wait = g.gaps[g.sent]
    return
  }
  g.wait -= dt
  if (g.wait > 0) return
  if (nth >= g.ends[g.turn]) breathe(g)
  for (let i = 0; i < g.foes.length; i++) {
    const foe = g.foes[i]
    if (foe.on) continue
    foe.on = true
    let way = wayNow(g, g.order[nth])
    if (g.nests.length && !(g.nests[nestNow(g, way)] > 0)) {
      // A broken nest sends nobody: they rise from one that still stands, or not at all.
      let other = -1
      if (g.level.free) {
        for (let k = 1; k < g.nests.length; k++) if (g.nests[nestNow(g, (way + k) % ways.length)] > 0) { other = (way + k) % ways.length; break }
      } else for (let k = 0; k < g.level.ways.length; k++) if (g.nests[g.level.ways[(k + nth) % g.level.ways.length]] > 0) { other = g.level.ways[(k + nth) % g.level.ways.length]; break }
      if (other < 0) {
        foe.on = false
        return
      }
      way = other
    }
    foe.kind = g.kinds[nth]
    foe.armor = armorOf[foe.kind]
    foe.hp = foeKinds[foe.kind].hp * thickOf(g.level)
    foe.way = way
    foe.side = g.sides[nth]
    foe.leg = 1
    const from = g.nests.length ? nestSpots[nestNow(g, way)] : ways[way][0]
    foe.x = from.x + foe.side + (g.nests.length ? g.turn % 2 ? 4 : -4 : 0)
    foe.z = from.z
    foe.yaw = Math.PI
    foe.bite = foe.still = foe.linked = foe.pushX = foe.pushZ = foe.stuck = 0
    foe.hurt = 9
    Object.assign(foe, calmed)
    if (g.level.holes) foe.rise = climb
    if (climbsDown(g, nth)) {
      // Down the great tree, half way along already.
      foe.leg = perchLeg(way) + 1
      foe.x = ways[way][foe.leg - 1].x
      foe.z = ways[way][foe.leg - 1].z
      foe.rise = climb
      foe.down = true
    }
    foe.far = togo[foe.way][foe.leg - 1]
    foe.best = Infinity
    if (nth === g.rushAt[g.turn]) g.news |= news.rush
    g.sent++
    if (g.sent < g.gaps.length) g.wait += g.gaps[g.sent]
    return
  }
  g.wait = 0
}

/** The one nearest to a friend, of those it can reach. */
function aim(g: Guard, post: Post, within: number) {
  let found = -1, best = within
  for (let i = 0; i < g.foes.length; i++) {
    const foe = g.foes[i], d = away(post.x, post.z, foe.x, foe.z)
    if (!foe.on || foe.safe || foe.hp <= 0 || d > within || !seenAt(g, foe.x, foe.z)) continue
    // A spot of firefly light draws every throw.
    const worth = foe.glow > 0 ? d - 100 : d
    if (worth > best) continue
    best = worth
    found = i
  }
  return found
}

function throwFruit(g: Guard, post: Post, foe: Foe) {
  for (let i = 0; i < g.shots.length; i++) {
    const shot = g.shots[i]
    if (shot.on) continue
    const x = foe.x - post.x, z = foe.z - post.z, d = Math.sqrt(x * x + z * z) || 1
    shot.on = true
    shot.id = post.id
    shot.hearts = post.hearts
    shot.x0 = shot.x = post.x
    shot.z0 = shot.z = post.z
    shot.x1 = foe.x
    shot.z1 = foe.z
    shot.t = 0
    shot.long = 0.35 + d * 0.055
    shot.back = false
    shot.left = 1 + post.hearts
    shot.met = 0
    return
  }
}

export function light(g: Guard, post: Post) {
  // A ring still burning round this friend is fed again, not lit a second time over itself.
  let into = 0
  for (let i = 0; i < g.fires.length; i++) if (!g.fires[i].on) into = i
  for (let i = 0; i < g.fires.length; i++) if (g.fires[i].on && g.fires[i].x === post.x && g.fires[i].z === post.z) into = i
  const fire = g.fires[into]
  fire.on = true
  fire.x = post.x
  fire.z = post.z
  fire.wide = reachNow(g, post.id, post.hearts)
  fire.left = 2 + post.hearts
}

function stink(g: Guard, post: Post) {
  const wide = reachNow(g, post.id, post.hearts)
  for (let i = 0; i < g.foes.length; i++) {
    const foe = g.foes[i]
    if (foe.on && foe.still < 2 && away(post.x, post.z, foe.x, foe.z) <= wide) foe.still = 2
  }
}

function stepPosts(g: Guard, dt: number) {
  for (let i = 0; i < g.posts.length; i++) {
    const post = g.posts[i]
    if (!post.on) continue
    post.act += dt
    if (dozes(g, post) || post.go) continue
    if (post.id === 'sen') {
      post.wait -= dt
      if (post.wait > 0) continue
      post.wait += restNow(g, post.id, post.by)
      post.act = 0
      for (let n = 0; n < post.hearts; n++) dropAt(g, post.x + (n - (post.hearts - 1) / 2) * 0.7, post.z + 0.6)
      continue
    }
    // The seal's applause: everybody rests twice as fast.
    post.wait -= g.cheer > 0 ? dt * 2 : dt
    if (post.id.includes(':')) {
      if (post.wait > 0) continue
      if (act(g, post)) {
        if (post.wait <= 0) post.wait = restNow(g, post.id, post.by)
        post.act = 0
        post.yaw = Math.atan2(post.x - post.aimX, post.z - post.aimZ)
      }
      continue
    }
    const found = aim(g, post, reachNow(g, post.id, post.hearts) + post.farther)
    if (found < 0) continue
    const foe = g.foes[found]
    post.yaw += turnTo(post.yaw, Math.atan2(post.x - foe.x, post.z - foe.z)) * (1 - Math.exp(-dt * 7))
    if (post.wait > 0) continue
    post.wait = restNow(g, post.id, post.by)
    post.act = 0
    post.aimX = foe.x
    post.aimZ = foe.z
    if (post.id === 'ot') light(g, post)
    else if (post.id === 'sauRieng') stink(g, post)
    else throwFruit(g, post, foe)
  }
}

/** The nearest to a fruit that it has not touched yet, of those inside the circle of the friend who threw it. */
function nearest(g: Guard, shot: Shot, within: number) {
  const reach = reachNow(g, shot.id, shot.hearts)
  let found = -1, best = within
  for (let i = 0; i < g.foes.length; i++) {
    const foe = g.foes[i], d = away(shot.x, shot.z, foe.x, foe.z)
    if (!foe.on || foe.safe || foe.hp <= 0 || shot.met & 1 << i || d > best || away(shot.x0, shot.z0, foe.x, foe.z) > reach) continue
    best = d
    found = i
  }
  return found
}

/** The banana on its way: to the nearest one, on from there to the nearest it has not hit yet, and home when it is done. */
function hopOn(g: Guard, shot: Shot, dt: number) {
  // In short steps, so that it passes nobody by when the frames are few.
  const steps = Math.ceil(dt * bananaFast / bananaHits), step = dt * bananaFast / steps
  for (let n = 0; n < steps; n++) {
    const next = shot.left > 0 ? nearest(g, shot, Infinity) : -1
    shot.back = next < 0
    const x = (next < 0 ? shot.x0 : g.foes[next].x) - shot.x, z = (next < 0 ? shot.z0 : g.foes[next].z) - shot.z, d = Math.sqrt(x * x + z * z)
    if (d > step) {
      shot.x += x / d * step
      shot.z += z / d * step
    }
    if (d - step > bananaHits) continue
    if (next < 0) {
      shot.on = false
      return
    }
    hurt(g, g.foes[next], 1, shot.id)
    shot.met |= 1 << next
    shot.left--
  }
}

function stepShots(g: Guard, dt: number) {
  for (let i = 0; i < g.shots.length; i++) {
    const shot = g.shots[i]
    if (!shot.on) continue
    if (shot.id === 'chuoi') {
      hopOn(g, shot, dt)
      continue
    }
    shot.t += dt
    const k = Math.min(1, shot.t / shot.long)
    shot.x = shot.x0 + (shot.x1 - shot.x0) * k
    shot.z = shot.z0 + (shot.z1 - shot.z0) * k
    if (k < 1) continue
    shot.on = false
    const melon = shot.id === 'duaHau'
    for (let n = melon ? 1 + shot.hearts * 2 : 2 + shot.hearts; n > 0; n--) {
      const hit = nearest(g, shot, 2.5)
      if (hit < 0) break
      shot.met |= 1 << hit
      if (melon) hurt(g, g.foes[hit], 1, shot.id)
      else g.foes[hit].linked = 5
    }
  }
}

function burn(g: Guard, dt: number) {
  let bunch = 0
  for (let i = 0; i < g.fires.length; i++) {
    const fire = g.fires[i]
    if (!fire.on) continue
    const heat = Math.min(dt, fire.left)
    fire.left -= heat
    if (fire.left <= 0) fire.on = false
    for (let k = 0; k < g.foes.length; k++) {
      const foe = g.foes[k]
      if (!foe.on || foe.safe || away(fire.x, fire.z, foe.x, foe.z) > fire.wide) continue
      // Fire takes a bucket off.
      if (foe.kind === 'xo') foe.armor = 0
      if (foe.linked > 0) bunch = Math.max(bunch, heat)
      else foe.hp -= heat
      foe.hurt = Math.min(foe.hurt, 0.12)
    }
  }
  if (bunch) for (let k = 0; k < g.foes.length; k++) if (g.foes[k].on && g.foes[k].linked > 0) g.foes[k].hp -= bunch
}

function swat(g: Guard, me: Me) {
  for (let i = 0; i < g.foes.length; i++) {
    const foe = g.foes[i], x = foe.x - me.x, z = foe.z - me.z
    if (!foe.on || foe.safe || foe.hp <= 0 || x * x + z * z >= racketFar * racketFar || -x * Math.sin(me.yaw) - z * Math.cos(me.yaw) <= 0 || walled(me.x, me.z, foe.x, foe.z, 0)) continue
    hurt(g, foe, me.hero.blow)
    shove(foe, me.x, me.z, 1.1)
  }
}

/** One blow of the beam: everybody along it, as far as it goes and no wall is in between. */
function blast(g: Guard, me: Me) {
  const ax = -Math.sin(me.yaw), az = -Math.cos(me.yaw), blow = me.hero.beam![me.changed ? 1 : 0]
  for (let i = 0; i < g.foes.length; i++) {
    const foe = g.foes[i], x = foe.x - me.x, z = foe.z - me.z, along = x * ax + z * az
    if (!foe.on || foe.safe || foe.hp <= 0 || along <= 0 || along > beam.far || Math.abs(x * az - z * ax) > beam.wide || walled(me.x, me.z, foe.x, foe.z, 0)) continue
    hurt(g, foe, blow)
    shove(foe, me.x, me.z, 0.5)
  }
  for (let i = 0; i < g.nests.length; i++) {
    const x = nestSpots[i].x + (g.turn % 2 ? 4 : -4) - me.x, z = nestSpots[i].z - me.z, along = x * ax + z * az
    if (g.nests[i] <= 0 || along <= 0 || along > beam.far || Math.abs(x * az - z * ax) > beam.wide + 0.8) continue
    g.nests[i] = Math.max(0, g.nests[i] - blow)
    g.news |= news.hit
  }
}

const aimed = new Int16Array(gun.bullets)
/** One bullet, or the three golden ones: with fewer zombies about than bullets, the nearest take the rest. A nest only when there is nobody else. */
function shoot(g: Guard, me: Me) {
  const bullets = me.triple ? gun.bullets : 1, blow = me.triple ? me.hero.gun! : me.hero.blow, found = targets(g, me, aimed)
  for (let i = 0; found > 0 && i < bullets; i++) {
    const foe = g.foes[aimed[i % found]]
    if (foe.hp <= 0) continue
    hurt(g, foe, blow)
    shove(foe, me.x, me.z, me.triple ? 1.1 : 0.8)
  }
  if (found) return
  const ax = -Math.sin(me.yaw), az = -Math.cos(me.yaw)
  for (let i = 0; i < g.nests.length; i++) {
    const x = nestSpots[i].x + (g.turn % 2 ? 4 : -4) - me.x, z = nestSpots[i].z - me.z, along = x * ax + z * az
    if (g.nests[i] <= 0 || along <= 0 || along > gun.far || Math.abs(x * az - z * ax) > 1) continue
    g.nests[i] = Math.max(0, g.nests[i] - blow * bullets)
    g.news |= news.hit
    return
  }
}

/** The racket on a nest: enough blows and it is gone until the next rush is over. */
function breakNests(g: Guard, me: Me) {
  for (let i = 0; i < g.nests.length; i++) {
    if (g.nests[i] <= 0) continue
    const x = nestSpots[i].x + (g.turn % 2 ? 4 : -4) - me.x, z = nestSpots[i].z - me.z
    if (x * x + z * z >= racketFar * racketFar * 2 || -x * Math.sin(me.yaw) - z * Math.cos(me.yaw) <= 0) continue
    g.nests[i] = Math.max(0, g.nests[i] - me.hero.blow)
    g.news |= news.hit
  }
}

/** Whom a zombie is after counts guardians from 0 and places from here, far beyond as many guardians as light can ever pay for. */
const placePrey = 1 << 20

function biteLamp(g: Guard, area: number) {
  const place = g.areas[area]
  place.hurt = 0
  if (--place.hold > 0) g.news |= news.bite
  else fall(g, area)
}

/** A place is gone for good. The friends of its lane come home with all their light, and the zombies nearest to it stay there. */
function fall(g: Guard, area: number) {
  const { lamp } = areas[area]
  g.areas[area].hold = 0
  g.struck = 0
  g.news |= news.taken
  for (let i = 0; i < g.posts.length; i++) {
    const post = g.posts[i]
    if (!post.on || areaAt(post.hx, post.hz) !== area) continue
    post.on = false
    g.light += post.paid
  }
  for (let n = 0; n < mostCamped; n++) {
    let near = -1, best = 6
    for (let i = 0; i < g.foes.length; i++) {
      const foe = g.foes[i], d = away(foe.x, foe.z, lamp.x, lamp.z)
      if (!foe.on || foe.hp <= 0 || foe.camp >= 0 || foe.kind === 'trum' || d >= best) continue
      best = d
      near = i
    }
    if (near < 0) return
    const foe = g.foes[near], a = n * 2.1 + 0.6
    Object.assign(foe, calmed)
    foe.still = foe.linked = foe.bite = foe.pushX = foe.pushZ = 0
    foe.camp = area
    foe.safe = true
    foe.campX = lamp.x + Math.sin(a) * 1.25
    foe.campZ = lamp.z + Math.cos(a) * 1.25
  }
}

function stepAreas(g: Guard, dt: number) {
  for (let i = 0; i < g.areas.length; i++) g.areas[i].hurt += dt
}

/** What happens to one person: where several play, the others do not hear of it. */
function toldTo(g: Guard, me: Me, what: number) {
  if (g.people.length > 1) me.news |= what
  else g.news |= what
}

/** The nearest whose phone answers, or whoever is here now if nobody's does. */
function nearestPerson(g: Guard, x: number, z: number): Me {
  let found = g.me, best = Infinity
  for (let i = 0; i < g.people.length; i++) {
    const me = g.people[i], d = away(x, z, me.x, me.z)
    if (!me.here || me.gone || d >= best) continue
    best = d
    found = me
  }
  return found
}

function biteMe(g: Guard, me: Me, foe: Foe) {
  if (me.safe > 0) return
  if (me.shield > 0) {
    me.shield--
    me.safe = 1
    return
  }
  const x = me.x - foe.x, z = me.z - foe.z, d = Math.sqrt(x * x + z * z) || 1
  me.pushX = x / d * 0.5 * metre
  me.pushZ = z / d * 0.5 * metre
  me.power--
  me.mend = 0
  me.safe = 1
  toldTo(g, me, news.bite)
  if (me.power > 0) return
  me.down = downFor
  me.bearing = -1
  me.carrying = null
  toldTo(g, me, news.knocked)
}

function stepMe(g: Guard, me: Me, dt: number) {
  const before = me.swing
  me.swing += dt
  me.charge += dt
  me.safe = Math.max(0, me.safe - dt)
  me.pushX *= Math.exp(-dt * metre)
  me.pushZ *= Math.exp(-dt * metre)
  if (me.down > 0) {
    me.down = Math.max(0, me.down - dt)
    if (me.down) return
    // Right where they fell.
    me.power = me.hero.power
    me.pushX = me.pushZ = 0
    me.safe = upSafe
    toldTo(g, me, news.woke)
    return
  }
  if (me.hero.beam) {
    // As long as it lasts it strikes again and again, and whoever walks into it is struck as well.
    for (let at = beam.from; at < beam.until; at += beam.every) if (before < at && me.swing >= at) {
      blast(g, me)
    }
  } else if (me.hero.gun) {
    if (before < gun.from && me.swing >= gun.from) shoot(g, me)
  } else if (before < swingHits && me.swing >= swingHits) {
    swat(g, me)
    breakNests(g, me)
  }
  if (me.power < me.hero.power && restful(me.x, me.z)) {
    me.mend += dt
    if (me.mend < 2.5) return
    me.mend = 0
    me.power++
  } else me.mend = 0
}

/** Back on its way after a push or a chase: the last turn of its way in plain sight. */
function findWay(foe: Foe) {
  if (foe.goal >= 0) {
    // Whoever has left its way looks for another one from where it stands.
    foe.trail = null
    return
  }
  const way = ways[foe.way]
  let near = -1, best = Infinity
  for (let i = 0; i < way.length; i++) {
    const d = away(foe.x, foe.z, way[i].x, way[i].z)
    if (d >= best || walled(foe.x, foe.z, way[i].x, way[i].z, foeWide - 0.02)) continue
    best = d
    near = i
  }
  if (near >= 0) foe.leg = near
  else if (foe.leg > 0) foe.leg--
  foe.side = 0
  foe.best = Infinity
  foe.stuck = 0
}

/** Whether a place still stands farther on along its way. */
function placeAhead(g: Guard, foe: Foe) {
  const past = passes[foe.way]
  for (let k = 0; k < past.length; k++) if (past[k].leg >= foe.leg && g.areas[past[k].area].hold > 0) return true
  // Without ways it wanders to the end of its route first.
  return g.level.free && foe.leg < ways[foe.way].length - 2
}
/** One zombie a frame looks for its way to another place. */
let asked = false

function stepFoe(g: Guard, foe: Foe, dt: number) {
  foe.safe = foe.camp >= 0 || !g.past && lostLand(g, foe.x, foe.z)
  if (!g.past && foe.camp < 0 && (foe.goal < 0 ? !placeAhead(g, foe) : !foe.trail || g.areas[foe.goal].hold <= 0)) {
    if (asked) return
    asked = true
    setOff(g, foe)
  }
  const way = foe.trail ?? ways[foe.way]
  if (foe.held > 0 || foe.lure > 0 || foe.back > 0) {
    foe.lure = Math.max(0, foe.lure - dt)
    foe.back = Math.max(0, foe.back - dt)
    foe.stuck = 0
    if (foe.held <= 0) {
      const turn = way[Math.max(0, foe.leg - 1)], x = foe.lure > 0 ? foe.lureX : turn.x, z = foe.lure > 0 ? foe.lureZ : turn.z, d = away(foe.x, foe.z, x, z)
      if (d > 0.5) {
        const step = Math.min(d, foeKinds[foe.kind].speed * dt) / d
        foe.x += (x - foe.x) * step
        foe.z += (z - foe.z) * step
        foe.yaw = Math.atan2(foe.x - x, foe.z - z)
      } else if (foe.back > 0 && foe.leg > 1) foe.leg--
      return
    }
  }
  // Whom it goes for: the nearest it can see, awake and on their feet.
  let prey = -2, near = sight, x = 0, z = 0, whom = g.me
  if (g.hidden <= 0) for (let i = 0; i < g.people.length; i++) {
    const me = g.people[i], d = away(foe.x, foe.z, me.x, me.z)
    if (me.down || !me.here || me.gone || d >= near || walled(foe.x, foe.z, me.x, me.z, 0.05)) continue
    near = d
    prey = -1
    x = me.x
    z = me.z
    whom = me
  }
  for (let i = 0; i < g.posts.length; i++) {
    const post = g.posts[i]
    if (!post.on || dozes(g, post) || post.hidden > 0 || post.go || foe.calm > 0 || g.hidden > 0) continue
    const d = away(foe.x, foe.z, post.x, post.z)
    if (d >= near || walled(foe.x, foe.z, post.x, post.z, 0.05)) continue
    near = d
    prey = i
    x = post.x
    z = post.z
  }
  if (prey === -2 && !g.past) {
    near = lampSight
    for (let area = 0; foe.camp < 0 && area < areas.length; area++) {
      const { lamp } = areas[area]
      if (g.areas[area].hold <= 0 || !placeOpen(g, area)) continue
      const d = away(foe.x, foe.z, lamp.x, lamp.z)
      // Up to its foot: the lamp itself is in nobody's way.
      if (d >= near || d > 0.5 && walled(foe.x, foe.z, lamp.x + (foe.x - lamp.x) / d * 0.5, lamp.z + (foe.z - lamp.z) / d * 0.5, 0.05)) continue
      near = d
      prey = placePrey + area
      x = lamp.x
      z = lamp.z
    }
  }
  if (foe.camp >= 0) {
    // It stays where the place was, looking out for whoever comes near.
    if (prey === -2) {
      x = foe.campX
      z = foe.campZ
      near = away(foe.x, foe.z, x, z)
      if (near < 0.4) {
        const { lamp } = areas[foe.camp]
        foe.bite = foe.stuck = 0
        foe.yaw += turnTo(foe.yaw, Math.atan2(lamp.x - foe.x, lamp.z - foe.z)) * (1 - Math.exp(-dt * 3))
        return
      }
    }
  } else if (prey === -2) {
    // Its place beside the way, but in the middle of doors and of the arch.
    // The last place may fall while it looks for another way, longer than its own.
    const last = foe.leg >= way.length - 1, turn = way[last ? way.length - 1 : foe.leg]
    x = turn.x + (foe.leg < 3 ? foe.side : 0)
    z = turn.z
    near = away(foe.x, foe.z, x, z)
    // Round a corner it goes all the way to the turn, or it would rub along the wall for good.
    if (near < 0.6 && !last && (near < 0.12 || !walled(foe.x, foe.z, way[foe.leg + 1].x, way[foe.leg + 1].z, foeWide - 0.02))) {
      foe.leg++
      foe.best = Infinity
      return
    }
    if (last && near < 0.6) {
      // In the lesson it only walks off; in the game there is always a place left to go for.
      if (g.past) foe.on = false
      else foe.trail = null
      return
    }
  }
  const dx = x - foe.x, dz = z - foe.z
  foe.yaw += turnTo(foe.yaw, Math.atan2(-dx, -dz)) * (1 - Math.exp(-dt * 6))
  if (prey > -2 && near < biteFrom) {
    const was = foe.bite
    foe.bite += dt
    foe.stuck = 0
    if (was < biteLands && foe.bite >= biteLands) {
      if (foe.miss > 0) foe.miss--
      else if (prey === -1) biteMe(g, whom, foe)
      else if (prey >= placePrey) biteLamp(g, prey - placePrey)
      else {
        const post = g.posts[prey]
        if (post.safe <= 0) {
          post.hits++
          post.asleep = post.hits >= tiredAt(post)
          g.news |= news.bite
        }
      }
    }
    if (foe.bite >= biteEvery) foe.bite -= biteEvery
    return
  }
  foe.bite = 0
  const step = Math.min(near, foeKinds[foe.kind].speed * (foe.slow > 0 ? 0.5 : 1) * (wades(g, foe.x, foe.z) ? brothSlows : inWater(foe.x, foe.z) ? 0.6 : overCulm(g, foe.x, foe.z) ? culmSlows : 1) * dt) / (near || 1)
  foe.x += dx * step
  foe.z += dz * step
  foe.stuck += dt
  if (prey > -2 || foe.camp >= 0) {
    if (foe.camp < 0 && foe.stuck > 4) findWay(foe)
    return
  }
  foe.far = near + (foe.trail ? (foe.trail.length - 1 - foe.leg) * 10 : togo[foe.way][Math.min(foe.leg, togo[foe.way].length - 1)])
  if (foe.far < foe.best - 0.15) {
    foe.best = foe.far
    foe.stuck = 0
  } else if (foe.stuck > 1.5) findWay(foe)
}

function stepFoes(g: Guard, dt: number) {
  const wear = Math.exp(-dt * metre), slide = (1 - wear) / metre / thickOf(g.level)
  g.broth.left = Math.max(0, g.broth.left - dt)
  asked = false
  for (let i = 0; i < g.foes.length; i++) {
    const foe = g.foes[i]
    if (!foe.on) continue
    if (foe.hp <= 0) {
      foe.on = false
      g.fallen++
      dropAt(g, foe.x, foe.z)
      continue
    }
    foe.hurt += dt
    if (foe.linked > 0) foe.linked = Math.max(0, foe.linked - dt)
    // Halfway out of the ground it neither walks nor bites.
    if (foe.rise > 0) {
      foe.rise = Math.max(0, foe.rise - dt)
      continue
    }
    if (foe.still > 0) {
      foe.still = Math.max(0, foe.still - dt)
      foe.bite = 0
    } else stepFoe(g, foe, dt)
    if (!foe.on) continue
    foe.x += foe.pushX * slide
    foe.z += foe.pushZ * slide
    foe.pushX *= wear
    foe.pushZ *= wear
    if (foe.still > 0) {
      if (foe.pushX || foe.pushZ) outOfWalls(foe)
      continue
    }
    for (let k = 0; k < g.foes.length; k++) {
      const other = g.foes[k]
      if (k === i || !other.on || other.hp <= 0) continue
      const x = foe.x - other.x, z = foe.z - other.z, d = Math.sqrt(x * x + z * z)
      if (d >= elbow || d < 0.001) continue
      foe.x += x / d * (elbow - d) * 0.4
      foe.z += z / d * (elbow - d) * 0.4
    }
    outOfWalls(foe)
  }
}

/** Light comes to the player from wherever it fell; whatever is still on its way when the round ends counts at once. */
function gather(g: Guard, dt: number, all: boolean) {
  for (let i = 0; i < g.drops.length; i++) {
    const drop = g.drops[i]
    if (!drop.on) continue
    drop.t += dt
    if (!all) {
      if (drop.t < dropLies) continue
      const to = nearestPerson(g, drop.x, drop.z), x = to.x - drop.x, z = to.z - drop.z, d = Math.sqrt(x * x + z * z), step = (2 + (drop.t - dropLies) * dropGains) * dt
      if (d - step > takeDrop) {
        drop.x += x / d * step
        drop.z += z / d * step
        continue
      }
    }
    drop.on = false
    g.light += dropOf(g.level)
    g.news |= news.drop
  }
}

/** Asleep with its own bites, or in a place that has been taken. */
export const dozes = (g: Guard, post: Post) => post.asleep || post.area >= 0 && g.areas[post.area].hold <= 0

export function stepGuard(g: Guard, dt: number): void {
  // A page that was away comes back where it was, not a minute later.
  if (dt > 0.1) dt = 0.1
  for (let i = 0; i < g.people.length; i++) {
    const me = g.people[i]
    if (me.gone) continue
    stepMe(g, me, dt)
    if (me.bearing < 0) continue
    g.lanterns[me.bearing].x = me.x
    g.lanterns[me.bearing].z = me.z
  }
  if (g.level.map === 9 && g.phase === 'wave') g.blown += Math.min(dt, 0.1)
  g.struck += dt
  g.sinceWashed += dt
  if (g.phase !== 'wave') {
    for (let i = 0; i < g.posts.length; i++) if (g.posts[i].on) g.posts[i].act += dt
    return
  }
  send(g, dt)
  stepPosts(g, dt)
  linger(g, dt)
  stepShots(g, dt)
  burn(g, dt)
  stepCulms(g, dt, hurt)
  stepFoes(g, dt)
  stepAreas(g, dt)
  gather(g, dt, false)
  if (!placesLeft(g)) {
    // Nothing holds them back any more: whoever is nearest to the gate goes first.
    g.phase = 'lost'
    g.news |= news.lost
    for (let i = 0; i < g.people.length; i++) g.people[i].carrying = null
    g.through = -1
    let best = Infinity
    for (let i = 0; i < g.foes.length; i++) {
      const foe = g.foes[i], d = away(foe.x, foe.z, otherGate.x, otherGate.z)
      if (!foe.on || foe.hp <= 0 || d >= best) continue
      best = d
      g.through = i
    }
    return
  }
  if (g.sent < g.kinds.length) return
  // Those who hold a fallen place leave with the round.
  for (let i = 0; i < g.foes.length; i++) if (g.foes[i].on && g.foes[i].camp < 0) return
  gather(g, 0, true)
  payHeld(g)
  let held = 0, whole = 0
  for (let i = 0; i < g.areas.length; i++) if (placeOpen(g, i)) {
    held += g.areas[i].hold
    whole += g.tough
  }
  g.score = held > whole * 2 / 3 ? 3 : held > whole / 3 ? 2 : 1
  tidy(g)
  g.phase = 'won'
  g.news |= news.won
}
