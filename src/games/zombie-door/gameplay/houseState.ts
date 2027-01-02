// A fight as numbers, ten times a second from the room to every phone, and back into a `Guard` there.
import type { FighterId } from '../../../friends.ts'
import { floodNow, setFlood } from '../../../otherSide.ts'
import { foeKinds, makeRoom, news, type Foe, type FoeKind, type Guard, type Me, type Trap } from './guard.ts'
import type { HouseState } from './houseProtocol.ts'

const kinds = Object.keys(foeKinds) as FoeKind[]
const traps: readonly Trap['kind'][] = ['pit', 'wall', 'decoy']
const cm = (n: number) => Math.round(n * 100) / 100
/** Timers since something happened say no more than "a while ago" beyond this. */
const old = (n: number) => cm(Math.min(9, n))
/** What a zombie seldom has: sent as pairs of its place in this list and its value, only when there is any. */
const seldom = ['bite', 'still', 'linked', 'slow', 'dance', 'hung', 'sting', 'glow', 'held', 'rise', 'campX', 'campZ', 'armor'] as const satisfies readonly (keyof Foe)[]

/** What the room knows of a person besides their fight: how often it has put them somewhere, and the last of their deeds it has heard. */
export type Heard = { at: number; seq: number }

export function writeState(g: Guard, heard: readonly Heard[], round: number, tick: number): HouseState {
  const out: HouseState = {
    type: 'house_state', round, tick, phase: g.phase, light: g.light, news: g.news,
    now: [g.turn, g.sent, cm(g.wait), g.fallen, g.score, old(g.struck), g.through, cm(g.blown), floodNow(), g.washed, old(g.sinceWashed)],
    people: g.people.map((me, i) => [cm(me.x), cm(me.z), cm(me.yaw), me.power, cm(me.down), old(me.swing), cm(me.pushX), cm(me.pushZ), me.shield, cm(me.fast), me.carrying ?? '', me.bearing, me.here ? 1 : 0, me.gone ? 1 : 0, me.news, heard[i].at, heard[i].seq, me.changed ? 1 : 0, old(me.charge), me.triple ? 1 : 0]),
    foes: g.foes.flatMap((foe, i) => foe.on ? [[i, kinds.indexOf(foe.kind), cm(foe.x), cm(foe.z), cm(foe.yaw), cm(foe.hp), old(foe.hurt), foe.camp, (foe.mark ? 1 : 0) + (foe.down ? 2 : 0) + (foe.safe ? 4 : 0),
      ...seldom.flatMap((key, k) => foe[key] ? [k, cm(foe[key])] : [])]] : []),
    posts: g.posts.flatMap((post, i) => post.on ? [[i, post.id, post.hearts, cm(post.x), cm(post.z), cm(post.yaw), post.by, post.area, post.asleep ? 1 : 0, old(post.act), post.go, cm(post.wait), post.paid, cm(post.hx), cm(post.hz)]] : []),
    shots: g.shots.flatMap((s, i) => s.on ? [[i, s.id, cm(s.x), cm(s.z), cm(s.x0), cm(s.z0), cm(s.x1), cm(s.z1), cm(s.t), cm(s.long), s.back ? 1 : 0]] : []),
    fires: g.fires.flatMap((f, i) => f.on ? [[i, cm(f.x), cm(f.z), cm(f.wide), cm(f.left)]] : []),
    traps: g.traps.flatMap((t, i) => t.on ? [[i, traps.indexOf(t.kind), cm(t.x), cm(t.z), cm(t.wide)]] : []),
    drops: g.drops.flatMap((d, i) => d.on ? [[i, cm(d.x), cm(d.z), cm(d.t)]] : []),
    areas: g.areas.map(({ hold, hurt }) => [hold, old(hurt)]),
  }
  if (g.level.map === 2) out.broth = [g.broth.full ? 1 : 0, cm(g.broth.left)]
  if (g.pads.length) out.pads = g.pads.map(({ x, z }) => [cm(x), cm(z)])
  if (g.lit.length) out.lit = g.lit.map(Number)
  if (g.nests.length) out.nests = [...g.nests]
  if (g.culms.length) out.culms = g.culms.map(cm)
  if (g.lanterns.length) out.lanterns = g.lanterns.map(({ x, z }) => [cm(x), cm(z)])
  return out
}

/** Where things that move on their own are to be drawn next; the phone goes there smoothly instead of putting them there (houseMirror.hot.ts). */
export type Moves = { foe(i: number, x: number, z: number, yaw: number, fresh: boolean): void; post(i: number, x: number, z: number, yaw: number, fresh: boolean): void; person(i: number, x: number, z: number, yaw: number, fresh: boolean): void; shot(i: number, x: number, z: number, fresh: boolean): void; drop(i: number, x: number, z: number, fresh: boolean): void }
const there = (thing: { x: number; z: number; yaw: number }, x: number, z: number, yaw: number) => { thing.x = x; thing.z = z; thing.yaw = yaw }

/** Writes what the room says into the fight of this phone. `self` walks by themself: their place, turn, blow and whom they carry are left to
 *  whoever calls. News is added to what has not been heard yet. */
