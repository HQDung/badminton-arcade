// Guarding the house by the gate: friends stand wherever they are put and fight by
// themselves, the player walks and swings, zombies come only once a level is started.
// Metres and seconds, in the places of otherSide.ts; forward of a yaw is (-sin, -cos).
// Everything a fight needs is made here once, so a step allocates nothing.
import { chapterOfFriend, friendOf, type FighterId } from '../../../friends.ts'
import { plain, type Blow, type Hero } from './heroes.ts'
import { roam } from './roam.ts'
import { holeRoutes, pack, pickHoles, warn } from './holes.ts'
import { allWays, areaAt, areas, nestSpots, brothFlood, holdGround, useGround, inWater, layouts, otherGate, otherRoute, brokenNow, setFlood, settleOver, shutNow, shutWays, useMap, walkWays, ways, type Ground, type MapId } from '../../../otherSide.ts'
import { drowned, floodEnds, floodWarn } from '../../../flood.ts'
import { newCulms, upright } from './culms.ts'
import { lanternLight, newLanterns } from './jungle.ts'
import { prices } from './levels.ts'
import { circleOf, skillOf } from './skills.ts'
import type { Point } from '../../../walkmap'
import { canStand, lostLand, walled } from './stand.hot.ts'

export { canStand, lostLand }

/** `ways` are the ones they take, of otherSide.ts. */
export type Level = { id: number; map: MapId; ways: readonly number[]; /** Ways and places beyond the map's own three, for as many people more (moreWays.ts). */ extra?: number; /** No ways: each zombie wanders to the gate by itself (roam.ts). */ free?: true; /** The map lies in ruins and three places round the gate are held (brokenGarden.ts). */ broken?: true; /** The ground is full of holes and they climb out of them in packs (holes.ts). */ holes?: true; /** The dam has burst: the water rises after every rush but the last (flood.ts). */ dam?: true; /** A storm brings the bamboo down (culms.ts). */ windy?: true; /** Nothing is seen but by the light of the lanterns one carries about (jungle.ts). */ night?: true; light: number; /** Light in one drop, where it is less than `dropLight`. */ drop?: number; /** Bites each place takes, where it is fewer than its number of places gives (`toughOf`). */ bites?: number; /** How many times what its kind takes a zombie takes here: they are drawn bigger for it, and a push moves them that much less. */ thick?: number; /** How many times as long friends rest here: the later the level, the more is left to the rackets. */ weary?: number; gap: number; lotus: number; /** How often they come all at once. */ rushes: number; crowd: { size: number; tough: number; hat?: number; bucket?: number; fast?: number; big?: number; boss?: number } }
export type Mate = { id: FighterId; hearts: 1 | 2 | 3; lent: boolean }
export type Phase = 'calm' | 'wave' | 'won' | 'lost'
export type FoeKind = 'thuong' | 'toc' | 'non' | 'xo' | 'nhanh' | 'to' | 'trum'

export const foeKinds: Record<FoeKind, { hp: number; speed: number }> = { thuong: { hp: 3, speed: 1.6 }, toc: { hp: 6, speed: 1.25 }, non: { hp: 3, speed: 1.6 }, xo: { hp: 3, speed: 1.3 }, nhanh: { hp: 2, speed: 2.5 }, to: { hp: 14, speed: 1.05 }, trum: { hp: 45, speed: 0.8 } }
/** What a hat takes (melons only) and what a bucket takes (every blow) before the zombie feels it. */
export const armorOf: Record<FoeKind, number> = { thuong: 0, toc: 0, non: 2, xo: 5, nhanh: 0, to: 0, trum: 0 }
// There is no limit on friends: the light is what says how many. These are only what is set out to begin with.
const startPosts = 12
export const mostFoes = 20
/** How many are about at once: fewer on the first map, which one person is to hold alone. */
const foesOn = (level: Level) => level.id > 1 ? mostFoes : 14
export const downFor = 3
/** Seconds nobody bites whoever has just got up, for they get up right where they fell. */
export const upSafe = 2.5
export const swingRest = 0.42
export const swingHits = 0.14
/** Metres the racket gets, and how near a nest has to be. */
export const racketFar = 1.6, nestFar = racketFar * Math.SQRT2
/** Whoever wears Goku throws a beam instead of swinging a racket: how many metres it goes and to each side of its middle, from when until when it
 *  strikes and how often, and seconds until the next one. */
export const beam = { far: 10, wide: 0.9, from: 0.6, until: 1.5, every: 0.3, rest: 1.95 }
/** Whoever wears Harry shoots instead (owner, 2027-01-02), `far` metres, `from` and `rest` as with the beam. The big button has three golden bullets for
 *  the three nearest, back after `again` seconds; the small one at the top of the arc shoots single ones at the nearest, at any time. `ahead` is how far
 *  to the side a bullet may go, as a cosine. */
