// What the friends beyond the six park plants do, each something of its own.
// Runs every frame, so nothing here may allocate.
import { areas, bedSide, ways } from '../../../otherSide.ts'
import { downFor, fullPower, news, reachNow, wayOpen, type Foe, type Guard, type Me, type Post, type Trap } from './guard.ts'
import { dropAt, hurt, shove, dozes, light as ringOfFire } from './guard.hot.ts'

const far = (ax: number, az: number, bx: number, bz: number) => Math.sqrt((bx - ax) * (bx - ax) + (bz - az) * (bz - az))
const alive = (foe: Foe) => !foe.safe && foe.on && foe.hp > 0
/** Who has been taken already in this go, a bit for each zombie. */
let taken = 0

/** The nearest zombie to a spot not yet taken, or nothing. */
function near(g: Guard, x: number, z: number, within: number): Foe | null {
  let found: Foe | null = null, best = within, at = 0
  for (let i = 0; i < g.foes.length; i++) {
    const foe = g.foes[i]
    if (!alive(foe) || taken & 1 << i) continue
    const d = far(x, z, foe.x, foe.z)
    if (d > best) continue
    best = d
    found = foe
    at = i
  }
  if (found) taken |= 1 << at
  return found
}
/** The one with the most left in it. */
function biggest(g: Guard, x: number, z: number, within: number): Foe | null {
  let found: Foe | null = null
  for (let i = 0; i < g.foes.length; i++) {
    const foe = g.foes[i]
    if (alive(foe) && far(x, z, foe.x, foe.z) <= within && (!found || foe.hp > found.hp)) found = foe
  }
  return found
}
/** Whether it is small enough to be carried off: the plain ones, then buckets, then the big. The chief never. */
const light = (foe: Foe, hearts: number) => foe.kind !== 'trum' && (foe.kind === 'to' ? hearts > 2 : foe.kind === 'xo' || foe.kind === 'toc' ? hearts > 1 : true)

/** Back to where its way begins. */
function sendBack(foe: Foe) {
  const way = ways[foe.way]
  foe.goal = -1
  foe.trail = null
  foe.x = way[0].x + foe.side
  foe.z = way[0].z
  foe.leg = 1
  foe.best = Infinity
  foe.stuck = foe.bite = 0
}

function trap(g: Guard, kind: Trap['kind'], x: number, z: number, wide: number, left: number, hits: number) {
  let into = g.traps[0]
  for (let i = 0; i < g.traps.length; i++) if (!g.traps[i].on) { into = g.traps[i]; break }
  into.on = true
  into.kind = kind
  into.x = x
  into.z = z
  into.wide = wide
  into.left = left
  into.hits = hits
}
/** A spot on the way of the zombie nearest to a friend, a step ahead of it. */
function ahead(foe: Foe, step: number) {
  const way = foe.trail ?? ways[foe.way], turn = way[Math.min(foe.leg, way.length - 1)]
  const d = far(foe.x, foe.z, turn.x, turn.z) || 1, k = Math.min(1, step / d)
  spotX = foe.x + (turn.x - foe.x) * k
  spotZ = foe.z + (turn.z - foe.z) * k
}
let spotX = 0, spotZ = 0

/** The nearest person on their feet inside a circle who can use a gift: hurt, not running yet, or without a shield. One gift helps one. */
function inNeed(g: Guard, x: number, z: number, wide: number, what: 'power' | 'fast' | 'shield'): Me | null {
  let found: Me | null = null, best = wide
  for (let i = 0; i < g.people.length; i++) {
    const me = g.people[i], d = far(x, z, me.x, me.z)
    if (me.down || !me.here || me.gone || d > best) continue
    // Alone, whoever runs already runs on for longer.
    if (what === 'power' ? me.power >= fullPower : what === 'shield' ? me.shield > 0 : me.fast > 0 && g.people.length > 1) continue
    best = d
    found = me
  }
  return found
}

/** The nearest other friend that throws, burns or stinks. */
function copied(g: Guard, post: Post): Post | null {
  let found: Post | null = null, best = 6
  for (let i = 0; i < g.posts.length; i++) {
    const other = g.posts[i]
    if (other === post || !other.on || other.id === 'sen' || other.id === 'ghost:nhai') continue
    const d = far(post.x, post.z, other.x, other.z)
    if (d >= best) continue
    best = d
    found = other
  }
  return found
}

