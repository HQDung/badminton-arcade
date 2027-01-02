// Draws one moment of guarding the house: every moving thing is an instance in a layer
// made beforehand (guardArt.ts). Runs every frame, so nothing here may allocate.
import { climb, holes, warn } from '../gameplay/holes'
import { culmFalls, culmNear, culms, culmStands, gustNext, underCulm, upright } from '../gameplay/culms'
import { lanternLight, lanternNear, perchOf, treeLit, treeWarn } from '../gameplay/jungle'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import { headAt, zombieJoints } from '../../../doorShapes'
import type { FighterId } from '../../../friends'
import { areas, brothFlood, inWater, layouts, nestSpots, otherGate, otherGround, ways } from '../../../otherSide'
import { goesUnder, risesIn, brothLasts, armsLength, canStand, foeKinds, reachOf, restNow, openingHole, seenAt, swingHits, thickOf, placeOpen, rushesBegun, wayNow, wayOpen, type Foe, type FoeKind, type Guard, type Post } from '../gameplay/guard'
import { hitNow } from '../app/houseGuard.hot'
import { dozes } from '../gameplay/guard.hot'
import { armUp, film, leaderSize, sizeOf } from '../app/keyFilm.hot'
import { drawFilm, drawPieces } from './keyArt.hot'
import { drawBullets } from './shotArt.hot'

export type Layer = { mesh: Mesh; at: Float32Array; n: number; most: number }
import type { Role } from './fighterShapes'

export type PlantLayers = { plant: Layer; fruit: Layer | null; eyes: Layer | null; limbs?: readonly { role: Role; joint: readonly number[]; layer: Layer }[] }
export type ZombieLayers = { body: Layer; head: Layer; weed: Layer; armL: Layer; armR: Layer; legL: Layer; legR: Layer }
export type Bits = { x: Float32Array; y: Float32Array; z: Float32Array; vx: Float32Array; vy: Float32Array; vz: Float32Array; left: Float32Array; next: number; heavy: number; layer: Layer }
export type GuardArt = {
  'life plate': Layer; life: Layer; 'life low': Layer
  hat: Layer; bucket: Layer; pad: Layer; glowStone: Layer; nest: Layer; eyes: Layer
  all: Layer[]
  // What grows with the friends: how many of them there is room for, and how much of each layer every one takes.
  holds: number; crowd: { layer: Layer; per: number; extra: number }[]
  plants: Partial<Record<FighterId, PlantLayers>>; held: Partial<Record<FighterId, PlantLayers>>
  /** Asks for the shape of one who has none yet. */
  need: (id: FighterId) => void
  // What friends leave on the ground and put on a zombie, and the way the lookout points to.
  culm: Layer; 'culm foot': Layer; strip: Layer; 'strip lit': Layer; lantern: Layer; pool: Layer
  hole: Layer; 'hole lit': Layer; pit: Layer; wall: Layer; decoy: Layer; spot: Layer; warn: Layer
  zombies: Record<FoeKind, ZombieLayers>
  // What says where to stand guard, who is coming from where, and who is ready.
  route: Layer; beacon: Layer; dome: Layer; 'beacon hit': Layer; 'dome hit': Layer; motes: Layer; mark: Layer; pips: Layer; ready: Layer; dozing: Layer
  // Where a friend does well: the plot itself, and what points into it.
  plot: Layer; here: Layer
  /** Whose each guardian is, by seat: made once several play. */
  owners: Layer[]; tellApart: () => void
  drop: Layer; free: Layer; taken: Layer; zone: Layer; broth: Layer; cover: Layer; flame: Layer; puff: Layer; knot: Layer; shade: Layer
  /** The key of the gate: a piece of it, all of it, the light as they meet, the lock and its shackle, and what glitters. */
  piece: Layer; great: Layer; flash: Layer; lock: Layer; shackle: Layer; gold: Bits
  /** What a pistol shoots: one bullet; and the golden ones with their trail, the star at both ends and the wave on the ground. */
  bullet: Layer; comet: Layer; trail: Layer; burst: Layer; wave: Layer
  leaves: Bits; juice: Bits; sparks: Bits; dreams: Bits
  // What was seen last frame, to notice who has gone, what has landed and how far each has walked.
  was: Uint8Array; seenX: Float32Array; seenZ: Float32Array; walked: Float32Array; flying: Uint8Array
  time: number; reduced: boolean; swung: number; touring: boolean
  /** The moment of the film of a loss that was drawn last. */
  filmed: number
  /** Where the one who looks is: the pieces of the key turn to it. */
  eyeX: number; eyeZ: number
  // Leaves, juice and sparks still in the air.
  alive: number
}

const fruitSize = 0.55
const friendSize = 1
export const ringFlames = 22
export const innerFlames = 9

/** Turned by yaw, then pitch, then roll, evenly scaled. */
export function put(layer: Layer, x: number, y: number, z: number, yaw: number, pitch: number, roll: number, size: number) {
  if (layer.n >= layer.most) return
  const at = layer.at, i = layer.n++ * 16
  const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch), cr = Math.cos(roll), sr = Math.sin(roll)
  at[i] = (cy * cr + sy * sp * sr) * size
  at[i + 1] = cp * sr * size
  at[i + 2] = (-sy * cr + cy * sp * sr) * size
  at[i + 3] = 0
  at[i + 4] = (-cy * sr + sy * sp * cr) * size
  at[i + 5] = cp * cr * size
  at[i + 6] = (sy * sr + cy * sp * cr) * size
  at[i + 7] = 0
  at[i + 8] = sy * cp * size
  at[i + 9] = -sp * size
  at[i + 10] = cy * cp * size
  at[i + 11] = 0
  at[i + 12] = x
  at[i + 13] = y
  at[i + 14] = z
  at[i + 15] = 1
}

