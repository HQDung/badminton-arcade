// Guarding the house by the gate: friends stand wherever they are put and fight by
// themselves, the player walks and swings, zombies come only once a level is started.
// Metres and seconds, in the places of otherSide.ts; forward of a yaw is (-sin, -cos).
// Everything a fight needs is made here once, so a step allocates nothing.
import { chapterOfFriend, friendOf, type FighterId } from '../../../friends'
import { areaAt, areas, brothFlood, inWater, layouts, otherGate, useMap, ways, type MapId } from '../../../otherSide'
import { prices } from './levels'
import { circleOf, skillOf } from './skills'
import type { Point } from '../../../walkmap'
import { canStand } from './stand.hot'

export { canStand }

/** `ways` are the ones they take, of otherSide.ts. */
export type Level = { id: number; map: MapId; ways: readonly number[]; light: number; gap: number; lotus: number; waves: readonly { size: number; tough: number; hat?: number; bucket?: number; fast?: number; big?: number; boss?: number }[] }
export type Mate = { id: FighterId; hearts: 1 | 2 | 3; lent: boolean }
export type Kept = { id: FighterId; x: number; z: number; yaw: number }
export type Phase = 'calm' | 'wave' | 'won' | 'lost'
export type FoeKind = 'thuong' | 'toc' | 'non' | 'xo' | 'nhanh' | 'to' | 'trum'

export const foeKinds: Record<FoeKind, { hp: number; speed: number }> = { thuong: { hp: 3, speed: 1.6 }, toc: { hp: 6, speed: 1.25 }, non: { hp: 3, speed: 1.6 }, xo: { hp: 3, speed: 1.3 }, nhanh: { hp: 2, speed: 2.5 }, to: { hp: 14, speed: 1.05 }, trum: { hp: 45, speed: 0.8 } }
/** What a hat takes (melons only) and what a bucket takes (every blow) before the zombie feels it. */
export const armorOf: Record<FoeKind, number> = { thuong: 0, toc: 0, non: 2, xo: 5, nhanh: 0, to: 0, trum: 0 }
export const lampCount = 3
// There is no limit on friends: the light is what says how many. These are only what is set out to begin with.
const startPosts = 12
export const mostFoes = 14
/** Seconds to breathe and put more down, before the next wave comes by itself. */
export const restBetween = 5
export const fullPower = 3
export const downFor = 4
export const swingRest = 0.42
export const swingHits = 0.14
/** How far ahead a friend is carried. */
export const armsLength = 1.35
/** Seconds a friend rests between two goes. */
/** A friend fighting on the map it was met on: it suits the place. The lotus, which makes the light, is left out. */
export const atHome = (id: FighterId, level: Level) => id !== 'sen' && chapterOfFriend({ id: friendOf(id) }) === level.map
/** Those who suit the map are back twice as fast. */
export const restOf = (id: FighterId, level: Level) => id === 'sen' ? level.lotus : skillOf(id).rest / (atHome(id, level) ? 2 : 1)
export const reachOf = circleOf
/** How many bites a friend takes before it nods off: the old tree and the bamboo stand in the way on purpose. */
export const tiredAt = (post: Post) => post.id === 'plant:rung' ? 5 + post.hearts * 5 : post.id === 'plant:tre' ? 4 : 3
/** What putting one down takes at a spot: less where a buffalo has ploughed. */
export function costAt(g: Guard, id: FighterId, x: number, z: number): number {
  let less = 0
  for (let i = 0; i < g.posts.length; i++) {
    const post = g.posts[i]
    if (post.on && post.id === 'animal:trau' && (post.x - x) * (post.x - x) + (post.z - z) * (post.z - z) <= circleOf(post.id, post.hearts) ** 2) less = Math.max(less, post.hearts * 10)
  }
  return Math.max(0, prices[id] - (id === 'animal:trau' ? 0 : less))
}
/** On the desert a sandstorm blows for six seconds after every ten of fighting. */
export const storming = (g: Guard) => g.level.map === 9 && g.phase === 'wave' && g.blown % 16 >= 10
/** What a map does to a fight. In a sandstorm only those who suit the desert see as far as ever. On the meadow the wind carries throws further one wave and shorter the next. */
export const reachNow = (g: Guard, id: FighterId, hearts: 1 | 2 | 3) => reachOf(id, hearts) * (storming(g) && !atHome(id, g.level) ? 0.5 : 1) * (g.level.map !== 6 ? 1 : g.wave % 2 ? 0.75 : 1.25)
/** In the school yard they come by fours, with a breath between. */
export const spawnGap = (g: Guard) => g.level.gap * (g.level.map !== 7 ? 1 : g.sent % 4 ? 0.3 : 2.8)
/** On the floating market the boats move: each wave comes by the next ways along. */
export const wayNow = (g: Guard, way: number) => g.level.map === 8 ? (way + g.wave) % 3 : way