/** Those that run at the zombies: how close about them their blow lands. */
const rushes: Partial<Record<string, number>> = {
  'animal:voi': 3, 'animal:vang': 3, 'animal:sutu': 4, 'animal:hama': 3, 'animal:honghac': 2, 'animal:casau': 2.5, 'animal:khi': 2.5, 'animal:ho': 2, 'animal:nai': 2.5,
  'animal:gautrang': 6, 'animal:denui': 2.5, 'animal:gaunau': 2.5, 'animal:gaudo': 3.5, 'animal:hotrang': 2, 'animal:chuottui': 2.5, 'animal:rongdat': 3.5, 'animal:ruadat': 3,
  'animal:baotuyet': 2.5, 'ghost:phong': 3, 'ghost:chui': 2.5, 'ghost:non': 3.5, 'ghost:gieng': 3, 'ghost:domdom': 4, 'ghost:ruoc': 3,
  // These run a whole line, catching whoever is in the way.
  'animal:tegiac': 1.3, 'animal:gautruc': 1.3, 'animal:canhcut': 1.3, 'ghost:trang': 1.3, 'ghost:do': 2.5,
}
const lines: Partial<Record<string, boolean>> = { 'animal:tegiac': true, 'animal:gautruc': true, 'animal:canhcut': true, 'ghost:trang': true, 'ghost:do': true }
/** Those of them that go for whoever is farthest from the gate, and for the one with most left in it. */
const farthest: Partial<Record<string, boolean>> = { 'animal:ho': true, 'animal:baotuyet': true, 'ghost:trang': true }
const heaviest: Partial<Record<string, boolean>> = { 'animal:gaunau': true }
const rushFast = 12

/** Picks whom to run at and sets off. */
function setOff(g: Guard, post: Post, wide: number): boolean {
  let foe: Foe | null = null
  if (farthest[post.id]) for (let i = 0; i < g.foes.length; i++) { const f = g.foes[i]; if (alive(f) && far(post.x, post.z, f.x, f.z) <= wide && (!foe || f.far > foe.far)) foe = f }
  else foe = heaviest[post.id] ? biggest(g, post.x, post.z, wide) : near(g, post.x, post.z, wide)
  taken = 0
  if (!foe) return false
  const d = far(post.x, post.z, foe.x, foe.z) || 1
  // A line runs on past whom it is aimed at; a blow stops a step short.
  const k = lines[post.id] ? (d + 3) / d : Math.max(0, d - 0.9) / d
  post.tx = post.x + (foe.x - post.x) * k
  post.tz = post.z + (foe.z - post.z) * k
  post.aimX = foe.x
  post.aimZ = foe.z
  post.go = 1
  post.met = 0
  return true
}

/** Whom a line has just run into. */
function runInto(g: Guard, post: Post) {
  const hearts = post.hearts, id = post.id
  for (let i = 0; i < g.foes.length; i++) {
    const f = g.foes[i]
    if (!alive(f) || post.met & 1 << i || far(post.x, post.z, f.x, f.z) > 1.3) continue
    post.met |= 1 << i
    if (id === 'animal:tegiac') { f.armor = 0; hurt(g, f, 1 + hearts) }
    else if (id === 'ghost:trang') hurt(g, f, hearts)
    else if (id === 'ghost:do') { f.back = 0.6 + hearts * 0.4; hurt(g, f, 0.5) }
    else { hurt(g, f, 1); shove(f, post.hx, post.hz, id === 'animal:canhcut' ? 0.5 + hearts * 0.5 : 0.6 + hearts * 0.3) }
  }
  if (id === 'animal:tegiac') for (let i = 0; i < g.nests.length; i++) if (g.nests[i] > 0 && !(post.met & 1 << 20)) { post.met |= 1 << 20; g.nests[i] = Math.max(0, g.nests[i] - hearts) }
}

