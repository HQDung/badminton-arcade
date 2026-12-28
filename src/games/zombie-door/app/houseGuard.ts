// Guarding the house while one walks about in it: takes the walker's place each frame,
// says what the one button does there, and tells the HUD only when something has changed.
import type { FighterId } from '../../../friends'
import { settleOver } from '../../../otherSide'
import { armsLength, callOff, canPick, canStand, createGuard, drop, floatPad, keep, kindle, lift, news, pick, pour, pull, putDown, ring, stars, swing, type Guard, type Kept, type Level, type Mate, type Phase, storming } from '../gameplay/guard'
import { stepGuard } from '../gameplay/guard.hot'
import { actAt, leftOf, nearestPost, stamp, standing, struckNow } from './houseGuard.hot'

export type GuardAct = 'put' | 'lift' | 'swing' | 'table' | 'book' | 'pour' | 'pad' | 'kindle'
export type GuardView = {
  act: GuardAct; level: number; wave: number; waves: number; phase: Phase; lamps: number; light: number; power: number; down: boolean
  /** Whom one carries, and whether there is room for them in front. */
  carrying: FighterId | null; room: boolean; pullable: boolean
  /** The places that have been taken, by their order in `areas` of otherSide.ts. */
  dark: readonly number[]
  /** Zombies of the wave still to fall, and whether one has just got through the gate. */
  left: number; struck: boolean
  /** Whole seconds until the next wave comes by itself, or 0. */
  rest: number
  placed: readonly FighterId[]; mates: readonly Mate[]; stars: 0 | 1 | 2 | 3; storm: boolean
}
/** Where everything is at one moment, for the map. */
export type HouseSpots = { phase: Phase; dark: number[]; friends: { id: FighterId; x: number; z: number; asleep: boolean }[]; foes: { index: number; x: number; z: number }[] }
export type Walker = { x: number; z: number; yaw: number }
export type HouseEvents = {
  view(view: GuardView | null): void
  /** Who stands where, whenever that changes. */
  kept(kept: Kept[]): void
  /** The `news` flags of guard.ts, whenever there are any. */
  happened(flags: number): void
}
export const acts: readonly GuardAct[] = ['swing', 'put', 'lift', 'table', 'book', 'pour', 'pad', 'kindle']