export const gun = { far: 8, from: 0.18, rest: 0.64, again: 6, bullets: 3, ahead: 0.3 }
/** Seconds between two blows of somebody, and until one lands. */
export const nextBlow = (me: Me) => me.hero.beam ? beam.rest : me.hero.gun ? gun.rest : swingRest
export const landsAt = (me: Me) => me.hero.beam ? beam.from : me.hero.gun ? gun.from : swingHits
/** The three golden bullets are there. */
export const charged = (me: Me) => !!me.hero.gun && me.charge >= gun.again
export const blowOf = (me: Me): Blow => me.hero.beam ? 'beam' : me.hero.gun ? 'shots' : 'racket'
/** Whether the big button has to wait. The racket is back before anybody sees it. */
export const rests = (me: Me) => me.hero.gun ? !charged(me) : !!me.hero.beam && me.swing < beam.rest
/** Whom the bullets fly to, the nearest first, as places in `foes`; returns how many. Nobody behind whoever shoots or behind a wall. */
export function targets(g: Guard, me: Me, out: Int16Array): number {
  const ax = -Math.sin(me.yaw), az = -Math.cos(me.yaw), most = me.triple ? gun.bullets : 1
  let found = 0
  for (; found < most; found++) {
    let near = gun.far, who = -1
    for (let i = 0; i < g.foes.length; i++) {
      const foe = g.foes[i], x = foe.x - me.x, z = foe.z - me.z, d = Math.hypot(x, z)
      if (!foe.on || foe.safe || foe.hp <= 0 || d >= near || x * ax + z * az < d * gun.ahead || found > 0 && out[0] === i || found > 1 && out[1] === i || walled(me.x, me.z, foe.x, foe.z, 0)) continue
      near = d
      who = i
    }
    if (who < 0) break
    out[found] = who
  }
  return found
}
/** How far ahead a friend is carried. */
export const armsLength = 1.35
/** A friend fighting on the map it was met on: it suits the place. The lotus, which makes the light, is left out. */
export const atHome = (id: FighterId, level: Level) => id !== 'sen' && chapterOfFriend({ id: friendOf(id) }) === level.map
/** How much longer a friend far from its own map rests. */
export const slower = 1.5
/** How many maps after this one a friend was met. The lotus and the lesson know nothing of it. */
export const mapsAhead = (id: FighterId, level: Level) => id === 'sen' || !level.map ? 0 : Math.max(0, chapterOfFriend({ id: friendOf(id) }) - level.map)
/** How much quicker than those who suit the map a friend from a later one is, for each map it is ahead (owner, 2026-12-31: small even steps, without end). */
export const later = 0.05
/** Those who stop zombies, lure them or send them back. From a later map none of them is ever quicker than its own `rest`, or
 *  the zombies would stand there for good and the level would never end. */
const holders: ReadonlySet<FighterId> = new Set<FighterId>(['sauRieng', 'plant:duoc', 'plant:mo', 'plant:bui', 'plant:duongxi', 'animal:cong', 'animal:vang', 'animal:sutu', 'ghost:giay', 'ghost:thay'])
/** Seconds a friend rests between two goes. Those who suit the map are back about four times as fast as the others, those from later maps faster still.
 *  The lesson and the lotus are left as they are, and one on `loan` has not been earned: it gains nothing by its map. */
export function restOf(id: FighterId, level: Level, loan = false) {
  if (id === 'sen') return level.lotus
  const ahead = loan ? 0 : mapsAhead(id, level)
  const own = skillOf(id).rest, rest = own * (ahead ? 0.35 / (1 + later * ahead) : atHome(id, level) ? 0.35 : level.map ? slower : 1) * (level.weary ?? 1)
  return ahead && holders.has(id) ? Math.max(own, rest) : rest
}
/** How many percent quicker one from a later map really is here than it would be if it suited the map: nothing for a holder at its limit. */
export const aheadBy = (id: FighterId, level: Level) => mapsAhead(id, level) ? Math.max(0, Math.round((skillOf(id).rest * 0.35 * (level.weary ?? 1) / restOf(id, level) - 1) * 100)) : 0
/** Whether somebody has this friend only on loan. */
function onLoan(g: Guard, id: FighterId, by: number) {
  const { mates } = g.people[by]
  for (let i = 0; i < mates.length; i++) if (mates[i].id === id) return mates[i].lent
  return false
}
/** How much longer every one more of the same friend makes each of them rest, as a share of one's own rest: little for
 *  those who suit the map or come from a later one. No friend alone is weaker for it, and a crowd of one kind never adds up to much. */