/** On the way there or back. */
function travel(g: Guard, post: Post, dt: number) {
  const x = post.go === 1 ? post.tx : post.hx, z = post.go === 1 ? post.tz : post.hz, d = far(post.x, post.z, x, z), step = rushFast * dt
  if (d > step) {
    post.x += (x - post.x) / d * step
    post.z += (z - post.z) / d * step
    post.yaw = Math.atan2(post.x - x, post.z - z)
    if (post.go === 1 && lines[post.id]) runInto(g, post)
    return
  }
  post.x = x
  post.z = z
  if (post.go === 2) { post.go = 0; return }
  post.go = 3
  if (lines[post.id]) runInto(g, post)
  else act(g, post)
  post.act = 0
  post.go = 2
}

/** One go of a friend. Says whether there was anything to do, so that it rests only then. */
export function act(g: Guard, post: Post): boolean {
  const hearts = post.hearts, x = post.x, z = post.z, id = post.id
  taken = 0
  // On arrival the blow lands round where it stands now.
  const arrived = post.go === 3, wide = arrived ? rushes[id]! : reachNow(g, id, hearts)
  if (!arrived && rushes[id]) return setOff(g, post, reachNow(g, id, hearts))
  // Those that look after friends, the player or the fight itself.
  if (id === 'plant:acacia' || id === 'plant:co') {
    let left = id === 'plant:acacia' ? hearts * 2 : hearts === 3 ? 4 : hearts, did = false
    for (let i = 0; i < g.posts.length && left > 0; i++) {
      const other = g.posts[i]
      if (!other.on || other === post || far(x, z, other.x, other.z) > wide) continue
      // The shade keeps bites off; the grass keeps a friend from being seen.
      if (id === 'plant:acacia') { other.safe = 3; other.hits = 0; other.asleep = false }
      else other.hidden = 3
      left--
      did = true
    }
    return did
  }
  if (id === 'plant:baobab') {
    post.stored += 25
    if (post.stored >= 50 * hearts) {
      for (let n = post.stored * 2 / 25; n > 0; n--) dropAt(g, x + (n % 3 - 1) * 0.6, z + 0.6)
      post.stored = 0
    }
    return true
  }
  if (id === 'plant:anhdao') {
    let left = hearts === 3 ? 4 : hearts, did = false
    for (let i = 0; i < g.posts.length && left > 0; i++) {
      const other = g.posts[i]
      if (!other.on || other === post || other.wait <= 0.2 || far(x, z, other.x, other.z) > wide) continue
      other.wait *= 0.5
      left--
      did = true
    }
    return did
  }
  if (id === 'animal:huou') {
    // Its long neck comes down on the farthest it can reach.
    let back: Foe | null = null
    for (let i = 0; i < g.foes.length; i++) { const f = g.foes[i]; if (alive(f) && far(x, z, f.x, f.z) <= wide && (!back || far(x, z, f.x, f.z) > far(x, z, back.x, back.z))) back = f }
    if (!back) return false
    hurt(g, back, hearts)
    post.aimX = back.x
    post.aimZ = back.z
    return true
  }
  if (id === 'animal:haicau') {
    if (!near(g, x, z, 12)) return false
    g.cheer = 3 + hearts * 2
    return true
  }
  if (id === 'ghost:nhang') {
    let left = hearts === 3 ? g.posts.length : hearts === 2 ? 3 : 1, did = false
    for (let i = 0; i < g.posts.length && left > 0; i++) {
      const other = g.posts[i]
      if (!other.on || !other.hits) continue
      other.hits = 0
      other.asleep = false
      left--
      did = true
    }
    return did
  }
  if (id === 'animal:saola') {
    const me = inNeed(g, x, z, wide, 'power')
    if (!me) return false
    me.power = Math.min(fullPower, me.power + (hearts === 3 ? 2 : 1))
    return true
  }
  if (id === 'animal:dadieu') {
    const me = inNeed(g, x, z, wide, 'fast')
    if (!me) return false
    me.fast = 3 + hearts * 2
    return true
  }
  if (id === 'animal:tete') {
    const me = post.used >= hearts ? null : inNeed(g, x, z, wide, 'shield')
    if (!me) return false
    post.used++
    me.shield = 1
    for (let f = near(g, me.x, me.z, 2.5); f; f = near(g, me.x, me.z, 2.5)) shove(f, me.x, me.z, 2)
    return true
  }
  if (id === 'ghost:den') {
    let did = false
    for (let i = 0; i < g.areas.length && post.used < hearts; i++) {
      // What has fallen stays lost: it only mends a place that is being bitten.
      if (g.areas[i].hold <= 0 || g.areas[i].hold > g.tough / 2 || far(x, z, areas[i].lamp.x, areas[i].lamp.z) > 12) continue
      g.areas[i].hold = g.tough
      post.used++
      g.news |= news.relit
      did = true
    }
    const f = near(g, x, z, 3)
    if (!f) return did
    ringOfFire(g, post)
    post.aimX = f.x
    post.aimZ = f.z
    return true
  }
  if (id === 'animal:heovoi') {
    for (let n = 0; n < hearts; n++) dropAt(g, x + (n - (hearts - 1) / 2) * 0.7, z + 0.7)
    return true
  }
  // A lookout is felt elsewhere: where the next rush comes from.
  if (id === 'animal:cay') return false
  // What the buffalo has ploughed takes less to plant on, and is heavy going.
  if (id === 'animal:trau') {
    let did = false
    for (let f = near(g, x, z, wide); f; f = near(g, x, z, wide)) { f.slow = 2; did = true }
    return did
  }
  if (id === 'ghost:nhai') {
    const other = post.used < hearts ? copied(g, post) : null
    if (!other || other.act > 0.3 || other.copiedAt === g.turn * 100 + post.used) return false
    other.copiedAt = g.turn * 100 + post.used
    other.wait = 0
    post.used++
    return true
  }
  if (id === 'animal:ruadat') {
    // It brings whoever stands by it up to the fight on its back; they walk home with it.
    let left: number = hearts
    for (let i = 0; i < g.posts.length && left > 0; i++) {
      const other = g.posts[i]
      if (!other.on || other === post || other.go || far(post.hx, post.hz, other.hx, other.hz) > 3) continue
      other.tx = x + (left % 2 ? 1.2 : -1.2)
      other.tz = z
      other.go = 1
      left--
    }
    for (let f = near(g, x, z, wide); f; f = near(g, x, z, wide)) { hurt(g, f, 1); shove(f, x, z, 1) }
    return true
  }
  // All the rest act on the zombies.
  const first = near(g, x, z, wide)
  if (!first) return false
  taken = 0
  if (id === 'animal:cuu' || id === 'ghost:em') {
    if (id === 'ghost:em' && post.used++ >= 1) return false
    for (let f = near(g, x, z, wide); f; f = near(g, x, z, wide)) f.still = id === 'ghost:em' ? (hearts === 3 ? 10 : 3 + hearts * 2) : 1 + hearts * 2
  } else if (id === 'animal:cong') {
    // They come to gaze, and bite nobody while they do.
    for (let f = near(g, x, z, wide); f; f = near(g, x, z, wide)) { f.lure = 1 + hearts * 2; f.lureX = x; f.lureZ = z }
  } else if (id === 'ghost:giay') {
    for (let n = 0; n < hearts; n++) {
      const f = near(g, x, z, wide)
      if (!f) break
      ahead(f, 2)
      trap(g, 'decoy', spotX + (n % 2 ? 1 : -1), spotZ, 5, 6, 0)
    }
  } else if (id === 'animal:ruabien') {
    for (let n = 0; n < hearts; n++) {
      const f = near(g, x, z, wide)
      if (!f) break
      ahead(f, 1.6)
      trap(g, 'pit', spotX, spotZ, 0.7, 20, 1)
    }
  } else if (id === 'ghost:thay') {
    ahead(first, 1.8)
    trap(g, 'wall', spotX, spotZ, 0.8 + hearts * 0.5, 7, 0)
  } else if (id === 'animal:voi') {
    for (let f = near(g, x, z, wide); f; f = near(g, x, z, wide)) { shove(f, post.hx, post.hz, 1 + hearts); hurt(g, f, 0.5) }
  } else if (id === 'plant:bui') {
    for (let f = near(g, x, z, wide); f; f = near(g, x, z, wide)) { f.back = hearts === 3 ? 2 : 1; hurt(g, f, 0.5) }
  } else if (id === 'animal:vang') {
    // They turn round and follow the stripes home.
    for (let n = hearts * 2; n > 0; n--) { const f = near(g, x, z, wide); if (!f) break; f.lure = 2.5; f.lureX = post.hx; f.lureZ = post.hz }
  } else if (id === 'animal:sutu') {
    for (let f = near(g, x, z, wide); f; f = near(g, x, z, wide)) f.back = 2.5
  } else if (id === 'ghost:dinh') {
    // It waits as a thing lying about, and bursts out at whoever comes close.
    hurt(g, first, 1 + hearts)
  } else if (id === 'plant:lau') {
    const way = nearestWay(g, x, z)
    let left: number = hearts
    for (let f = near(g, x, z, wide); f && left > 0; f = near(g, x, z, wide)) {
      if (f.way === way) continue
      f.way = way
      f.goal = -1
      f.trail = null
      f.x = x + (ways[way][0].x > x ? 1 : -1)
      f.z = z
      f.leg = legAt(way, z)
      f.side = 0
      f.best = Infinity
      left--
    }
    if (left === hearts) return false
  } else if (id === 'plant:duoc') {
    first.still = 2 + hearts * 2
  } else if (id === 'plant:mo') {
    for (let n = 0; n < hearts; n++) { const f = near(g, x, z, wide); if (!f) break; f.still = f.hung = 5; hurt(g, f, 1) }
  } else if (id === 'plant:duongxi') {
    for (let f = near(g, x, z, wide); f; f = near(g, x, z, wide)) if (light(f, hearts)) { sendBack(f); return true }
    return false
  } else if (id === 'plant:hoa') {
    first.sting = 1 + hearts * 2
  } else if (id === 'plant:oaihuong') {
    for (let n = hearts * 2; n > 0; n--) { const f = near(g, x, z, wide); if (!f) break; f.calm = 8 }
  } else if (id === 'plant:xrong') {
    for (let f = near(g, x, z, wide); f; f = near(g, x, z, wide)) hurt(g, f, 0.5 + hearts * 0.5)
  } else if (id === 'plant:rung' || id === 'plant:tre') {
    for (let f = near(g, x, z, wide); f; f = near(g, x, z, wide)) f.held = 0.8
  } else if (id === 'plant:nam') {
    for (let f = near(g, x, z, wide); f; f = near(g, x, z, wide)) { f.glow = 3; hurt(g, f, 0.4) }
  } else if (id === 'plant:thong') {
    for (let n = 1 + hearts; n > 0; n--) { const f = near(g, x, z, wide); if (!f) break; hurt(g, f, 1) }
  } else if (id === 'plant:dua') {
    for (let n = hearts === 1 ? 3 : hearts === 2 ? 5 : g.foes.length; n > 0; n--) {
      const f = near(g, x, z, wide)
      if (!f) break
      hurt(g, f, 1)
      shove(f, x, z, 1.2)
      f.still = Math.max(f.still, 0.8)
    }
  } else if (id === 'plant:chay') {
    // It only goes off once it has been bitten.
    if (!post.hits) return false
    for (let f = near(g, x, z, wide + hearts); f; f = near(g, x, z, wide + hearts)) { hurt(g, f, hearts * 2); shove(f, x, z, 2) }
    post.hits = 0
    post.asleep = false
    post.wait = 8
  } else if (id === 'animal:nai') {
    for (let n = 0; n < hearts; n++) { const f = near(g, x, z, wide); if (!f) break; shove(f, x, z, 5); hurt(g, f, 1) }
  } else if (id === 'animal:hama') {
    for (let n = 0; n < hearts; n++) {
      const gulped = near(g, x, z, wide)
      if (!gulped) break
      const target = near(g, gulped.x, gulped.z, 20)
      if (target) {
        gulped.x = target.x + 0.3
        gulped.z = target.z
        gulped.leg = target.leg
        gulped.way = target.way
        gulped.goal = target.goal
        gulped.trail = target.trail
        hurt(g, target, 2)
        shove(target, x, z, 1.5)
      }
      hurt(g, gulped, 2)
    }
  } else if (id === 'animal:casau') {
    for (let f = near(g, x, z, wide); f; f = near(g, x, z, wide)) if (light(f, hearts)) { f.armor = 0; f.hp = 0; return true }
    return false
  } else if (id === 'animal:khi') {
    let left: number = hearts
    for (let f = near(g, x, z, wide); f && left > 0; f = near(g, x, z, wide)) if (f.armor > 0) { f.armor = 0; left-- }
    if (left === hearts) return false
  } else if (id === 'animal:ho') {
    if (light(first, hearts)) { first.armor = 0; first.hp = 0 }
    else hurt(g, first, 4)
  } else if (id === 'animal:gautrang') {
    // Snowballs: whoever is hit goes slow.
    for (let n = 0; n < hearts; n++) { const f = near(g, x, z, wide); if (!f) break; f.slow = 4; hurt(g, f, 1.5) }
  } else if (id === 'animal:gaunau') {
    // Over its shoulder and back to where it came from.
    if (light(first, hearts)) sendBack(first)
    else hurt(g, first, 3)
  } else if (id === 'animal:denui') {
    for (let n = 0; n < hearts; n++) { const f = near(g, x, z, wide); if (!f) break; hurt(g, f, 2); f.hung = 0.6; shove(f, x, z, 2) }
  } else if (id === 'animal:lacda') {
    for (let n = hearts * 2 - 1; n > 0; n--) { const f = near(g, x, z, wide); if (!f) break; f.miss = 2 }
  } else if (id === 'animal:vooc') {
    let f: Foe | null = null
    for (let i = 0; i < g.people.length && !f; i++) if (g.people[i].here && !g.people[i].gone) f = near(g, g.people[i].x, g.people[i].z, wide)
    if (!f) return false
    hurt(g, f, hearts)
  } else if (id === 'animal:gaudo') {
    for (let n = hearts * 2; n > 0; n--) { const f = near(g, x, z, wide); if (!f) break; hurt(g, f, 0.5); dropAt(g, f.x, f.z) }
  } else if (id === 'animal:hotrang') {
    // Three pounces and more: it lands on each in turn.
    for (let n = 2 + hearts, f: Foe | null = first; n > 0 && f; n--) { hurt(g, f, 2); taken |= 1 << g.foes.indexOf(f); post.x = f.x; post.z = f.z; f = near(g, f.x, f.z, 3) }
  } else if (id === 'animal:honghac') {
    post.punch = 1 + hearts
  } else if (id === 'animal:chuottui') {
    post.punch = 1 + hearts * 2
  } else if (id === 'animal:rongdat') {
    for (let f = near(g, x, z, wide); f; f = near(g, x, z, wide)) { hurt(g, f, 2); shove(f, x, z, 1.5) }
  } else if (id === 'animal:okapi') {
    g.hidden = 2 + hearts * 2
  } else if (id === 'animal:baotuyet') {
    if (post.used >= hearts) return false
    for (let f = near(g, x, z, wide); f; f = near(g, x, z, wide)) if (f.kind !== 'trum') { f.armor = 0; f.hp = 0; post.used++; return true }
    return false
  } else if (id === 'ghost:phong') {
    // Up tall, then its head comes down along a row of them.
    for (let n = 0; n < hearts; n++) { const f = near(g, x, z, wide); if (!f) break; hurt(g, f, 2); f.mark = true }
  } else if (id === 'ghost:luoi') {
    let did = 0
    for (let f = near(g, x, z, wide); f && did < hearts; f = near(g, x, z, wide)) {
      if (far(x, z, f.x, f.z) < 3) continue
      f.x = x + 1.5
      f.z = z
      f.best = Infinity
      did++
    }
    return did > 0
  } else if (id === 'ghost:chui') {
    for (let n = 0; n < hearts; n++) { const f = near(g, x, z, wide); if (!f) break; hurt(g, f, 2); f.hung = 0.6; shove(f, x, z, 1.5) }
  } else if (id === 'ghost:non') {
    for (let f = near(g, x, z, wide); f; f = near(g, x, z, wide)) hurt(g, f, 1 + hearts)
  } else if (id === 'ghost:gieng') {
    // It springs on them and drags them back down the way.
    for (let n = 0; n < hearts; n++) { const f = near(g, x, z, wide); if (!f) break; f.back = 1.5; hurt(g, f, 1) }
  } else if (id === 'ghost:chuong') {
    for (let f = near(g, x, z, wide); f; f = near(g, x, z, wide)) hurt(g, f, 0.5 + hearts * 0.5)
  } else if (id === 'ghost:ruoc') {
    // The procession: every lantern knocks whoever it passes.
    for (let f = near(g, x, z, wide); f; f = near(g, x, z, wide)) { hurt(g, f, hearts); shove(f, x, z, 1) }
  } else if (id === 'ghost:domdom') {
    for (let n = hearts + 1; n > 0; n--) { const f = near(g, x, z, wide); if (!f) break; f.glow = 4; f.sting = 3 }
  } else if (id === 'ghost:bong') {
    // It strikes when a player strikes.
    let struck = false
    for (let i = 0; i < g.people.length; i++) if (g.people[i].swing <= 0.3) struck = true
    if (!struck) return false
    for (let f = near(g, x, z, wide); f; f = near(g, x, z, wide)) { hurt(g, f, 1); shove(f, x, z, 0.8) }
  } else return false
  post.aimX = first.x
  post.aimZ = first.z
  return true
}