export function makeHouseGuard(on: HouseEvents) {
  let guard: Guard | null = null, inside = false, paused = false, book = false
  // What the HUD was last told, as numbers, so that a quiet frame makes nothing.
  let act = 0, room = false, told = -1, stood = 0, pullable = false
  const place = { x: 0, z: 0 }
  function tell(force = false) {
    const g = guard
    if (!g || !inside) return
    act = actAt(g, book)
    room = !!g.carrying && canStand(g, g.me.x - Math.sin(g.me.yaw) * armsLength, g.me.z - Math.cos(g.me.yaw) * armsLength)
    const now = stamp(g, act, room)
    const count = standing(g)
    const could = !g.carrying && !g.me.down && (g.phase === 'calm' || g.phase === 'wave') && nearestPost(g) >= 0
    if (now === told && count === stood && could === pullable && !force) return
    pullable = could
    told = now
    stood = count
    on.view({
      act: acts[act], level: g.level.id, wave: g.wave, waves: g.level.waves.length, phase: g.phase, lamps: g.lamps, light: g.light, power: g.me.power, down: g.me.down > 0,
      left: leftOf(g), struck: struckNow(g), storm: storming(g), rest: Math.ceil(g.rest),
      dark: g.areas.flatMap(({ hold }, i) => hold > 0 ? [] : [i]), carrying: g.carrying, room, pullable, placed: g.posts.filter((p) => p.on).map(({ id }) => id), mates: g.mates, stars: stars(g),
    })
  }
  function hear(g: Guard) {
    if (!g.news) return
    const flags = g.news
    g.news = 0
    on.happened(flags)
  }
  return {
    get guard() { return guard },
    /** Lays a level out, quiet, with the friends where they were. */
    start(level: Level, mates: readonly Mate[], kept: readonly Kept[], seed: number) {
      // On another map one starts from its own first place.
      const me = guard?.level.map === level.map ? guard.me : undefined
      guard = createGuard(level, mates, seed, kept)
      if (me && !me.down) Object.assign(guard.me, { x: me.x, z: me.z, yaw: me.yaw })
      tell(true)
    },
    /** Goes on with the level that was left, if it is still being held. Whoever has grown a heart meanwhile has it here too. */
    resume(level: number, mates: readonly Mate[]) {
      if (guard?.level.id !== level || guard.phase !== 'calm') return false
      guard.mates = mates
      for (const post of guard.posts) post.hearts = mates.find(({ id }) => id === post.id)?.hearts ?? post.hearts
      return true
    },
    enter() {
      inside = true
      tell(true)
    },
    leave() {
      if (!inside) return
      inside = false
      if (guard) {
        const stood = guard.posts.filter((p) => p.on).length
        callOff(guard)
        if (guard.posts.filter((p) => p.on).length !== stood) on.kept(keep(guard))
      }
      on.view(null)
    },
    setPaused(on: boolean) { paused = on },
    /** Whether the shelf has its book: only once hearts are known. */
    setBook(on: boolean) { book = on },
    spots: (): HouseSpots => ({
      phase: guard?.phase ?? 'calm',
      dark: guard ? guard.areas.flatMap(({ hold }, i) => hold > 0 ? [] : [i]) : [],
      friends: guard ? guard.posts.filter((p) => p.on).map(({ id, x, z, asleep }) => ({ id, x, z, asleep })) : [],
      foes: guard ? guard.foes.flatMap(({ on, hp, x, z }, index) => on && hp > 0 ? [{ index, x, z }] : []) : [],
    }),
    /** Where a zombie that is being run after is now, or nothing once it has fallen. */
    foe: (index: number) => { const f = guard?.foes[index]; return inside && f && f.on && f.hp > 0 ? f : null },
    /** How much faster the walker goes while an ostrich carries them. */
    boost: () => inside && guard && guard.me.fast > 0 ? 2 : 1,
    down: () => inside && !!guard && guard.me.down > 0,
    /** One frame. Writes the walker's place back when a bite shoves them or they wake in bed. */
    step(dt: number, walker: Walker) {
      const g = guard
      if (!g || !inside || paused) return
      const { me } = g
      if (!me.down) {
        me.x = walker.x
        me.z = walker.z
        me.yaw = walker.yaw
      }
      const down = me.down > 0
      stepGuard(g, dt)
      if (down && !me.down) {
        walker.x = me.x
        walker.z = me.z
        walker.yaw = me.yaw
      } else if (Math.abs(me.pushX) + Math.abs(me.pushZ) > 0.05) {
        place.x = me.x + me.pushX * Math.min(dt, 0.05)
        place.z = me.z + me.pushZ * Math.min(dt, 0.05)
        settleOver(place)
        walker.x = me.x = place.x
        walker.z = me.z = place.z
      }
      hear(g)
      tell()
    },
    /** What the button does now. The table and the shelf open in the HUD. */
    act(): GuardAct | null {
      const g = guard
      if (!g || !inside || paused || g.me.down) return null
      const what = acts[actAt(g, book)]
      if (what === 'swing') swing(g)
      else if (what === 'pour') pour(g)
      else if (what === 'pad') floatPad(g)
      else if (what === 'kindle') kindle(g)
      else if (what === 'lift') { if (lift(g, nearestPost(g))) on.kept(keep(g)) }
      else if (what === 'put' && putDown(g, g.me.x - Math.sin(g.me.yaw) * armsLength, g.me.z - Math.cos(g.me.yaw) * armsLength, g.me.yaw)) on.kept(keep(g))
      hear(g)
      tell()
      return what
    },
    /** Sends the wave now, from wherever one stands. */
    begin() {
      const g = guard
      if (!g || !inside || paused) return
      ring(g)
      hear(g)
      tell()
    },
    pick(id: FighterId) {
      const picked = !!guard && inside && pick(guard, id)
      tell()
      return picked
    },
    canPick: (id: FighterId) => !!guard && canPick(guard, id),
    /** Takes away whoever stands beside one, and gives its light back. */
    pull() {
      if (guard && inside && !paused && pull(guard, nearestPost(guard))) on.kept(keep(guard))
      tell()
    },
    drop() {
      if (guard) drop(guard)
      tell()
    },
  }
}
export type HouseGuard = ReturnType<typeof makeHouseGuard>