/** What happened since `news` was last cleared, for the sounds, the sparks and the HUD. */
export const news = { rung: 1, hit: 2, bite: 4, knocked: 8, woke: 16, lamp: 32, drop: 64, waveDone: 128, placed: 256, taken: 512, relit: 1024 } as const

/** Metres from each turn of each way to the gate. */
const measure = () => ways.map((way) => way.map((_, i) => way.slice(i + 1).reduce((sum, p, k) => sum + Math.hypot(p.x - way[i + k].x, p.z - way[i + k].z), 0)))

/** Bites a lamp of the garden or the house takes before it goes out, and the light each that held is worth. */
export const lampHold = 3
export const heldLight = 10
/** Light in one drop. */
export const dropLight = 25
/** The places each way leads past, first to last, and the turn one walks to from there. */
const lead = () => ways.map((way) => areas.flatMap(({ lamp }, area) => {
  let near = 3.4, leg = 0
  for (let i = 1; i < way.length; i++) for (let t = 0; t <= 1; t += 0.05) {
    const d = Math.hypot(way[i - 1].x + (way[i].x - way[i - 1].x) * t - lamp.x, way[i - 1].z + (way[i].z - way[i - 1].z) * t - lamp.z)
    if (d < near) { near = d; leg = i }
  }
  return leg ? [{ area, leg }] : []
}).sort((a, b) => a.leg - b.leg))
/** Both follow the map the fight is on. */
export let togo = measure(), passes = lead()

/** A place to hold: bites its lamp still takes, seconds somebody has been lighting it again, and since it was last bitten. */
export type Place = { hold: number; warm: number; hurt: number }
export type Foe = {
  on: boolean; kind: FoeKind; x: number; z: number; yaw: number; hp: number; armor: number
  // Which way it takes, the turn it is walking to, how far to the side of the way it keeps, and metres left to the gate.
  way: number; leg: number; side: number; far: number
  // Seconds into its bite, left standing still, left stuck to others, and since it was last hurt.
  bite: number; still: number; linked: number; hurt: number
  pushX: number; pushZ: number
  // The least it has had left to go, and seconds since it came any closer.
  best: number; stuck: number
  // What friends have done to it, in seconds: slowed, walking back, ridden, drawn to a spot, dancing, hanging, iced, stung,
  // glowing, past caring about friends, held where it stands. Bites that will miss, and a mark for a double blow.
  slow: number; back: number; ridden: number; lure: number; lureX: number; lureZ: number; dance: number; hung: number;  sting: number
  glow: number; calm: number; held: number; miss: number; mark: boolean
}
export type Trap = { on: boolean; kind: 'pit' | 'wall' | 'decoy'; x: number; z: number; wide: number; left: number; hits: number }
export type Post = {
  on: boolean; id: FighterId; hearts: 1 | 2 | 3; x: number; z: number; yaw: number
  // Which place it stands in, or -1.
  area: number
  hits: number; asleep: boolean
  // Seconds to its next go and since its last, and where that went.
  wait: number; act: number; aimX: number; aimZ: number
  // The light it took, its goes used in this wave, light it holds, and what other friends lend it.
  paid: number; used: number; stored: number
  // Its own spot, where it is rushing to (1) or coming back from (2), and whom it has already caught on the way.
  hx: number; hz: number; tx: number; tz: number; go: number; met: number; safe: number; hidden: number; farther: number; fartherFor: number; copiedAt: number; punch: number; swung: number
}
/** A fruit in the air: from its friend to where it lands. The banana goes from one zombie on to the next instead:
 *  `left` more to hit, `met` the ones it has, `back` once it is on its way home. */