export const crowding = { home: 0.1, away: 0.3 }
/** The rest of a friend as it stands now, and whose it is. The lotus and the lesson are left alone. */
export function restNow(g: Guard, id: FighterId, by = 0): number {
  const loan = onLoan(g, id, by), rest = restOf(id, g.level, loan)
  if (id === 'sen' || !g.level.map) return rest
  let same = 0
  for (let i = 0; i < g.posts.length; i++) if (g.posts[i].on && g.posts[i].id === id) same++
  return rest * (1 + Math.max(0, same - 1) * (atHome(id, g.level) || !loan && mapsAhead(id, g.level) ? crowding.home : crowding.away))
}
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
/** What a map does to a fight. In a sandstorm only those who suit the desert or come from a later map see as far as ever. On the meadow the wind carries throws further until a rush is over and shorter until the next is. */
export const reachNow = (g: Guard, id: FighterId, hearts: 1 | 2 | 3) => reachOf(id, hearts) * (storming(g) && !atHome(id, g.level) && !mapsAhead(id, g.level) ? 0.5 : 1) * (g.level.map !== 6 ? 1 : g.turn % 2 ? 0.75 : 1.25)
/** How a level breathes. It falls into as many stretches as it has rushes: in each they trickle in first, by ones, and the
 *  second half comes all at once; then nobody for a while. `gaps` are the seconds before each zombie, `ends` how many are out
 *  once each stretch is over and `rushAt` once its rush begins. In the school yard they trickle in by fours. */
export function pace({ gap, rushes, crowd, map, holes, dam }: Level, random: () => number) {
  const ends = Array.from({ length: rushes }, (_, i) => Math.round(crowd.size * (i + 1) / rushes)), rushAt = ends.map((end, i) => Math.ceil(((ends[i - 1] ?? 0) + end) / 2))
  const gaps = Array.from({ length: crowd.size }, (_, n) => {
    const turn = ends.findIndex((end) => n < end)
    // Out of holes they come in packs, close behind one another, and every new hole is told of first.
    if (holes) return n && n % pack === 0 ? warn : gap * (n > rushAt[turn] ? 0.25 : 0.45)
    // Before the water comes there is time to move whoever stands in its way.
    if (n && n === ends[turn - 1]) return dam ? floodWarn : gap * 5
    if (n > rushAt[turn]) return gap * 0.35
    return gap * (map === 7 ? n % 4 ? 0.3 : 2.8 : 1.4) * (0.75 + random() * 0.5)
  })
  return { gaps, ends, rushAt }
}
/** Who the nth is: the strong ones come in the rushes, the strongest last, and the chief at the very end. */
export function lineUp({ crowd: { size, tough, hat = 0, bucket = 0, fast = 0, big = 0, boss = 0 } }: Level, ends: readonly number[]): FoeKind[] {
  const out = Array.from({ length: size }, (): FoeKind => 'thuong'), last = [...ends].reverse(), places: number[] = []
  for (let back = 1; places.length < size; back++) last.forEach((end, i) => { if (end - back >= (last[i + 1] ?? 0)) places.push(end - back) })
  const strong = ([['trum', boss], ['to', big], ['toc', tough], ['xo', bucket], ['non', hat], ['nhanh', fast]] as const).flatMap(([kind, many]) => Array.from({ length: many }, () => kind))
  strong.slice(0, size).forEach((kind, i) => { out[places[i]] = kind })
  return out
}
/** The hole that is lit now, for the pack that is about to come, or -1. */
export const openingHole = (g: Guard) => g.level.holes && g.phase === 'wave' && g.sent < g.kinds.length && g.sent % pack === 0 && g.wait <= warn ? g.opens[g.sent / pack] : -1
/** Seconds until the water rises, or 0 while it is not on its way. */
export const risesIn = (g: Guard) => g.level.dam && g.phase === 'wave' && g.turn < floodEnds.length && g.sent < g.kinds.length && g.sent === g.ends[g.turn] ? Math.max(0.01, g.wait) : 0
/** Whether this ground goes under when the water rises next. */
export const goesUnder = (g: Guard, x: number, z: number) => !!g.level.dam && drowned(x, z, g.turn + 1) && !inWater(x, z)
/** The water comes: whoever stands in it goes home with all their light. On a lily pad one floats. */
function rise(g: Guard) {
  g.washed = 0
  setFlood(Math.min(g.turn, floodEnds.length))
  for (const post of g.posts) {
    if (!post.on || !inWater(post.hx, post.hz) || onPad(g, post.hx, post.hz)) continue
    post.on = false
    g.light += post.paid
    g.washed++
    g.sinceWashed = 0
  }
}
/** Rushes that have begun. */
export const rushesBegun = (g: Guard) => g.phase === 'wave' && g.sent > g.rushAt[g.turn] ? g.turn + 1 : g.turn
/** On the floating market the boats move: after every rush they come by the next ways along. */
export const wayNow = (g: Guard, way: number) => g.level.map === 8 && !g.level.free ? (way + g.turn) % Math.max(3, g.level.ways.length) : way
/** The ways a level never comes by; none where there are no ways, where they turn after every rush, and in the lesson. */
export const closedWays = ({ map, ways: taken, free }: Level) => free || map === 8 ? [] : layouts[map].ways.flatMap((_, way) => taken.includes(way) ? [] : [way])
/** Whether zombies come by a way of the map now. The map shows these ways and no others. */
export function wayOpen(g: Guard, way: number) {
  if (!g.level.free) for (let i = 0; i < g.level.ways.length; i++) if (wayNow(g, g.level.ways[i]) === way) return true
  return false
}
/** Whether a place is to be held: one that an open way leads past, or any where there are no ways or where they turn. */
export function placeOpen(g: Guard, area: number) {
  if (g.level.free || g.level.map === 8) return true
  for (let i = 0; i < g.level.ways.length; i++) {
    const past = passes[g.level.ways[i]]
    for (let k = 0; k < past.length; k++) if (past[k].area === area) return true
  }
  return false
}
/** How many places still stand. With the last of them the level is lost. */
export function placesLeft(g: Guard) {
  let left = 0
  for (let i = 0; i < g.areas.length; i++) if (g.areas[i].hold > 0 && placeOpen(g, i)) left++
  return left
}
/** Whether a place is held at any time in this level; those that are not have nothing to guard and no lamp. */
export function placeHeld(area: number) {
  const shut = shutNow()
  if (!shut.length) return true
  for (let way = 0; way < passes.length; way++) if (!shut.includes(way)) for (let k = 0; k < passes[way].length; k++) if (passes[way][k].area === area) return true
  return false
}
/** Which nest a zombie of the dry safari rises from: without ways, every third route begins at the same one. */
export const nestNow = (g: Guard, way: number) => g.level.free ? way % g.nests.length : way