export function scatter(bits: Bits, x: number, y: number, z: number, count: number, wide: number, up: number, long: number) {
  for (let i = 0; i < count; i++) {
    const k = bits.next++ % bits.left.length, a = i * 2.39996 + bits.next, r = wide * (0.35 + 0.65 * ((i * 0.618) % 1))
    bits.x[k] = x
    bits.y[k] = y + ((i * 0.37) % 1) * 0.5
    bits.z[k] = z
    bits.vx[k] = Math.sin(a) * r
    bits.vy[k] = up * (0.6 + ((i * 0.77) % 1) * 0.8)
    bits.vz[k] = Math.cos(a) * r
    bits.left[k] = long
  }
}

function fly(art: GuardArt, bits: Bits, dt: number) {
  for (let k = 0; k < bits.left.length; k++) {
    if (bits.left[k] <= 0) continue
    bits.left[k] -= dt
    art.alive++
    bits.vy[k] -= bits.heavy * dt
    bits.x[k] += bits.vx[k] * dt
    bits.y[k] = Math.max(0.08, bits.y[k] + bits.vy[k] * dt)
    bits.z[k] += bits.vz[k] * dt
    put(bits.layer, bits.x[k], bits.y[k], bits.z[k], k + bits.left[k] * 5, bits.left[k] * 6, 0, Math.max(0.001, Math.min(1, bits.left[k] * 3)))
  }
}

function part(layer: Layer, joint: readonly number[], x: number, y: number, z: number, yaw: number, pitch: number, roll: number, size: number) {
  const c = Math.cos(yaw), s = Math.sin(yaw)
  put(layer, x + (joint[0] * c + joint[2] * s) * size, y + joint[1] * size, z + (joint[2] * c - joint[0] * s) * size, yaw, pitch, roll, size)
}

/** `film` is how far into the film of a loss it is, or -1; `lead` is how big the one is drawn who has the key then, or 0. */
function drawZombie(art: GuardArt, foe: Foe, i: number, thick: number, filmed: number, lead: number) {
  const layers = art.zombies[foe.kind], t = art.time + i * 1.7, still = foe.still > 0, biting = foe.bite > 0
  // A lurching walk: the steps keep pace with the ground.
  const walk = still || biting || foe.camp >= 0 && Math.abs(foe.x - foe.campX) + Math.abs(foe.z - foe.campZ) < 0.6 ? 0 : Math.sin(art.walked[i] * 3.4 + i), sway = art.reduced ? 0 : Math.sin(t * 1.9)
  const pop = foe.hurt < 0.16 ? 1 + 0.12 * (1 - foe.hurt / 0.16) : 1, size = lead || pop * sizeOf(foe, thick)
  const ground = otherGround(foe.x, foe.z), x = foe.x, z = foe.z, y = ground + Math.abs(walk) * 0.035 + (foe.hung > 0 ? 1.1 : 0) + foe.rise / climb * (foe.down ? 4.2 : -1.7), yaw = foe.yaw + Math.PI + walk * 0.05 + (foe.dance > 0 && !art.reduced ? art.time * 5 : 0)
  if (foe.mark || foe.glow > 0 || foe.sting > 0) put(art.spot, x, y + 2.15 * size, z, 0, 0, 0, 1)
  // Whoever holds a fallen place throws up its arms over it.
  const cheers = filmed >= 0 && filmed < film.flood && !lead, proud = cheers || foe.camp >= 0 && Math.abs(foe.x - foe.campX) + Math.abs(foe.z - foe.campZ) < 0.6 ? 0.9 + (art.reduced ? 0 : Math.sin(t * 5) * 0.25) : 0
  // The bite: both arms rise, then come down as it lands.
  const chew = biting ? Math.sin(Math.min(1, foe.bite / 0.5) * Math.PI) * 0.55 : 0, tilt = (foe.kind === 'nhanh' ? -0.34 : foe.kind === 'toc' ? -0.22 : -0.16) + sway * 0.04
  part(layers.body, zombieJoints.body, x, y, z, yaw, 0, 0, size)
  part(layers.head, zombieJoints.head, x, y, z, yaw + 0.1, 0.1 + chew * 0.4 + (still ? 0.3 : 0), tilt, size)
  if (foe.armor > 0) part(foe.kind === 'xo' ? art.bucket : art.hat, zombieJoints.head, x, y, z, yaw + 0.1, 0.1 + chew * 0.4, tilt, size)
  else if (foe.hp > foeKinds[foe.kind].hp * thick / 2) part(layers.weed, zombieJoints.weed, x, y, z, yaw + 0.1, 0.1 + chew * 0.4, tilt + sway * 0.05, size)
  part(layers.armL, zombieJoints.armL, x, y, z, yaw, still ? -2.3 : -1.15 + sway * 0.06 - chew - proud, 0, size)
  part(layers.armR, zombieJoints.armR, x, y, z, yaw, lead ? -armUp(size, filmed) : still ? -2.4 : -1.45 - sway * 0.06 - chew - proud, 0, size)
  part(layers.legL, zombieJoints.legL, x, y, z, yaw, -0.42 * walk, 0, size)
  part(layers.legR, zombieJoints.legR, x, y, z, yaw, 0.42 * walk, 0, size)
  put(art.shade, x, ground + 0.02, z, 0, 0, 0, 0.57 * size)
  if (still) for (let k = 0; k < 3; k++) put(art.puff, x + Math.sin(t * 2 + k * 2.1) * 0.42, ground + 2.05 + Math.sin(t * 3 + k) * 0.06, z + Math.cos(t * 2 + k * 2.1) * 0.42, 0, 0, 0, 0.8)
  if (foe.linked > 0) put(art.knot, x, ground + 1.05, z, yaw, 0, 0, 1)
}

