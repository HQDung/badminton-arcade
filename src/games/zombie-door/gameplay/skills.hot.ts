// What the friends beyond the six park plants do, each something of its own.
// Runs every frame, so nothing here may allocate.
import { areas, bedSide, ways } from '../../../otherSide'
import { downFor, fullPower, lampHold, news, reachNow, type Foe, type Guard, type Post, type Trap } from './guard'
import { dropAt, hurt, shove, dozes } from './guard.hot'

const far = (ax: number, az: number, bx: number, bz: number) => Math.sqrt((bx - ax) * (bx - ax) + (bz - az) * (bz - az))
const alive = (foe: Foe) => foe.on && foe.hp > 0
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
  const turn = ways[foe.way][Math.min(foe.leg, ways[foe.way].length - 1)]
  const d = far(foe.x, foe.z, turn.x, turn.z) || 1, k = Math.min(1, step / d)
  spotX = foe.x + (turn.x - foe.x) * k
  spotZ = foe.z + (turn.z - foe.z) * k
}
let spotX = 0, spotZ = 0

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

/** One go of a friend. Says whether there was anything to do, so that it rests only then. */
export function act(g: Guard, post: Post): boolean {
  const hearts = post.hearts, wide = reachNow(g, post.id, hearts), x = post.x, z = post.z
  taken = 0
  const id = post.id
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
  if (id === 'plant:anhdao' || id === 'ghost:ruoc') {
    let left = id === 'ghost:ruoc' ? hearts : hearts === 3 ? 4 : hearts, did = false
    for (let i = 0; i < g.posts.length && left > 0; i++) {
      const other = g.posts[i]
      if (!other.on || other === post || other.id === 'ghost:ruoc' || other.wait <= 0.2 || far(x, z, other.x, other.z) > wide) continue
      // The blossom wind hurries the next fruit; the lantern march has it now.
      other.wait = id === 'ghost:ruoc' ? 0 : other.wait * 0.5
      left--
      did = true
    }
    return did
  }
  if (id === 'animal:huou') {
    let did = false
    for (let i = 0; i < g.posts.length; i++) {
      const other = g.posts[i]
      if (!other.on || other === post || far(x, z, other.x, other.z) > wide) continue
      other.farther = hearts
      other.fartherFor = 3
      did = true
    }
    return did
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
    if (g.me.down || g.me.power >= fullPower || far(x, z, g.me.x, g.me.z) > wide) return false
    g.me.power = Math.min(fullPower, g.me.power + (hearts === 3 ? 2 : 1))
    return true
  }
  if (id === 'animal:dadieu') {
    if (g.me.down || far(x, z, g.me.x, g.me.z) > wide) return false
    g.me.fast = 3 + hearts * 2
    return true
  }
  if (id === 'animal:tete') {
    if (post.used >= hearts || g.me.shield > 0 || g.me.down || far(x, z, g.me.x, g.me.z) > wide) return false
    post.used++
    g.me.shield = 1
    return true
  }
  if (id === 'ghost:chui') {
    if (post.used >= hearts || g.me.down <= 0.3 || g.me.down > downFor) return false
    post.used++
    g.me.down = 0.2
    g.me.x = bedSide.x
    g.me.z = bedSide.z
    return true
  }
  if (id === 'ghost:den') {
    if (post.used >= hearts) return false
    for (let i = 0; i < g.areas.length; i++) {
      if (g.areas[i].hold > 0 || far(x, z, areas[i].lamp.x, areas[i].lamp.z) > wide) continue
      g.areas[i].hold = lampHold
      post.used++
      g.news |= news.relit
      return true
    }
    return false
  }
  if (id === 'ghost:chuong') {
    if (g.delay >= 5 + hearts * 5) return false
    g.delay = 5 + hearts * 5
    return true
  }
  if (id === 'animal:heovoi') {
    for (let n = 0; n < hearts; n++) dropAt(g, x + (n - (hearts - 1) / 2) * 0.7, z + 0.7)
    return true
  }
  // A lookout and a ploughman are felt elsewhere: where the next wave comes from, and what planting takes.
  if (id === 'animal:cay' || id === 'animal:trau') return false
  if (id === 'ghost:do') {
    if (post.used >= hearts) return false
    const foe = near(g, x, z, 200)
    if (!foe) return false
    // Whoever has nobody in reach is ferried to where they are coming.
    for (let i = 0; i < g.posts.length; i++) {
      const other = g.posts[i]
      if (!other.on || other === post || other.id === 'sen' || far(x, z, other.x, other.z) > wide) continue
      taken = 0
      if (near(g, other.x, other.z, reachNow(g, other.id, other.hearts))) continue
      ahead(foe, 3)
      other.x = spotX + 1.4
      other.z = spotZ
      post.used++
      return true
    }
    return false
  }
  if (id === 'ghost:nhai') {
    const other = post.used < hearts ? copied(g, post) : null
    if (!other || other.act > 0.3 || other.copiedAt === g.wave * 100 + post.used) return false
    other.copiedAt = g.wave * 100 + post.used
    other.wait = 0
    post.used++
    return true
  }
  if (id === 'animal:ruadat') {
    const foe = near(g, x, z, 14)
    if (!foe || far(x, z, foe.x, foe.z) < 3) return false
    const d = far(x, z, foe.x, foe.z), sx = (foe.x - x) / d * 1.2, sz = (foe.z - z) / d * 1.2
    let left = hearts
    for (let i = 0; i < g.posts.length && left > 0; i++) {
      const other = g.posts[i]
      if (!other.on || other === post || far(x, z, other.x, other.z) > 2.5) continue
      other.x += sx
      other.z += sz
      left--
    }
    post.x += sx
    post.z += sz
    return true
  }
  // All the rest act on the zombies.
  const first = near(g, x, z, wide)
  if (!first) return false
  taken = 0
  if (id === 'animal:cuu' || id === 'ghost:em') {
    if (id === 'ghost:em' && post.used++ >= 1) return false
    for (let f = near(g, x, z, wide); f; f = near(g, x, z, wide)) f.still = id === 'ghost:em' ? (hearts === 3 ? 10 : 3 + hearts * 2) : 1 + hearts * 2
  } else if (id === 'animal:honghac') {
    for (let f = near(g, x, z, wide); f; f = near(g, x, z, wide)) f.still = f.dance = 2 + hearts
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
  } else if (id === 'animal:canhcut') {
    ahead(first, 2)
    trap(g, 'ice', spotX, spotZ, 0.8 + hearts * 0.6, 8, 0)
  } else if (id === 'animal:ruabien') {
    for (let n = 0; n < hearts; n++) {
      const f = near(g, x, z, wide)
      if (!f) break
      ahead(f, 1.6)
      trap(g, 'pit', spotX, spotZ, 0.7, 20, 1)
    }
  } else if (id === 'animal:gautruc' || id === 'ghost:thay') {
    ahead(first, 1.8)
    trap(g, 'wall', spotX, spotZ, id === 'ghost:thay' ? 0.8 + hearts * 0.5 : 1.4, id === 'ghost:thay' ? 7 : 2 + hearts * 3, 0)
  } else if (id === 'animal:voi') {
    for (let f = near(g, x, z, wide); f; f = near(g, x, z, wide)) { shove(f, x, z, 1 + hearts); hurt(g, f, 0.5) }
  } else if (id === 'plant:bui') {
    for (let f = near(g, x, z, wide); f; f = near(g, x, z, wide)) { f.back = hearts === 3 ? 2 : 1; hurt(g, f, 0.5) }
  } else if (id === 'animal:vang') {
    for (let n = hearts * 2; n > 0; n--) { const f = near(g, x, z, wide); if (!f) break; f.back = 3 }
  } else if (id === 'animal:sutu') {
    for (let f = near(g, x, z, wide); f; f = near(g, x, z, wide)) f.back = 2.5
  } else if (id === 'ghost:dinh') {
    first.back = 2 + hearts * 2
    first.ridden = first.back
  } else if (id === 'plant:lau') {
    const way = nearestWay(x, z)
    let left: number = hearts
    for (let f = near(g, x, z, wide); f && left > 0; f = near(g, x, z, wide)) {
      if (f.way === way) continue
      f.way = way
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
  } else if (id === 'animal:tegiac') {
    // Straight through everyone near the line to the first one.
    const d = far(x, z, first.x, first.z) || 1, dx = (first.x - x) / d, dz = (first.z - z) / d
    for (let i = 0; i < g.foes.length; i++) {
      const f = g.foes[i], along = (f.x - x) * dx + (f.z - z) * dz
      if (!alive(f) || along < 0 || along > wide || Math.abs((f.x - x) * dz - (f.z - z) * dx) > 1.2) continue
      f.armor = 0
      hurt(g, f, 1 + hearts)
    }
    for (let i = 0; i < g.nests.length; i++) if (g.nests[i] > 0) { g.nests[i] = Math.max(0, g.nests[i] - hearts); break }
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
    let back: Foe | null = null
    for (let i = 0; i < g.foes.length; i++) { const f = g.foes[i]; if (alive(f) && far(x, z, f.x, f.z) <= wide && (!back || f.far > back.far)) back = f }
    if (!back) return false
    if (light(back, hearts)) { back.armor = 0; back.hp = 0 }
    else hurt(g, back, 4)
  } else if (id === 'animal:gautrang') {
    const f = biggest(g, x, z, wide)!
    f.still = f.ice = 1 + hearts * 2
    for (let other = near(g, f.x, f.z, 2.5); other; other = near(g, f.x, f.z, 2.5)) if (other !== f) other.slow = 1 + hearts * 2
  } else if (id === 'animal:gaunau') {
    const f = biggest(g, x, z, wide)!
    f.still = 3 + hearts * 2
    f.sting = 1 + hearts
  } else if (id === 'animal:denui') {
    for (let n = 0; n < hearts; n++) { const f = near(g, x, z, wide); if (!f) break; f.still = f.hung = 2; hurt(g, f, 2) }
  } else if (id === 'animal:lacda') {
    for (let n = hearts * 2 - 1; n > 0; n--) { const f = near(g, x, z, wide); if (!f) break; f.miss = 2 }
  } else if (id === 'animal:vooc') {
    const f = near(g, g.me.x, g.me.z, wide)
    if (!f) return false
    hurt(g, f, hearts)
  } else if (id === 'animal:gaudo') {
    for (let n = hearts * 2; n > 0; n--) { const f = near(g, x, z, wide); if (!f) break; f.still = f.dance = 2; dropAt(g, f.x, f.z) }
  } else if (id === 'animal:hotrang') {
    for (let n = 2 + hearts, f: Foe | null = first; n > 0 && f; n--) { hurt(g, f, 2); taken |= 1 << g.foes.indexOf(f); f = near(g, f.x, f.z, 3) }
  } else if (id === 'animal:chuottui') {
    post.punch = 1 + hearts * 2
  } else if (id === 'animal:rongdat') {
    for (let f = near(g, x, z, wide); f; f = near(g, x, z, wide)) { hurt(g, f, 2); f.still = Math.max(f.still, 1.5) }
  } else if (id === 'animal:okapi') {
    g.hidden = 2 + hearts * 2
  } else if (id === 'animal:baotuyet') {
    if (post.used >= hearts) return false
    for (let f = near(g, x, z, wide); f; f = near(g, x, z, wide)) if (f.kind !== 'trum') { f.armor = 0; f.hp = 0; post.used++; return true }
    return false
  } else if (id === 'ghost:phong') {
    for (let n = 0; n < hearts; n++) { const f = near(g, x, z, wide); if (!f) break; f.mark = true; f.still = Math.max(f.still, 0.6) }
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
  } else if (id === 'ghost:non') {
    for (let f = near(g, x, z, wide); f; f = near(g, x, z, wide)) {
      f.still = 1 + hearts
      hurt(g, f, 1)
    }
  } else if (id === 'ghost:gieng') {
    for (let f = near(g, x, z, wide); f; f = near(g, x, z, wide)) f.slow = 1 + hearts * 2
  } else if (id === 'ghost:domdom') {
    for (let n = 0; n < hearts; n++) { const f = near(g, x, z, wide); if (!f) break; f.glow = 4 }
  } else if (id === 'ghost:trang') {
    let back: Foe | null = null
    for (let i = 0; i < g.foes.length; i++) { const f = g.foes[i]; if (alive(f) && (!back || f.far > back.far)) back = f }
    if (!back) return false
    hurt(g, back, hearts)
  } else if (id === 'ghost:bong') {
    // It strikes when the player strikes.
    if (g.me.swing > 0.3) return false
    for (let f = near(g, x, z, wide); f; f = near(g, x, z, wide)) { hurt(g, f, 1); shove(f, x, z, 0.8) }
  } else return false
  post.aimX = first.x
  post.aimZ = first.z
  return true
}

function nearestWay(x: number, z: number) {
  let found = 0, best = Infinity
  for (let w = 0; w < ways.length; w++) for (let i = 0; i < ways[w].length; i++) {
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
  g.me.fast = Math.max(0, g.me.fast - dt)
  for (let i = 0; i < g.posts.length; i++) {
    const post = g.posts[i]
    if (!post.on) continue
    post.safe = Math.max(0, post.safe - dt)
    post.hidden = Math.max(0, post.hidden - dt)
    post.fartherFor = Math.max(0, post.fartherFor - dt)
    if (!post.fartherFor) post.farther = 0
    if (post.punch <= 0 || dozes(g, post)) continue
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
      else if (t.kind === 'ice') { if (!(foe.slid & 1 << i)) { foe.slid |= 1 << i; foe.still = Math.max(foe.still, 1.5) } }
      else { hurt(g, foe, 4); foe.still = 2; if (--t.hits <= 0) t.on = false }
    }
  }
  for (let k = 0; k < g.foes.length; k++) {
    const foe = g.foes[k]
    if (!alive(foe)) continue
    if (foe.sting > 0) { foe.sting = Math.max(0, foe.sting - dt); foe.hp -= dt * 0.6 }
    foe.dance = Math.max(0, foe.dance - dt)
    foe.hung = Math.max(0, foe.hung - dt)
    foe.ice = Math.max(0, foe.ice - dt)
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