/** What happened since `news` was last cleared, for the sounds, the sparks and the HUD. */
export const news = { rung: 1, hit: 2, bite: 4, knocked: 8, woke: 16, lost: 32, drop: 64, won: 128, placed: 256, taken: 512, relit: 1024, rush: 2048 } as const

/** Metres from each turn of each way to the gate. */
const measure = () => ways.map((way) => way.map((_, i) => way.slice(i + 1).reduce((sum, p, k) => sum + Math.hypot(p.x - way[i + k].x, p.z - way[i + k].z), 0)))

/** Bites a place takes before it falls: the fewer there are, the more each. In the lesson it only has to fall slowly enough to be watched. */
export const toughOf = (level: Level, held: number) => level.map === 0 ? 26 : level.bites ?? [0, 10, 7, 5, 4][Math.min(held, 4)]
/** How many zombies stay where a place has fallen. */
export const mostCamped = 3
/** Light for each place that is held. */
export const heldLight = 10
/** Light in one drop, unless the level gives less. */
export const dropLight = 25
export const thickOf = (level: Level) => level.thick ?? 1
export const dropOf = (level: Level) => level.drop ?? dropLight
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
/** The ground one fight is on and what was measured on it. Whoever runs several fights holds one for each, and holds it again
 *  after every step, for water may have risen. */
export type Field = { ground: Ground; togo: typeof togo; passes: typeof passes }
export const holdField = (): Field => ({ ground: holdGround(), togo, passes })
export function useField(field: Field) {
  useGround(field.ground)
  togo = field.togo
  passes = field.passes
}