function drawZombies(art: GuardArt, g: Guard, filmed: number) {
  for (let i = 0; i < g.foes.length; i++) {
    const foe = g.foes[i]
    if (foe.on && foe.hp > 0) {
      const x = foe.x - art.seenX[i], z = foe.z - art.seenZ[i]
      art.walked[i] = art.was[i] ? art.walked[i] + Math.min(0.2, Math.sqrt(x * x + z * z)) : 0
      art.was[i] = 1
      art.seenX[i] = foe.x
      art.seenZ[i] = foe.z
      if (foe.hurt === 0) scatter(art.juice, foe.x, 1.2, foe.z, 4, 1.4, 1.8, 0.5)
      // In the dark only the eyes show.
      if (filmed >= 0 || seenAt(g, foe.x, foe.z)) drawZombie(art, foe, i, thickOf(g.level), filmed, filmed >= 0 && i === g.through ? leaderSize(g, filmed) : 0)
      else put(art.eyes, foe.x, 1.72, foe.z, foe.yaw + Math.PI, 0, 0, 1)
    } else if (art.was[i]) {
      art.was[i] = 0
      // Whoever is beaten falls apart into leaves; whoever got through just walks out of sight.
      if (foe.hp <= 0) scatter(art.leaves, art.seenX[i], 0.7, art.seenZ[i], art.reduced ? 6 : 16, 1.9, 2.2, 0.95)
    }
  }
}

function drawPlant(layers: PlantLayers, id: FighterId, x: number, y: number, z: number, yaw: number, pitch: number, roll: number, size: number, bob: number) {
  put(layers.plant, x, y, z, yaw, pitch, roll, size)
  // Only the park's plants have a head of their own that moves.
  const head = headAt[id as keyof typeof headAt]
  if (!head || !layers.eyes) return
  // The head goes where the leaning stem takes it.
  const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch), cr = Math.cos(roll), sr = Math.sin(roll), up = (head.y + bob) * size, out = head.z * size
  const hx = x + (-cy * sr + sy * sp * cr) * up + sy * cp * out, hy = y + cp * cr * up - sp * out, hz = z + (sy * sr + cy * sp * cr) * up + cy * cp * out
  if (layers.fruit) put(layers.fruit, hx, hy, hz, yaw, pitch, roll, head.size * size)
  put(layers.eyes, hx, hy, hz, yaw, pitch, roll, head.size * size)
}

// How a creature carries itself as it strikes, each after its own manner in the haunted house and on the safari.
const rolls: Partial<Record<string, boolean>> = { 'animal:gautruc': true }
const spins: Partial<Record<string, boolean>> = { 'animal:rongdat': true, 'ghost:ruoc': true, 'ghost:em': true, 'ghost:trang': true }
const leaps: Partial<Record<string, boolean>> = { 'animal:ho': true, 'animal:baotuyet': true, 'animal:hotrang': true, 'animal:chuottui': true, 'animal:cuu': true, 'animal:vooc': true, 'animal:khi': true, 'ghost:gieng': true }
const swells: Partial<Record<string, boolean>> = { 'ghost:non': true, 'animal:gaudo': true, 'animal:sutu': true, 'ghost:domdom': true }
const flaps: Partial<Record<string, boolean>> = { 'ghost:giay': true, 'ghost:em': true, 'animal:haicau': true, 'ghost:domdom': true }

/** A friend beyond the park: the whole of it leaps, rolls, spins, swells or dives, and its parts move on their joints. */
function drawCreature(art: GuardArt, layers: PlantLayers, post: Post, y: number, idle: boolean) {
  const id = post.id, a = post.act, go = a < 0.6 ? Math.sin(a / 0.6 * Math.PI) : 0, moving = post.go > 0, t = art.time, still = art.reduced
  const stride = moving && !still ? Math.sin(t * 16) : 0
  let yaw = post.yaw + Math.PI, pitch = 0, size = friendSize, high = y + (still || moving ? 0 : Math.sin(t * 2.4 + post.x) * 0.025)
  if (moving) high += Math.abs(stride) * 0.1
  if (moving && leaps[id]) high += 0.9
  if (moving && rolls[id] && !still) pitch = t * 14
  if (moving && id === 'animal:canhcut') pitch = 1.35
  // It goes to ground on the way, and comes up under them.
  if (post.go === 1 && id === 'ghost:chui') high -= 1.4
  if (spins[id] && a < 0.8 && !still) yaw += a / 0.8 * Math.PI * 4
  if (swells[id]) size *= 1 + go * 0.45
  if (leaps[id]) high += go * 0.6
  pitch += go * 0.18
  // Lying in wait as a thing left about, until somebody comes.
  const hiding = id === 'ghost:dinh' && idle
  if (!hiding) put(layers.plant, post.x, high, post.z, yaw, pitch, 0, size)
  if (!layers.limbs) return
  for (let i = 0; i < layers.limbs.length; i++) {
    const limb = layers.limbs[i], role = limb.role
    if (role === 'disguise') {
      if (hiding) part(limb.layer, limb.joint, post.x, y, post.z, yaw, 0, 0, size)
      continue
    }
    if (hiding) continue
    let turn = pitch, up = 0, ahead = 0, grow = size
    if (role === 'legA') turn += stride * 0.6
    else if (role === 'legB') turn -= stride * 0.6
    else if (role === 'arms') turn -= go * 2 + (flaps[id] && !still && a < 1.2 ? Math.sin(t * 14) * 0.7 : 0)
    else if (role === 'head') {
      // Up tall, then down on them.
      if (id === 'ghost:phong') { up = go * 1.1; turn += a < 0.9 ? Math.max(0, Math.sin((a - 0.25) / 0.6 * Math.PI)) * 0.9 : 0 }
      else turn += go * 0.55
    } else if (role === 'tongue') ahead = go * 0.9
    else if (role === 'trunk') turn -= go * 1.3
    else grow *= 1 + go * 0.5
    part(limb.layer, limb.joint, post.x + Math.sin(yaw) * ahead, high + up, post.z + Math.cos(yaw) * ahead, yaw, turn, 0, grow)
  }
}