export type Shot = { on: boolean; id: FighterId; hearts: 1 | 2 | 3; x0: number; z0: number; x1: number; z1: number; x: number; z: number; t: number; long: number; back: boolean; left: number; met: number }
/** A ring of fire round its friend. */
export type Fire = { on: boolean; x: number; z: number; wide: number; left: number }
/** The pot of the pho street: whether it still stands full, and seconds its broth still lies in the way. */
export type Broth = { full: boolean; left: number }
/** A drop of light, `t` seconds after it fell. */
export type Drop = { on: boolean; x: number; z: number; t: number }
export type Me = {
  x: number; z: number; yaw: number; power: number
  // Seconds left lying down, and since the last swing.
  down: number; swing: number
  // Seconds safe after a bite, and of rest indoors; metres a second a bite shoves.
  safe: number; mend: number; pushX: number; pushZ: number
  // Bites a friend takes for them, and seconds they run twice as fast.
  shield: number; fast: number
}
export type Guard = {
  // Seconds until the next wave comes by itself, or 0 while nothing is counting.
  rest: number
  // Seconds since a zombie last got through the gate.
  struck: number
  // Which of `foes` that was, or -1; and a good spot for a first friend while one is wanted.
  through: number; hint: Point | null
  // Seconds of fighting on the desert, for its sandstorms.
  blown: number
  level: Level; mates: readonly Mate[]; carrying: FighterId | null; phase: Phase; wave: number; light: number; lamps: number
  // How many of the wave are out, seconds to the next one, and how many have fallen.
  sent: number; wait: number; fallen: number
  foes: Foe[]; posts: Post[]; shots: Shot[]; fires: Fire[]; drops: Drop[]; broth: Broth; areas: Place[]; me: Me; news: number
  // Lily pads afloat, which stone lanterns are lit, and the blows each nest still takes.
  pads: Point[]; lit: boolean[]; nests: number[]
  // The way and the side of each zombie to come, wave after wave.
  order: number[]; sides: number[]
  // Pits, walls and paper doubles; seconds friends rest twice as fast, and are not seen; .
  traps: Trap[]; cheer: number; hidden: number
  // In the lesson they walk past the lamps, straight to the friends.
  past: boolean
  // What a wave called off goes back to.
  before: { lamps: number; worth: number }
}

const many = <T>(count: number, make: () => T) => Array.from({ length: count }, make)

const newDrop = (): Drop => ({ on: false, x: 0, z: 0, t: 0 })