/** A place to hold: bites it still takes, and seconds since it was last bitten. */
export type Place = { hold: number; hurt: number }
export type Foe = {
  on: boolean; kind: FoeKind; x: number; z: number; yaw: number; hp: number; armor: number
  // Which way it takes, the turn it is walking to, how far to the side of the way it keeps, and metres left to the gate.
  way: number; leg: number; side: number; far: number
  // Off its way, to a place that still stands: which one, or -1, and how it gets there. The fallen place it stays at, or -1, and its spot there.
  goal: number; trail: readonly Point[] | null; camp: number; campX: number; campZ: number
  // Nobody can touch it: it stays at a fallen place, or walks through the lane of one.
  safe: boolean
  // Seconds into its bite, left standing still, left stuck to others, and since it was last hurt.
  bite: number; still: number; linked: number; hurt: number
  pushX: number; pushZ: number
  // The least it has had left to go, and seconds since it came any closer.
  best: number; stuck: number
  // What friends have done to it, in seconds: slowed, walking back, ridden, drawn to a spot, dancing, hanging, iced, stung,
  // glowing, past caring about friends, held where it stands. Bites that will miss, and a mark for a double blow.
  slow: number; back: number; ridden: number; lure: number; lureX: number; lureZ: number; dance: number; hung: number;  sting: number
  glow: number; calm: number; held: number; miss: number; mark: boolean; /** Seconds still to climb out of the ground, or down a tree when `down`. */ rise: number; down: boolean
}
export type Trap = { on: boolean; kind: 'pit' | 'wall' | 'decoy'; x: number; z: number; wide: number; left: number; hits: number }
export type Post = {
  on: boolean; id: FighterId; hearts: 1 | 2 | 3; x: number; z: number; yaw: number; /** Whose it is, by their order in `people`. */ by: number
  // Which place it stands in, or -1.
  area: number
  hits: number; asleep: boolean
  // Seconds to its next go and since its last, and where that went.
  wait: number; act: number; aimX: number; aimZ: number
  // The light it took, its goes used since the last rush, light it holds, and what other friends lend it.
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
  // What their skin gives them, and whether they have transformed.
  hero: Hero; changed: boolean
  // Seconds since the three bullets went off, and whether the shot on its way is that one.
  charge: number; triple: boolean
  // Seconds safe after a bite, and of rest indoors; metres a second a bite shoves.
  safe: number; mend: number; pushX: number; pushZ: number
  // Bites a friend takes for them, and seconds they run twice as fast.
  shield: number; fast: number
  // Their own friends, whom they carry, and which lantern, or -1.
  mates: readonly Mate[]; carrying: FighterId | null; bearing: number
  // Whether their phone answers; once `gone` they never come back and what is theirs is everybody's.
  here: boolean; gone: boolean
  // What happened to them alone, where several play.
  news: number
}
/** How many can play one level together. */
export const mostPeople = 8
/** The most places a level has to hold: the three of its map and the one of moreWays.ts. From the fifth person on several share one. */
export const mostPlaces = 4
/** Where each of them stands at first: two rows inside the gate, metres from its middle. */
const firstAt = [[0, -7], [1.2, -7], [-1.2, -7], [2.4, -7], [-2.4, -7], [0, -8.4], [1.2, -8.4], [-1.2, -8.4]] as const
export type Guard = {

  // Seconds since a place last fell.
  struck: number
  // Which of `foes` leads the others through the gate once all is lost, or -1; and a good spot for a first friend while one is wanted.
  through: number; hint: Point | null
  // Seconds of fighting on the desert and in the storm of the bamboo forest.
  blown: number
  level: Level; phase: Phase; turn: number; light: number
  // Bites each place takes, and stars earned by how little they were bitten.
  tough: number; score: 0 | 1 | 2 | 3
  // How many are out, seconds to the next one, and how many have fallen.
  sent: number; wait: number; fallen: number
  foes: Foe[]; posts: Post[]; shots: Shot[]; fires: Fire[]; drops: Drop[]; broth: Broth; areas: Place[]; news: number
  /** Everybody who plays, one or up to `mostPeople`. `me` is the one of this device; a server makes it whoever does something now.
   *  `mates`, `carrying` and `bearing` are those of `me`. */
  people: Me[]; me: Me; mates: readonly Mate[]; carrying: FighterId | null; bearing: number
  // Lily pads afloat, which stone lanterns are lit, and the blows each nest still takes.
  pads: Point[]; lit: boolean[]; nests: number[]
  /** Tall bamboo: `upright`, or seconds since each began to fall (culms.ts). */
  culms: number[]
  /** The lanterns of a level in the dark, and which of them one carries is in `Me` (jungle.ts). */
  lanterns: Point[]
  /** The hole of each pack, where the ground is full of them. */
  opens: number[]
  // The way, the side and the kind of each zombie to come, the seconds before it, and where the stretches of the round end and rush.
  order: number[]; sides: number[]; kinds: FoeKind[]; gaps: number[]; ends: number[]; rushAt: number[]
  // Pits, walls and paper doubles; seconds friends rest twice as fast, and are not seen; .
  traps: Trap[]; cheer: number; hidden: number
  // In the lesson they walk past the lamps, straight to the friends.
  past: boolean
  // How many friends the water has sent home, and seconds since the last of them.
  washed: number; sinceWashed: number
}

const many = <T>(count: number, make: () => T) => Array.from({ length: count }, make)

const newDrop = (): Drop => ({ on: false, x: 0, z: 0, t: 0 })