function drawPost(art: GuardArt, g: Guard, i: number, dt: number) {
  const post = g.posts[i]
  const y = otherGround(post.x, post.z), t = art.time * 2.4 + i, a = post.act
  put(art.shade, post.x, y + 0.02, post.z, 0, 0, 0, 0.72)
  if (g.people.length > 1 && post.by < art.owners.length) put(art.owners[post.by], post.x, y + 0.07, post.z, 0, 0, 0, 1)
  const layers = art.plants[post.id]
  if (dozes(g, post)) {
    if (layers) drawPlant(layers, post.id, post.x, y, post.z, post.yaw + Math.PI, 0, 0.42, friendSize, -0.04)
    // Now and then a little dream floats up.
    if (!art.reduced && Math.floor(t * 0.5) !== Math.floor((t - dt * 2.4) * 0.5)) scatter(art.dreams, post.x, y + 1.1, post.z, 1, 0.12, 0.6, 1.5)
    return
  }
  // Its circle, while another is being placed or one stands beside it to take it up.
  const mx = post.x - g.me.x, mz = post.z - g.me.z
  // Where the lesson points at a plot, no circle of anybody else lies about.
  if (!g.hint && (g.carrying || g.phase === 'calm' && mx * mx + mz * mz < 2.25)) put(art.cover, post.x, y + 0.045, post.z, 0, 0, 0, reachOf(post.id, post.hearts))
  // It leans back, then throws itself forward.
  const go = a < 0.36 ? Math.sin(a / 0.36 * Math.PI) : 0, size = friendSize * (1 + go * 0.08)
  if (layers && post.id.includes(':')) drawCreature(art, layers, post, y, a > 1.2 && !post.go)
  else if (layers) drawPlant(layers, post.id, post.x, y, post.z, post.yaw + Math.PI, go * 0.3, 0, size, art.reduced ? 0 : Math.sin(t) * 0.025)
  if (post.id === 'sauRieng' && a < 0.8) {
    // The smell spreads as far as it works.
    const far = reachOf(post.id, post.hearts) * Math.min(1, a / 0.45), thin = a < 0.45 ? 1 : 1 - (a - 0.45) / 0.35
    for (let k = 0; k < 18; k++) put(art.puff, post.x + Math.sin(k / 18 * Math.PI * 2 + 0.2) * far, y + 0.5 + Math.sin(k * 2.7) * 0.3, post.z + Math.cos(k / 18 * Math.PI * 2 + 0.2) * far, k, 0, 0, Math.max(0.001, thin * 1.3))
  }
}

function drawShots(art: GuardArt, g: Guard) {
  for (let i = 0; i < g.shots.length; i++) {
    const shot = g.shots[i], state = shot.on ? shot.back ? 2 : 1 : 0
    if (art.flying[i] && !state && shot.id !== 'chuoi') scatter(art.juice, shot.x1, 0.7, shot.z1, art.reduced ? 5 : 14, shot.id === 'duaHau' ? 3 : 1.6, 2, 0.7)
    art.flying[i] = state
    if (!shot.on) continue
    const k = Math.min(1, shot.t / shot.long), layers = art.plants[shot.id], banana = shot.id === 'chuoi', spin = art.reduced ? 0 : art.time * (banana ? 14 : 9)
    const x = shot.x, z = shot.z, y = banana ? 0.95 : 1.1 + Math.sin(k * Math.PI) * 1.5 - k * 0.2, yaw = banana ? spin : 0.4, pitch = banana ? 1.3 : -spin * 0.6
    if (layers?.fruit) put(layers.fruit, x, y, z, yaw, pitch, 0, fruitSize)
    if (layers?.eyes) put(layers.eyes, x, y, z, yaw, pitch, 0, fruitSize)
  }
}

const warned = new Int16Array(64)
/** Which way the nth zombie comes by; without ways, the first of all who start within reach of where it does. */
function sideOf(g: Guard, n: number, turn: number) {
  if (!g.level.free) return g.level.map === 8 ? (g.order[n] + turn) % Math.max(3, g.level.ways.length) : g.order[n]
  const from = turn ? g.ends[turn - 1] : 0, at = ways[g.order[n]][0]
  for (let i = from; i < n; i++) if (Math.hypot(ways[g.order[i]][0].x - at.x, ways[g.order[i]][0].z - at.z) < 14) return i
  return n
}
/** What lies on the ground, and, until they rush, the way most of each stretch to come takes if a lookout stands. */
function drawTraps(art: GuardArt, g: Guard) {
  for (let i = 0; i < g.traps.length; i++) {
    const trap = g.traps[i]
    if (!trap.on) continue
    const y = otherGround(trap.x, trap.z)
    if (trap.kind === 'pit') put(art.pit, trap.x, y + 0.055, trap.z, 0, 0, 0, trap.wide)
    else put(trap.kind === 'wall' ? art.wall : art.decoy, trap.x, y, trap.z, 0, 0, 0, trap.kind === 'wall' ? trap.wide / 0.9 : 1)
  }
  if (g.phase !== 'calm' && g.phase !== 'wave' || rushesBegun(g) > g.turn) return
  let ahead = 0
  for (let i = 0; i < g.posts.length; i++) if (g.posts[i].on && g.posts[i].id === 'animal:cay') ahead = Math.max(ahead, g.posts[i].hearts)
  for (let w = g.turn; w < g.ends.length && w < g.turn + ahead; w++) {
    warned.fill(0)
    let most = 0
    for (let n = w ? g.ends[w - 1] : 0; n < g.ends[w]; n++) if (++warned[sideOf(g, n, w)] > warned[most]) most = sideOf(g, n, w)
    const at = g.level.free ? ways[g.order[most]][0] : ways[most][0], later = w - g.turn
    put(art.warn, at.x, otherGround(at.x, at.z) + 2.4 + later * 1.1, at.z, 0, 0, 0, 1 - later * 0.22)
  }
}