const newFire = (): Fire => ({ on: false, x: 0, z: 0, wide: 0, left: 0 })
const newShot = (): Shot => ({ on: false, id: 'duaHau', hearts: 1, x0: 0, z0: 0, x1: 0, z1: 0, x: 0, z: 0, t: 0, long: 1, back: false, left: 0, met: 0 })
const newPost = (): Post => ({ on: false, id: 'duaHau', hearts: 1, x: 0, z: 0, yaw: 0, area: -1, hits: 0, asleep: false, wait: 0, act: 9, aimX: 0, aimZ: 0, paid: 0, used: 0, stored: 0, hx: 0, hz: 0, tx: 0, tz: 0, go: 0, met: 0, safe: 0, hidden: 0, farther: 0, fartherFor: 0, copiedAt: -1, punch: 0, swung: 0 })
export const calmed = { slow: 0, back: 0, ridden: 0, lure: 0, lureX: 0, lureZ: 0, dance: 0, hung: 0, sting: 0, glow: 0, calm: 0, held: 0, miss: 0, mark: false }
const newTrap = (): Trap => ({ on: false, kind: 'pit', x: 0, z: 0, wide: 0, left: 0, hits: 0 })
export function createGuard(level: Level, mates: readonly Mate[], seed = 1, kept: readonly Kept[] = []): Guard {
  useMap(level.map)
  togo = measure()
  passes = lead()
  let state = seed >>> 0
  const random = () => {
    state = (state + 0x6d2b79f5) >>> 0
    let t = Math.imul(state ^ (state >>> 15), state | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  const total = level.waves.reduce((sum, { size }) => sum + size, 0), order: number[] = []
  // Each takes another way until all have been taken, so that no side stays quiet.
  while (order.length < total) for (const left = [...level.ways]; left.length;) order.push(left.splice(Math.floor(random() * left.length), 1)[0])
  const g: Guard = {
    level, mates, carrying: null, phase: 'calm', wave: 0, light: level.light, lamps: lampCount, sent: 0, wait: 0, fallen: 0,
    foes: many(mostFoes, (): Foe => ({ on: false, kind: 'thuong', x: 0, z: 0, yaw: 0, hp: 0, armor: 0, way: 0, leg: 0, side: 0, far: 0, bite: 0, still: 0, linked: 0, hurt: 9, pushX: 0, pushZ: 0, best: 0, stuck: 0, ...calmed })),
    posts: many(startPosts, newPost),
    shots: many(24, newShot),
    fires: many(6, newFire),
    drops: many(24, newDrop), broth: { full: level.map === 2, left: 0 },
    areas: areas.map(() => ({ hold: lampHold, warm: 0, hurt: 9 })),
    pads: [], lit: level.map === 4 ? layouts[4].stones.map(() => false) : [], nests: level.map === 5 ? layouts[5].nests.map(() => nestHold) : [],
    me: { x: otherGate.x, z: -7, yaw: 0, power: fullPower, down: 0, swing: 9, safe: 0, mend: 0, pushX: 0, pushZ: 0, shield: 0, fast: 0 },
    traps: many(12, newTrap), cheer: 0, hidden: 0, past: false,
    news: 0, struck: 9, through: -1, hint: null, blown: 0, rest: 0, order, sides: many(total, () => (random() - 0.5) * 0.8), before: { lamps: lampCount, worth: 0 },
  }
  for (const { id, x, z, yaw } of kept) {
    // Whoever was left on the water finds the pad there again.
    if (inWater(x, z) && !onPad(g, x, z)) g.pads.push({ x, z })
    if (pick(g, id) && !putDown(g, x, z, Number.isFinite(yaw) ? yaw : 0)) drop(g)
  }
  g.news = 0
  return g
}

const worth = (g: Guard) => g.posts.reduce((sum, { on, paid }) => on ? sum + paid : sum, 0)

export function ring(g: Guard): boolean {
  if (g.phase !== 'calm' || g.me.down) return false
  g.phase = 'wave'
  g.rest = 0
  g.sent = 0
  g.wait = 0.6
  g.before.lamps = g.lamps
  g.before.worth = g.light + worth(g)
  g.news |= news.rung
  return true
}

/** The lotus only makes light and the buffalo only ploughs: neither holds anybody up. */
const fights = (id: FighterId) => id !== 'sen' && id !== 'animal:trau'
/** Before a level: nobody who fights stands yet, and there is light for one who does. */
export const needsFriend = (g: Guard): boolean => g.phase === 'calm' && !g.rest && !g.posts.some(({ on, id }) => on && fights(id))
  && g.mates.some(({ id }) => fights(id) && (g.carrying === id || g.light >= prices[id]))
/** How far before a lamp a friend holds the zombies off it, and how near a way runs to a lamp it passes. */
const before = 4, passing = 6
/** Where a first friend does well: beside the way that is used first, between the zombies and the last place to hold before the gate. */
export function goodSpot(g: Guard): Point | null {
  const way = ways[g.level.ways[0]]
  let lamp: Point | null = null, best = passing, left = -1
  for (let i = way.length - 1; i > 0; i--) {
    const a = way[i], b = way[i - 1], long = Math.hypot(b.x - a.x, b.z - a.z)
    for (let d = 0; d < long; d += 0.5) {
      const mx = a.x + (b.x - a.x) * d / long, mz = a.z + (b.z - a.z) * d / long
      // Up the way to where it passes closest to a lamp, and from there on a few steps towards the zombies.
      let off = Infinity
      for (const { lamp: at } of areas) {
        const to = Math.hypot(at.x - mx, at.z - mz)
        if (lamp ? at === lamp : to < passing) { off = Math.min(off, to); if (!lamp) lamp = at }
      }
      if (lamp && off < best) { best = off; left = before } else left -= 0.5
      if (!lamp || left > 0) continue
      for (const side of [1.4, -1.4, 0]) {
        const x = mx + (b.z - a.z) / long * side, z = mz - (b.x - a.x) / long * side
        if (canStand(g, x, z)) return { x, z }
      }
    }
  }
  return null
}

/** Whether this one can be taken in hand now. */
export const canPick = (g: Guard, id: FighterId): boolean => (g.phase === 'calm' || g.phase === 'wave') && !g.me.down && g.light >= costAt(g, id, g.me.x, g.me.z)
  && g.mates.some((mate) => mate.id === id)

export function pick(g: Guard, id: FighterId): boolean {
  if (!canPick(g, id)) return false
  g.carrying = id
  return true
}

/** Keeps a free place for one more friend, and something to throw, burn or drop for everyone who stands. */
function makeRoom(g: Guard) {
  if (g.posts.every((p) => p.on)) g.posts.push(newPost())
  const all = g.posts.length
  while (g.shots.length < all * 2) g.shots.push(newShot())
  while (g.fires.length < all) g.fires.push(newFire())
  while (g.drops.length < all * 3) g.drops.push(newDrop())
}

export function putDown(g: Guard, x: number, z: number, yaw: number): boolean {
  const id = g.carrying, mate = g.mates.find((m) => m.id === id)
  if (!id || !mate || !canStand(g, x, z)) return false
  const cost = costAt(g, id, x, z)
  if (g.light < cost) return false
  Object.assign(g.posts.find((p) => !p.on)!, { on: true, id, hearts: mate.hearts, x, z, yaw, area: areaAt(x, z), hits: 0, asleep: false, wait: id === 'sen' ? g.level.lotus : 0.1, act: 9, aimX: x, aimZ: z, paid: cost, used: 0, stored: 0, hx: x, hz: z, go: 0, met: 0, safe: 0, hidden: 0, farther: 0, fartherFor: 0, copiedAt: -1, punch: 0, swung: 0 })
  makeRoom(g)
  g.light -= cost
  g.carrying = null
  g.news |= news.placed
  return true
}

/** Takes one up again, for all its light. */
export function lift(g: Guard, index: number): boolean {
  const post = g.posts[index]
  if (g.phase !== 'calm' || g.me.down || !post?.on) return false
  post.on = false
  g.light += post.paid
  g.carrying = post.id
  return true
}

export const drop = (g: Guard): void => { g.carrying = null }

/** Takes one away for good, for all its light, whether or not they are coming. */
export function pull(g: Guard, index: number): boolean {
  const post = g.posts[index]
  if ((g.phase !== 'calm' && g.phase !== 'wave') || g.me.down || !post?.on) return false
  post.on = false
  g.light += post.paid
  return true
}

export function swing(g: Guard): boolean {
  if (g.me.down || g.carrying || g.me.swing < swingRest) return false
  g.me.swing = 0
  return true
}

/** Seconds the broth lies there, and how much of their speed whoever wades through it keeps. */
export const brothLasts = 10, brothSlows = 0.35
export const wades = (g: Guard, x: number, z: number) => g.broth.left > 0 && (x - brothFlood.x) * (x - brothFlood.x) + (z - brothFlood.z) * (z - brothFlood.z) < brothFlood.wide * brothFlood.wide
/** The whole pot over the street before the gate: once in a fight. */
export function pour(g: Guard): boolean {
  if (g.phase !== 'wave' || !g.broth.full) return false
  g.broth.full = false
  g.broth.left = brothLasts
  return true
}

export const padWide = 1.2, padCost = 10, mostPads = 8
export const onPad = (g: Guard, x: number, z: number) => g.pads.some((pad) => (x - pad.x) * (x - pad.x) + (z - pad.z) * (z - pad.z) < padWide * padWide)
/** Where a pad would land now: a step and a half ahead. */
export const padSpot = (g: Guard): Point => ({ x: g.me.x - Math.sin(g.me.yaw) * 1.6, z: g.me.z - Math.cos(g.me.yaw) * 1.6 })
/** Floats a lily pad on the water ahead. */
export function floatPad(g: Guard): boolean {
  const spot = padSpot(g)
  if (g.pads.length >= mostPads || g.light < padCost || !inWater(spot.x, spot.z) || g.pads.some((pad) => Math.hypot(pad.x - spot.x, pad.z - spot.z) < padWide)) return false
  g.pads.push(spot)
  g.light -= padCost
  return true
}

/** How far the light of a stone lantern, a lamp that holds, the gate and one's own go. */
const stoneLight = 9, lampLight = 7, gateLight = 9, ownLight = 4.5, stoneReach = 2
const within = (x: number, z: number, at: Point, far: number) => (x - at.x) * (x - at.x) + (z - at.z) * (z - at.z) < far * far
/** Whether whoever stands there can be seen: always, but in the cemetery's dark. Runs every frame. */
export function seenAt(g: Guard, x: number, z: number): boolean {
  if (g.level.map !== 4) return true
  if (within(x, z, g.me, ownLight) || within(x, z, otherGate, gateLight)) return true
  const { stones } = layouts[4]
  for (let i = 0; i < stones.length; i++) if (g.lit[i] && within(x, z, stones[i], stoneLight)) return true
  for (let i = 0; i < g.areas.length; i++) if (g.areas[i].hold > 0 && within(x, z, areas[i].lamp, lampLight)) return true
  return false
}
/** The unlit stone lantern at hand, or -1. Runs every frame. */
export function stoneNear(g: Guard): number {
  for (let i = 0; i < g.lit.length; i++) if (!g.lit[i] && within(g.me.x, g.me.z, layouts[4].stones[i], stoneReach)) return i
  return -1
}
export function kindle(g: Guard): boolean {
  const i = stoneNear(g)
  if (i < 0) return false
  g.lit[i] = true
  return true
}

export const nestHold = 6
/** Where the nest of a way lies in this wave: it creeps from one side to the other between waves. */
export const nestAt = (g: Guard, i: number): Point => ({ x: layouts[5].nests[i].x + (g.wave % 2 ? 4 : -4), z: layouts[5].nests[i].z })

/** Nothing of a fight left lying about, everybody awake and every lamp burning. */
export function tidy(g: Guard): void {
  for (const list of [g.foes, g.shots, g.fires, g.drops]) for (const thing of list) thing.on = false
  for (const post of g.posts) if (post.go) Object.assign(post, { x: post.hx, z: post.hz, go: 0 })
  for (const post of g.posts) Object.assign(post, { hits: 0, asleep: false, used: 0, safe: 0, hidden: 0, farther: 0, fartherFor: 0, punch: 0, copiedAt: -1 })
  for (const trap of g.traps) trap.on = false
  g.cheer = g.hidden = g.me.shield = g.me.fast = 0
  g.broth.left = 0
  g.nests.fill(nestHold)
  for (const place of g.areas) Object.assign(place, { hold: lampHold, warm: 0, hurt: 9 })
}

/** Leaving in the middle of a wave: it can be tried again with the friends it began with, less those only its own light could pay for. */
export function callOff(g: Guard): void {
  g.rest = 0
  g.carrying = null
  if (g.phase !== 'wave') return
  tidy(g)
  g.broth.full = g.level.map === 2
  g.phase = 'calm'
  g.lamps = g.before.lamps
  for (let i = g.posts.length - 1; i >= 0 && worth(g) > g.before.worth; i--) g.posts[i].on = false
  g.light = Math.max(0, g.before.worth - worth(g))
}

export const stars = (g: Guard): 0 | 1 | 2 | 3 => g.phase === 'won' ? Math.max(0, Math.min(lampCount, g.lamps)) as 0 | 1 | 2 | 3 : 0
export const keep = (g: Guard): Kept[] => g.posts.filter(({ on }) => on).map(({ id, hx, hz, yaw }) => ({ id, x: hx, z: hz, yaw }))