const newFire = (): Fire => ({ on: false, x: 0, z: 0, wide: 0, left: 0 })
const newShot = (): Shot => ({ on: false, id: 'duaHau', hearts: 1, x0: 0, z0: 0, x1: 0, z1: 0, x: 0, z: 0, t: 0, long: 1, back: false, left: 0, met: 0 })
const newPost = (): Post => ({ on: false, id: 'duaHau', hearts: 1, x: 0, z: 0, yaw: 0, by: 0, area: -1, hits: 0, asleep: false, wait: 0, act: 9, aimX: 0, aimZ: 0, paid: 0, used: 0, stored: 0, hx: 0, hz: 0, tx: 0, tz: 0, go: 0, met: 0, safe: 0, hidden: 0, farther: 0, fartherFor: 0, copiedAt: -1, punch: 0, swung: 0 })
export const calmed = { slow: 0, back: 0, ridden: 0, lure: 0, lureX: 0, lureZ: 0, dance: 0, hung: 0, sting: 0, glow: 0, calm: 0, held: 0, miss: 0, mark: false, rise: 0, down: false, goal: -1, trail: null as readonly Point[] | null, camp: -1, campX: 0, campZ: 0, safe: false }
const newTrap = (): Trap => ({ on: false, kind: 'pit', x: 0, z: 0, wide: 0, left: 0, hits: 0 })
const newMe = (mates: readonly Mate[]): Me => ({ x: otherGate.x, z: -7, yaw: 0, power: plain.power, down: 0, swing: 9, hero: plain, changed: false, charge: 0, triple: false, safe: 0, mend: 0, pushX: 0, pushZ: 0, shield: 0, fast: 0, mates, carrying: null, bearing: -1, here: true, gone: false, news: 0 })
/** Where one begins: right inside the great gate. */
export const gateStart: Point = { x: otherGate.x, z: firstAt[0][1] }
/** One more who plays along, with friends of their own, beside whoever is there. */
export function join(g: Guard, mates: readonly Mate[]): Me | null {
  if (g.people.length >= mostPeople) return null
  const [dx, z] = firstAt[g.people.length], me = newMe(mates), at = settleOver({ x: otherGate.x + dx, z })
  me.x = at.x
  me.z = at.z
  g.people.push(me)
  return me
}
/** Whether whoever acts now may lift this one or take it away: their own, and what somebody left behind for good. */
export const mine = (g: Guard, post: Post): boolean => g.people[post.by] === g.me || g.people[post.by].gone
export function createGuard(level: Level, mates: readonly Mate[], seed = 1): Guard {
  useMap(level.map)
  let state = seed >>> 0
  const random = () => {
    state = (state + 0x6d2b79f5) >>> 0
    let t = Math.imul(state ^ (state >>> 15), state | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  // The ways it does not come by are shut, as if they had never been there.
  shutWays(closedWays(level), level.broken, level.extra)
  setFlood(level.dam ? 0 : -1)
  const total = level.crowd.size, order: number[] = []
  // Each takes another way until all have been taken, so that no side stays quiet.
  const opens = level.holes ? pickHoles(total, random) : []
  walkWays(level.holes ? holeRoutes(total, opens, random) : level.free ? roam(total, random) : allWays(level.map).slice(0, layouts[level.map].ways.length + (level.extra ?? 0)))
  togo = measure()
  passes = lead()
  // Without ways each has a route of its own.
  if (level.free) for (let i = 0; i < total; i++) order.push(i)
  while (order.length < total) for (const left = [...level.ways]; left.length;) order.push(left.splice(Math.floor(random() * left.length), 1)[0])
  const sides = many(total, () => level.free ? 0 : (random() - 0.5) * 0.8), beat = pace(level, random)
  const me = newMe(mates)
  const g: Guard = {
    people: [me], me,
    get mates() { return this.me.mates }, set mates(to) { this.me.mates = to },
    get carrying() { return this.me.carrying }, set carrying(to) { this.me.carrying = to },
    get bearing() { return this.me.bearing }, set bearing(to) { this.me.bearing = to },
    level, phase: 'calm', turn: 0, light: level.light, tough: 1, score: 0, sent: 0, wait: 0, fallen: 0,
    foes: many(foesOn(level), (): Foe => ({ on: false, kind: 'thuong', x: 0, z: 0, yaw: 0, hp: 0, armor: 0, way: 0, leg: 0, side: 0, far: 0, bite: 0, still: 0, linked: 0, hurt: 9, pushX: 0, pushZ: 0, best: 0, stuck: 0, ...calmed })),
    posts: many(startPosts, newPost),
    shots: many(24, newShot),
    fires: many(6, newFire),
    drops: many(24, newDrop), broth: { full: level.map === 2, left: 0 },
    areas: areas.map(() => ({ hold: 1, hurt: 9 })),
    pads: [], lit: level.map === 4 ? layouts[4].stones.map(() => false) : [], nests: level.map === 5 ? nestSpots.slice(0, 3 + (level.extra ?? 0)).map((_, way) => shutNow().includes(way) ? 0 : nestHold) : [],
    traps: many(12, newTrap), cheer: 0, hidden: 0, past: false,
    news: 0, struck: 9, through: -1, hint: null, blown: 0, order, sides, kinds: lineUp(level, beat.ends), ...beat, opens, washed: 0, sinceWashed: 9, culms: newCulms(level.map), lanterns: newLanterns(level.night),
  }
  g.tough = toughOf(level, placesLeft(g))
  for (const place of g.areas) place.hold = g.tough
  return g
}

export function ring(g: Guard): boolean {
  if (g.phase !== 'calm' || g.me.down) return false
  g.phase = 'wave'
  g.sent = 0
  g.turn = 0
  g.wait = g.level.holes ? warn : 0.6
  g.washed = 0
  g.news |= news.rung
  return true
}

/** The lotus only makes light and the buffalo only ploughs: neither holds anybody up. */
const fights = (id: FighterId) => id !== 'sen' && id !== 'animal:trau'
/** Before a level: nobody who fights stands yet, and there is light for one who does. */
export const needsFriend = (g: Guard): boolean => g.phase === 'calm' && !g.posts.some(({ on, id }) => on && fights(id))
  && g.people.some((me) => !me.gone && me.mates.some(({ id }) => fights(id) && (me.carrying === id || g.light >= prices[id])))
/** How far before a lamp a friend holds the zombies off it, and how near a way runs to a lamp it passes. */
const before = 4, passing = 6
/** On the wide empty map of the lesson the plots lie further out, one on each side of the way: the ring of the
 *  lamp, the plot with its arrows and the circle of a friend must never lie over one another, and even a reach of 3 m still covers the way. */
const lessonBefore = 7.5, sides = [1.4, -1.4, 0] as const, lessonSides = [2.15, -2.15] as const
/** Where a first friend does well: beside the way that is used first, between the zombies and the last place to hold before the gate. */
export function goodSpot(g: Guard): Point | null {
  const way = ways[g.level.ways[0]], lesson = g.level.map === 0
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
      if (lamp && off < best) { best = off; left = lesson ? lessonBefore : before } else left -= 0.5
      if (!lamp || left > 0) continue
      for (const side of lesson ? lessonSides : sides) {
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
  g.bearing = -1
  g.carrying = id
  return true
}

/** Keeps a free place for one more friend, and something to throw, burn or drop for everyone who stands. */
export function makeRoom(g: Guard) {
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
  Object.assign(g.posts.find((p) => !p.on)!, { on: true, id, hearts: mate.hearts, x, z, yaw, by: g.people.indexOf(g.me), area: areaAt(x, z), hits: 0, asleep: false, wait: id === 'sen' ? g.level.lotus : 0.1, act: 9, aimX: x, aimZ: z, paid: cost, used: 0, stored: 0, hx: x, hz: z, go: 0, met: 0, safe: 0, hidden: 0, farther: 0, fartherFor: 0, copiedAt: -1, punch: 0, swung: 0 })
  makeRoom(g)
  g.light -= cost
  g.carrying = null
  g.news |= news.placed
  return true
}

/** Takes one up again, for all its light. Where water rises or bamboo comes down, during the fight as well. */
export function lift(g: Guard, index: number): boolean {
  const post = g.posts[index]
  if (g.phase !== 'calm' && !((g.level.dam || g.level.windy) && g.phase === 'wave') || g.me.down || !post?.on || !mine(g, post)) return false
  post.on = false
  g.bearing = -1
  g.light += post.paid
  g.carrying = post.id
  return true
}

export const drop = (g: Guard): void => { g.carrying = null }

/** Takes one away for good, for all its light, whether or not they are coming. */
export function pull(g: Guard, index: number): boolean {
  const post = g.posts[index]
  if ((g.phase !== 'calm' && g.phase !== 'wave') || g.me.down || !post?.on || !mine(g, post)) return false
  post.on = false
  g.light += post.paid
  return true
}

/** Towards the nearest zombie all round that the blow gets to, so that one only has to press (owner, 2027-01-02); the racket turns to a nest when
 *  there is none. It follows them until the blow lands. */
export function aim(g: Guard, me: Me) {
  let near = me.hero.beam ? beam.far : me.hero.gun ? gun.far : racketFar, found = false
  const look = (atX: number, atZ: number) => {
    const x = atX - me.x, z = atZ - me.z, d = Math.hypot(x, z)
    if (d >= near || walled(me.x, me.z, atX, atZ, 0)) return
    near = d
    found = true
    me.yaw = Math.atan2(-x, -z)
  }
  for (const foe of g.foes) if (foe.on && !foe.safe && foe.hp > 0) look(foe.x, foe.z)
  if (found || me.hero.beam) return
  near = me.hero.gun ? gun.far : nestFar
  g.nests.forEach((left, i) => { if (left > 0) look(nestSpots[i].x + (g.turn % 2 ? 4 : -4), nestSpots[i].z) })
}

/** The big button's blow, or with `single` one bullet of a pistol. */
export function swing(g: Guard, single = false): boolean {
  if (g.me.hero.gun ? !single && !charged(g.me) : single) return false
  if (g.me.down || g.carrying || g.bearing >= 0 || g.me.swing < nextBlow(g.me)) return false
  g.me.swing = 0
  g.me.triple = !!g.me.hero.gun && !single
  if (g.me.triple) g.me.charge = 0
  aim(g, g.me)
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
/** Whether whoever stands there can be seen: always, but in the dark of the cemetery and of the jungle at night. Runs every frame. */
export function seenAt(g: Guard, x: number, z: number): boolean {
  if (g.level.map !== 4 && !g.level.night) return true
  if (within(x, z, otherGate, gateLight)) return true
  for (let i = 0; i < g.people.length; i++) if (!g.people[i].gone && within(x, z, g.people[i], ownLight)) return true
  for (let i = 0; i < g.lanterns.length; i++) if (within(x, z, g.lanterns[i], lanternLight)) return true
  const { stones } = layouts[4]
  for (let i = 0; i < stones.length; i++) if (g.lit[i] && within(x, z, stones[i], stoneLight)) return true
  for (let i = 0; i < g.areas.length; i++) if (g.areas[i].hold > 0 && placeHeld(i) && within(x, z, areas[i].lamp, lampLight)) return true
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
/** Where the nest of a way lies now: it creeps from one side to the other after every rush. */
export const nestAt = (g: Guard, i: number): Point => ({ x: nestSpots[i].x + (g.turn % 2 ? 4 : -4), z: nestSpots[i].z })

/** Nothing of a fight left lying about, everybody awake and every lamp burning. */
export function tidy(g: Guard): void {
  for (const list of [g.foes, g.shots, g.fires, g.drops]) for (const thing of list) thing.on = false
  for (const post of g.posts) if (post.go) Object.assign(post, { x: post.hx, z: post.hz, go: 0 })
  for (const post of g.posts) Object.assign(post, { hits: 0, asleep: false, used: 0, safe: 0, hidden: 0, farther: 0, fartherFor: 0, punch: 0, copiedAt: -1 })
  for (const trap of g.traps) trap.on = false
  g.cheer = g.hidden = 0
  for (const me of g.people) me.shield = me.fast = 0
  g.broth.left = g.blown = 0
  g.culms.fill(upright)
  g.nests.fill(nestHold)
  for (const place of g.areas) Object.assign(place, { hold: g.tough, hurt: 9 })
}

/** Off its way to the nearest place that still stands. Asked once as a zombie sets out, never every frame. */
export function setOff(g: Guard, foe: Foe): void {
  let goal = -1, best = Infinity
  areas.forEach(({ lamp }, i) => {
    const d = Math.hypot(lamp.x - foe.x, lamp.z - foe.z)
    if (g.areas[i].hold > 0 && placeOpen(g, i) && d < best) { goal = i; best = d }
  })
  if (goal < 0) return
  const from = { x: foe.x, z: foe.z }
  Object.assign(foe, { goal, trail: [from, ...otherRoute(from, areas[goal].lamp)], leg: 1, side: 0, best: Infinity, stuck: 0 })
}

/** A rush is over and nobody comes for a while: friends wake and may use up their skills again, broken nests rise, and every place still held pays. */
export function breathe(g: Guard): void {
  g.turn++
  for (const post of g.posts) Object.assign(post, { hits: 0, asleep: false, used: 0 })
  g.nests.forEach((_, way) => { g.nests[way] = shutNow().includes(way) ? 0 : nestHold })
  // What the storm brought down stays down.
  if (!g.level.windy) g.culms.fill(upright)
  payHeld(g)
  if (g.level.dam) rise(g)
}
/** Light for each place that is still held. */
export function payHeld(g: Guard): void {
  g.areas.forEach(({ hold }, i) => { if (hold > 0 && placeOpen(g, i)) g.light += heldLight })
}

export const stars = (g: Guard): 0 | 1 | 2 | 3 => g.phase === 'won' ? g.score : 0