function drawFires(art: GuardArt, g: Guard) {
  const t = art.time
  for (let i = 0; i < g.fires.length; i++) {
    const fire = g.fires[i]
    if (!fire.on) continue
    const low = Math.min(1, fire.left * 2)
    // A ring at the very edge of what burns, and a looser one half way in.
    for (let k = 0; k < ringFlames + innerFlames; k++) {
      const inner = k >= ringFlames, a = (inner ? (k - ringFlames + 0.5) / innerFlames : k / ringFlames) * Math.PI * 2, far = fire.wide * (inner ? 0.52 : 0.96) + Math.sin(k * 2.3) * 0.12
      const x = fire.x + Math.cos(a) * far, z = fire.z + Math.sin(a) * far
      put(art.flame, x, otherGround(x, z), z, k, 0, Math.sin(t * 8 + k) * 0.12, Math.max(0.001, low * (inner ? 0.6 : 0.85) * (0.95 + 0.25 * Math.sin(t * 11 + k * 1.9))))
    }
  }
}

/** Seen through, as it is before it is put down. */
function drawFaint(art: GuardArt, id: FighterId, x: number, z: number, yaw: number) {
  const layers = art.held[id], y = otherGround(x, z) + 0.12
  if (!layers) return
  if (layers.limbs) for (let i = 0; i < layers.limbs.length; i++) if (layers.limbs[i].role !== 'disguise') part(layers.limbs[i].layer, layers.limbs[i].joint, x, y, z, yaw, 0, 0, friendSize)
  drawPlant(layers, id, x, y, z, yaw, 0, 0, friendSize, art.reduced ? 0 : Math.sin(art.time * 3) * 0.02)
}

/** From here on the friend in hand lies over the plot, and the button puts it down. */
export const overPlot = 1.6
function drawCarried(art: GuardArt, g: Guard) {
  const id = g.carrying
  if (!id) return
  const { me, hint } = g, x = me.x - Math.sin(me.yaw) * armsLength, z = me.z - Math.cos(me.yaw) * armsLength, y = otherGround(x, z), mark = canStand(g, x, z) ? art.free : art.taken
  let hearts: 1 | 2 | 3 = 1
  for (let i = 0; i < g.mates.length; i++) if (g.mates[i].id === id) hearts = g.mates[i].hearts
  drawFaint(art, id, x, z, me.yaw + Math.PI)
  if (hint) {
    const over = Math.hypot(x - hint.x, z - hint.z) < overPlot
    drawPlot(art, g, hint.x, hint.z, over)
    // The same friend already stands there, faint: this is where it goes. No circle but the plot's own until it is over it.
    if (!over) return drawFaint(art, id, hint.x, hint.z, Math.PI)
  } else put(mark, x, y + 0.06, z, 0, 0, 0, 0.62)
  // The whole circle it will look after, exactly as far as it works.
  const wide = reachOf(id, hearts)
  put(mark, x, y + 0.05, z, 0, 0, 0, wide)
  put(art.zone, x, y + 0.04, z, 0, 0, 0, wide)
}

/** The good spot: a plot with four chevrons that close in on it, tight once the friend is over it, and one that hops above. */
function drawPlot(art: GuardArt, g: Guard, x: number, z: number, over: boolean) {
  const t = art.reduced ? 0 : art.time, y = otherGround(x, z), beat = 0.5 + 0.5 * Math.sin(t * 4)
  put(art.plot, x, y + 0.08, z, 0, 0, 0, over ? 1.08 : 1 + beat * 0.05)
  const far = over ? 2 : 2.2 + beat * 0.4
  for (let k = 0; k < 4; k++) {
    const a = (k + 0.5) * Math.PI / 2
    put(art.here, x + Math.sin(a) * far, y + 0.1, z + Math.cos(a) * far, a + Math.PI, 0, 0, 0.85)
  }
  if (over) return
  // Upright, its point down, and turned to whoever comes.
  put(art.here, x, y + 2.75 + beat * 0.3, z, Math.atan2(g.me.x - x, g.me.z - z), Math.PI / 2, 0, 1.15)
  leadTo(art, g, art.here, x, z, 4.6, 2.6)
}

const pipsRound = 12
/** A ring of dots round each friend that fills as it gets ready: green when it is, grey while it sleeps. */
function drawReady(art: GuardArt, g: Guard) {
  for (let i = 0; i < g.posts.length; i++) {
    const post = g.posts[i]
    if (!post.on) continue
    const asleep = dozes(g, post)
    if (g.phase !== 'wave' && !asleep) continue
    const got = 1 - Math.max(0, Math.min(1, post.wait / restNow(g, post.id, post.by)))
    const lit = asleep ? pipsRound : Math.floor(got * pipsRound + 0.001), layer = asleep ? art.dozing : lit >= pipsRound ? art.ready : art.pips
    const y = otherGround(post.x, post.z) + 0.1
    for (let k = 0; k < lit; k++) put(layer, post.x + Math.sin(k / pipsRound * Math.PI * 2) * 0.85, y, post.z + Math.cos(k / pipsRound * Math.PI * 2) * 0.85, 0, 0, 0, 1)
  }
}