function nearestWay(g: Guard, x: number, z: number) {
  let found = 0, best = Infinity
  for (let w = 0; w < ways.length; w++) if (g.level.free || wayOpen(g, w)) for (let i = 0; i < ways[w].length; i++) {
    const d = far(x, z, ways[w][i].x, ways[w][i].z)
    if (d >= best) continue
    best = d
    found = w
  }
  return found
}
/** The turn of a way that comes after a place on the way to the gate. */
function legAt(way: number, z: number) {
  const list = ways[way], down = list[list.length - 1].z > list[0].z
  for (let i = 1; i < list.length; i++) if (down ? list[i].z > z : list[i].z < z) return i
  return list.length - 1
}

/** What lasts between two goes: timers on friends, traps on the ground, stings, and the kangaroo's fists. */
export function linger(g: Guard, dt: number) {
  g.cheer = Math.max(0, g.cheer - dt)
  g.hidden = Math.max(0, g.hidden - dt)
  for (let i = 0; i < g.people.length; i++) g.people[i].fast = Math.max(0, g.people[i].fast - dt)
  for (let i = 0; i < g.posts.length; i++) {
    const post = g.posts[i]
    if (!post.on) continue
    if (post.go) travel(g, post, dt)
    post.safe = Math.max(0, post.safe - dt)
    post.hidden = Math.max(0, post.hidden - dt)
    post.fartherFor = Math.max(0, post.fartherFor - dt)
    if (!post.fartherFor) post.farther = 0
    if (post.punch <= 0 || post.go === 1 || dozes(g, post)) continue
    post.swung -= dt
    if (post.swung > 0) continue
    post.swung = 0.25
    post.punch--
    taken = 0
    const foe = near(g, post.x, post.z, reachNow(g, post.id, post.hearts))
    if (foe) { hurt(g, foe, 1); post.act = 0 }
  }
  for (let i = 0; i < g.traps.length; i++) {
    const t = g.traps[i]
    if (!t.on) continue
    t.left -= dt
    if (t.left <= 0) { t.on = false; continue }
    for (let k = 0; k < g.foes.length && t.on; k++) {
      const foe = g.foes[k]
      if (!alive(foe) || far(t.x, t.z, foe.x, foe.z) > t.wide) continue
      if (t.kind === 'wall') foe.held = 0.2
      else if (t.kind === 'decoy') { foe.lure = 0.3; foe.lureX = t.x; foe.lureZ = t.z }
      else { hurt(g, foe, 4); foe.slow = 3; if (--t.hits <= 0) t.on = false }
    }
  }
  for (let k = 0; k < g.foes.length; k++) {
    const foe = g.foes[k]
    if (!alive(foe)) continue
    if (foe.sting > 0) { foe.sting = Math.max(0, foe.sting - dt); foe.hp -= dt * 0.6 }
    foe.dance = Math.max(0, foe.dance - dt)
    foe.hung = Math.max(0, foe.hung - dt)
    foe.glow = Math.max(0, foe.glow - dt)
    foe.slow = Math.max(0, foe.slow - dt)
    foe.calm = Math.max(0, foe.calm - dt)
    foe.held = Math.max(0, foe.held - dt)
    if (foe.ridden > 0) {
      foe.ridden = Math.max(0, foe.ridden - dt)
      // Whoever it is driven into is hurt by it.
      for (let i = 0; i < g.foes.length; i++) if (i !== k && alive(g.foes[i]) && far(foe.x, foe.z, g.foes[i].x, g.foes[i].z) < 1) g.foes[i].hp -= dt
    }
  }
}