export function readState(g: Guard, state: HouseState, self: number, moves?: Moves): void {
  g.phase = state.phase
  g.light = state.light
  g.news |= state.news
  const [turn, sent, wait, fallen, score, struck, through, blown, flood, washed, sinceWashed] = state.now
  Object.assign(g, { turn, sent, wait, fallen, score, struck, through, blown, washed, sinceWashed })
  if (floodNow() !== flood) setFlood(flood)
  state.people.forEach((row, i) => {
    const me: Me | undefined = g.people[i]
    if (!me) return
    if (row[17]) me.changed = true
    const [x, z, yaw, power, down, swing, pushX, pushZ, shield, fast, , bearing, here, gone, heard] = row as number[]
    const fresh = !me.here || me.down > 0 !== down > 0
    Object.assign(me, { power, down, shield, fast, bearing, here: !!here, gone: !!gone })
    me.news |= heard
    if (heard & news.bite) { me.pushX = pushX; me.pushZ = pushZ }
    if (i === self) return
    me.swing = swing
    me.charge = Number(row[18])
    me.triple = !!row[19]
    me.carrying = (row[10] || null) as FighterId | null
    if (moves) moves.person(i, x, z, yaw, fresh)
    else there(me, x, z, yaw)
  })
  let next = 0
  for (let i = 0; i < g.foes.length; i++) {
    const foe = g.foes[i], row = state.foes[next]
    if (row?.[0] !== i) {
      // Beaten, unless it stays over a fallen place until the round ends.
      if (foe.on && foe.camp < 0 && g.phase !== 'lost') foe.hp = 0
      foe.on = false
      continue
    }
    next++
    const [, kind, x, z, yaw, hp, hurt, camp, flags, ...extra] = row, fresh = !foe.on || foe.kind !== kinds[kind]
    Object.assign(foe, { on: true, kind: kinds[kind], hp, hurt, camp, mark: !!(flags & 1), down: !!(flags & 2), safe: !!(flags & 4) })
    for (const key of seldom) foe[key] = 0
    for (let k = 0; k < extra.length; k += 2) foe[seldom[extra[k]]] = extra[k + 1]
    if (moves) moves.foe(i, x, z, yaw, fresh)
    else there(foe, x, z, yaw)
  }
  const stand = new Map(state.posts.map((row) => [row[0] as number, row]))
  while (g.posts.length <= Math.max(-1, ...stand.keys())) { g.posts.forEach((post) => { post.on = true }); makeRoom(g) }
  g.posts.forEach((post, i) => {
    const row = stand.get(i)
    if (!row) { post.on = false; return }
    const [, , hearts, x, z, yaw, by, area, asleep, act, go, wait, paid, hx, hz] = row as number[], fresh = !post.on || post.id !== row[1] || post.hx !== hx || post.hz !== hz
    Object.assign(post, { on: true, id: row[1], hearts, by, area, asleep: !!asleep, act, go, wait, paid, hx, hz })
    if (moves) moves.post(i, x, z, yaw, fresh)
    else there(post, x, z, yaw)
  })
  const fill = <T extends { on: boolean }>(list: T[], rows: readonly (readonly (number | string)[])[], write: (thing: T, row: readonly number[], id: string, was: boolean, i: number) => void) => {
    const was = list.map(({ on }) => on)
    for (const thing of list) thing.on = false
    for (const row of rows) {
      const thing = list[row[0] as number]
      if (!thing) continue
      thing.on = true
      write(thing, row as readonly number[], String(row[1]), was[row[0] as number], row[0] as number)
    }
  }
  fill(g.shots, state.shots, (s, [, , x, z, x0, z0, x1, z1, t, long, back], id, was, i) => {
    const fresh = !was || s.id !== id || s.x0 !== x0 || s.z0 !== z0
    // One that flies already keeps its own clock, or it would step back each time.
    Object.assign(s, { id, x0, z0, x1, z1, t: fresh ? t : Math.max(s.t, t), long, back: !!back })
    if (moves) moves.shot(i, x, z, fresh)
    else Object.assign(s, { x, z })
  })
  fill(g.fires, state.fires, (f, [, x, z, wide, left]) => Object.assign(f, { x, z, wide, left }))
  fill(g.traps, state.traps, (t, [, kind, x, z, wide]) => Object.assign(t, { kind: traps[kind], x, z, wide }))
  fill(g.drops, state.drops, (d, [, x, z, t], _, was, i) => {
    const fresh = !was || t < d.t - 0.5
    d.t = t
    if (moves) moves.drop(i, x, z, fresh)
    else Object.assign(d, { x, z })
  })
  state.areas.forEach(([hold, hurt], i) => Object.assign(g.areas[i], { hold, hurt }))
  if (state.broth) g.broth = { full: !!state.broth[0], left: state.broth[1] }
  g.pads = (state.pads ?? []).map(([x, z]) => ({ x, z }))
  if (state.lit) g.lit = state.lit.map(Boolean)
  if (state.nests) g.nests = state.nests
  if (state.culms) g.culms = state.culms
  state.lanterns?.forEach(([x, z], i) => Object.assign(g.lanterns[i], { x, z }))
}