/** The signs: the gate to keep, the ways they come by, and the way back when one gets through. */
/** The broth over the street: it runs out from the cart at once and dries up at the end. */
function drawBroth(art: GuardArt, g: Guard) {
  const { left } = g.broth
  if (left > 0) put(art.broth, brothFlood.x, 0.1, brothFlood.z, 0, 0, 0, brothFlood.wide * Math.min(1, art.reduced ? 1 : 0.25 + (brothLasts - left) * 1.6, 0.4 + left * 0.6))
}

/** The holes in the street. The one about to open wears a ring that draws in as the seconds run out, and an arrow. */
function drawHoles(art: GuardArt, g: Guard) {
  for (let i = 0; i < holes.length; i++) put(art.hole, holes[i].x, otherGround(holes[i].x, holes[i].z), holes[i].z, i * 2.1, 0, 0, 1.3)
  const lit = openingHole(g)
  if (lit < 0) return
  const { x, z } = holes[lit], y = otherGround(x, z)
  put(art['hole lit'], x, y + 0.22, z, 0, 0, 0, 1.7)
  put(art['hole lit'], x, y + 0.26, z, 0, 0, 0, 1.7 + g.wait / warn * 2.6)
  put(art.mark, x, y + 3.2 + Math.sin(art.time * 5) * 0.2, z, art.time * 2, 0, 0, 1.3)
  // It may well lie behind whoever is to hold it.
  if (!g.carrying) leadTo(art, g, art.route, x, z, 5, 2.4)
}

/** The tall bamboo: each stands, falls or lies, with a ring while it can be brought down and the ground it will cover once one is beside it or the storm has picked it. */
function drawCulms(art: GuardArt, g: Guard) {
  const near = g.phase === 'calm' || g.phase === 'wave' ? culmNear(g) : -1, gust = gustNext(g), t = art.reduced ? 0 : art.time
  for (let i = 0; i < g.culms.length; i++) {
    const { x, z, dx, dz } = culms[i], down = g.culms[i] === upright ? 0 : Math.min(1, g.culms[i] / culmFalls), yaw = Math.atan2(dx, dz), y = otherGround(x, z)
    put(art.culm, x, y + down * 0.2, z, yaw, down * down * 1.53 + (down ? 0 : Math.sin(t * (g.level.windy ? 3 : 1.1) + i) * (i === gust ? 0.12 : g.level.windy ? 0.05 : 0.015)), 0, 1)
    if (culmStands(g, i)) put(art['culm foot'], x, y + 0.1, z, 0, 0, 0, 0.95 + Math.sin(t * 3 + i) * 0.05)
    if (i === near || i === gust) put(i === gust ? art['strip lit'] : art.strip, x, y + 0.09, z, yaw, 0, 0, 1)
  }
  if (gust < 0) return
  put(art.mark, culms[gust].x + culms[gust].dx * 3, y3 + Math.sin(t * 5) * 0.2, culms[gust].z + culms[gust].dz * 3, t * 2, 0, 0, 1.2)
  // Whoever stands under it is to be taken away.
  for (let i = 0; i < g.posts.length; i++) if (g.posts[i].on && underCulm(gust, g.posts[i].x, g.posts[i].z)) {
    put(art.taken, g.posts[i].x, 0.16, g.posts[i].z, 0, 0, 0, 1)
    if (!g.carrying) leadTo(art, g, art.route, g.posts[i].x, g.posts[i].z, 4, 1.8)
  }
}
const y3 = 3.2

/** The great trees somebody is about to climb down, and the lanterns with the light they throw. */
function drawJungle(art: GuardArt, g: Guard) {
  for (let k = 0; k < g.level.ways.length; k++) {
    const left = treeLit(g, g.level.ways[k])
    if (left < 0) continue
    const { x, z } = perchOf(g.level.ways[k]), y = otherGround(x, z)
    put(art['hole lit'], x, y + 0.12, z, 0, 0, 0, 1.2)
    put(art['hole lit'], x, y + 0.16, z, 0, 0, 0, 1.2 + left / treeWarn * 1.8)
  }
  const near = lanternNear(g)
  for (let i = 0; i < g.lanterns.length; i++) {
    const { x, z } = g.lanterns[i], ground = otherGround(x, z), held = i === g.bearing, sx = held ? x + Math.cos(g.me.yaw) * 0.42 - Math.sin(g.me.yaw) * 0.3 : x, sz = held ? z - Math.sin(g.me.yaw) * 0.42 - Math.cos(g.me.yaw) * 0.3 : z, y = held ? 0.55 : ground
    put(art.lantern, sx, y, sz, i, 0, 0, held ? 1 : 1.5)
    put(art.glowStone, sx, y + (held ? 0.3 : 0.45), sz, i, 0, 0, held ? 0.9 : 1.3)
    put(art.pool, x, ground + 0.05, z, 0, 0, 0, lanternLight)
    if (!held) put(art['culm foot'], x, ground + 0.1, z, 0, 0, 0, i === near ? 0.9 : 0.62)
  }
}

/** Lily pads afloat, lit stone lanterns and the nests still standing. */
function drawLand(art: GuardArt, g: Guard) {
  if (g.level.holes) drawHoles(art, g)
  // An arrow over everybody the water is about to reach.
  if (risesIn(g) > 0) for (let i = 0; i < g.posts.length; i++) {
    const { on, hx, hz } = g.posts[i]
    if (on && goesUnder(g, hx, hz)) put(art.mark, hx, otherGround(hx, hz) + 3 + (art.reduced ? 0 : Math.sin(art.time * 5 + i) * 0.18), hz, art.time * 2, 0, 0, 1.1)
  }
  if (g.culms.length) drawCulms(art, g)
  if (g.level.map === 11) drawJungle(art, g)
  for (let i = 0; i < g.pads.length; i++) put(art.pad, g.pads[i].x, 0.07, g.pads[i].z, i * 1.7, 0, 0, 2.2)
  if (g.carrying && inWater(g.me.x, g.me.z)) for (let i = 0; i < g.pads.length; i++) put(art.cover, g.pads[i].x, 0.1, g.pads[i].z, 0, 0, 0, 1.2)
  for (let i = 0; i < g.lit.length; i++) if (g.lit[i]) put(art.glowStone, layouts[4].stones[i].x, 1.16, layouts[4].stones[i].z, 0, 0, 0, 1)
  for (let i = 0; i < g.nests.length; i++) if (g.nests[i] > 0) put(art.nest, nestSpots[i].x + (g.turn % 2 ? 4 : -4), 0, nestSpots[i].z, i * 2, 0, 0, 0.7 + g.nests[i] * 0.05)
}

/** Chevrons on the ground that run from before one's feet towards a place further than `from`, and end `clear` of it. */
function leadTo(art: GuardArt, g: Guard, layer: Layer, toX: number, toZ: number, from: number, clear: number) {
  const dx = toX - g.me.x, dz = toZ - g.me.z, far = Math.sqrt(dx * dx + dz * dz)
  if (far > from) for (let k = 0; k < 3; k++) {
    const on = (art.reduced ? k : k + (art.time * 2) % 1) * 1.1 + 1.9
    if (on > far - clear) return
    const x = g.me.x + dx / far * on, z = g.me.z + dz / far * on
    put(layer, x, otherGround(x, z) + 0.12, z, Math.atan2(dx, dz), 0, 0, layer === art.here ? 0.7 : 0.9)
  }
}

function drawSigns(art: GuardArt, g: Guard) {
  if (g.phase !== 'calm' && g.phase !== 'wave') return
  const t = art.reduced ? 0 : art.time, bitten = hitNow(g)
  for (let i = 0; i < g.areas.length; i++) {
    if (!placeOpen(g, i)) continue
    if (g.areas[i].hold <= 0) {
      // Theirs for good: a red ring and a red cover, with those who stay there inside it.
      const { x, z } = areas[i].lamp, y = otherGround(x, z), fell = Math.min(1, g.struck * 2.5)
      put(art.taken, x, y + 0.08, z, 0, 0, 0, 2.4 * (0.4 + 0.6 * fell) * (1 + Math.sin(t * 2.2 + i) * 0.03))
      put(art['dome hit'], x, y, z, 0, 0, 0, 1.1)
      continue
    }
    const { x, z } = areas[i].lamp, y = otherGround(x, z), hit = g.areas[i].hurt < 1.5, pulse = hit ? 1 + Math.sin(t * 16) * 0.07 : 1 + Math.sin(t * 2.4 + i) * 0.015
    put(hit ? art['beacon hit'] : art.beacon, x, y + 0.1, z, t * 0.4, 0, 0, pulse)
    put(hit ? art['dome hit'] : art.dome, x, y, z, 0, 0, 0, pulse)
    put(art.motes, x, y + Math.sin(t * 1.3 + i) * 0.35, z, t * 0.7, 0, 0, 1)
  }
  // High enough for the biggest to pass below; on the one straight way of the lesson it would only lie behind them.
  // Where there are no ways, nothing says where they come from.
  if (g.phase !== 'calm' && g.level.map && !g.level.free && g.sent < g.kinds.length) {
    for (let i = 0; i < g.level.ways.length; i++) {
      const at = ways[wayNow(g, g.level.ways[i])][1]
      put(art.mark, at.x, otherGround(at.x, at.z) + 4.4 + Math.sin(t * 5 + i) * 0.18, at.z, t * 2, 0, 0, 1.3)
    }
  }
  // The one to beat by hand: a red arrow clear above its head, never on it.
  if (g.hint && !g.carrying) {
    const { x, z } = g.hint
    put(art.mark, x, otherGround(x, z) + 3.3 + Math.sin(t * 4) * 0.15, z, t * 2, 0, 0, 1)
    leadTo(art, g, art.route, x, z, 4, 1.8)
  }
  // To the place that is being bitten.
  if (bitten >= 0) leadTo(art, g, art.route, areas[bitten].lamp.x, areas[bitten].lamp.z, 5, 2.6)
}

/** A map shown from above: chevrons that run along every way to the gate, painted from its far end on, and an arrow over the place the view is at. */
export type Shown = { on: number; t: number; drawn: number; place: number }
const between = 1.7
/** Whether an earlier way runs along the same leg: ways that have met are drawn once. */
function drawnBefore(g: Guard, w: number, i: number) {
  const a = ways[w][i - 1], b = ways[w][i]
  for (let k = 0; k < w; k++) if (wayOpen(g, k)) for (let j = 1; j < ways[k].length; j++) {
    const c = ways[k][j - 1], d = ways[k][j]
    if (c.x === a.x && c.z === a.z && d.x === b.x && d.z === b.z) return true
  }
  return false
}
function drawTour(art: GuardArt, g: Guard, shown: Shown) {
  const run = art.reduced ? 0 : (art.time * 2.2) % between
  for (let w = 0; w < ways.length; w++) {
    if (!wayOpen(g, w)) continue
    const way = ways[w]
    let whole = 0
    for (let i = 1; i < way.length; i++) whole += Math.hypot(way[i].x - way[i - 1].x, way[i].z - way[i - 1].z)
    let gone = 0, next = run
    for (let i = 1; i < way.length; i++) {
      const a = way[i - 1], dx = way[i].x - a.x, dz = way[i].z - a.z, long = Math.hypot(dx, dz), again = drawnBefore(g, w, i)
      for (; next < gone + long && next < whole * shown.drawn; next += between) {
        if (again) continue
        const k = (next - gone) / long, x = a.x + dx * k, z = a.z + dz * k
        // Clear of the thing the view is at.
        if (shown.place >= 0 && Math.hypot(x - areas[shown.place].lamp.x, z - areas[shown.place].lamp.z) < 2.3) continue
        put(art.route, x, otherGround(x, z) + 0.12, z, Math.atan2(dx, dz), 0, 0, 1.25)
      }
      gone += long
    }
  }
  if (shown.place >= 0) put(art.warn, areas[shown.place].lamp.x, 5.6 + (art.reduced ? 0 : Math.sin(art.time * 4) * 0.3), areas[shown.place].lamp.z, art.time * 1.5, 0, 0, 1.9)
}

/** Whether the lights of a place are on: they blink when it is bitten, and are out for good once it has fallen. */
export function placeBurns(g: Guard, area: number, calm: boolean): boolean {
  const { hold, hurt } = g.areas[area]
  return hold > 0 && (calm || hurt > 0.14)
}

/** Longer or shorter along its own length, after it was put. */
function stretch(layer: Layer, long: number) {
  const i = (layer.n - 1) * 16
  layer.at[i] *= long
  layer.at[i + 1] *= long
  layer.at[i + 2] *= long
}
/** How much everybody who fights still takes, over their heads and turned to whoever looks: always in a round, otherwise only while it is not full.
 *  A skin that takes more has a longer one. */
function drawLife(art: GuardArt, g: Guard) {
  for (let i = 0; i < g.people.length; i++) {
    const me = g.people[i], share = me.power / me.hero.power
    if (!me.here || me.gone || me.down > 0 || g.phase !== 'wave' && share >= 1) continue
    const dx = art.eyeX - me.x, dz = art.eyeZ - me.z, d = Math.sqrt(dx * dx + dz * dz) || 1, nx = dx / d, nz = dz / d
    // Above the hair of a hero, and above the name of somebody else.
    const long = 0.5 + me.hero.power * 0.08, x = me.x, y = otherGround(me.x, me.z) + 2.2 + (me.hero.beam || me.hero.gun ? 0.25 : 0) + (me === g.me ? 0 : 0.3), yaw = Math.atan2(nx, nz)
    put(art['life plate'], x, y, me.z, yaw, 0, 0, 1)
    stretch(art['life plate'], long + 0.07)
    if (share <= 0) continue
    // It empties towards its right end, a little nearer to the eye than its plate.
    const side = (share - 1) * long / 2, left = share > 0.34 ? art.life : art['life low']
    put(left, x + nz * side + nx * 0.06, y + 0.03, me.z - nx * side + nz * 0.06, yaw, 0, 0, 1)
    stretch(left, long * share)
  }
}

export function writeGuard(art: GuardArt, g: Guard | null, dt: number, shown: Shown | null = null) {
  for (let i = 0; i < art.all.length; i++) art.all[i].n = 0
  art.time += dt
  art.alive = 0
  if (g) {
    const filmed = g.phase === 'lost' && shown !== null && shown.on === 2 ? shown.t : -1
    drawZombies(art, g, filmed)
    drawPieces(art, g)
    if (filmed >= 0) drawFilm(art, g, filmed, Math.min(filmed, art.filmed))
    art.filmed = filmed
    drawShots(art, g)
    for (let i = 0; i < g.posts.length; i++) if (g.posts[i].on) drawPost(art, g, i, dt)
    drawFires(art, g)
  drawTraps(art, g)
    drawBroth(art, g)
    drawLand(art, g)
    drawReady(art, g)
    drawSigns(art, g)
    const touring = shown !== null && shown.on === 1
    if (touring || art.touring) {
      // Over every roof that stands above the ways. The lesson keeps the depth of groups 1 and 2, so it is the last one.
      art.touring = touring
      art.route.mesh.renderingGroupId = touring ? 3 : 0
      art.warn.mesh.renderingGroupId = touring ? 3 : 0
    }
    if (touring) drawTour(art, g, shown)
    if (shown === null || shown.on === 0 || shown.on > 2) drawLife(art, g)
    drawCarried(art, g)
    for (let i = 0; i < g.drops.length; i++) {
      const drop = g.drops[i]
      if (drop.on) put(art.drop, drop.x, otherGround(drop.x, drop.z) + 0.52 + (art.reduced ? 0 : Math.sin(art.time * 3 + i) * 0.08), drop.z, art.time * 2, 0, 0, 1)
    }
    // A few sparks where the racket goes through.
    drawBullets(art, g, dt)
    if (!g.me.hero.beam && !g.me.hero.gun && art.swung < swingHits && g.me.swing >= swingHits && g.me.swing < 1) scatter(art.sparks, g.me.x - Math.sin(g.me.yaw) * 1.1, 1, g.me.z - Math.cos(g.me.yaw) * 1.1, 6, 1.6, 1.2, 0.35)
    art.swung = g.me.swing
  }
  fly(art, art.leaves, dt)
  fly(art, art.juice, dt)
  fly(art, art.gold, dt)
  fly(art, art.sparks, dt)
  fly(art, art.dreams, dt)
  for (let i = 0; i < art.all.length; i++) {
    const layer = art.all[i], shown = layer.n > 0
    if (layer.mesh.isEnabled(false) !== shown) layer.mesh.setEnabled(shown)
    if (!shown) continue
    layer.mesh.thinInstanceCount = layer.n
    layer.mesh.thinInstanceBufferUpdated('matrix')
  }
}
