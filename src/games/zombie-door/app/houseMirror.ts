// What the room says, written into the fight this phone draws; houseMirror.hot.ts moves it on in between.
import { mostFoes, mostPeople, news, type Guard } from '../gameplay/guard'
import type { HouseCommand, HouseState } from '../gameplay/houseProtocol'
import { readState, type Moves } from '../gameplay/houseState'
import { towards, type Mirror, type Track } from './houseMirror.hot'

/** The way to the room. */
export type HouseLink = { send(command: HouseCommand): void }

/** More than this many are drawn where the room says, without a way there. */
const mostThings = 512
const track = (most: number): Track => ({ x0: new Float64Array(most), z0: new Float64Array(most), yaw0: new Float64Array(most), x1: new Float64Array(most), z1: new Float64Array(most), yaw1: new Float64Array(most) })
/** A little more than the room takes from one word to the next, so that nothing stands still in between. */
const fightLong = 0.12, calmLong = 0.22
export const makeMirror = (): Mirror => ({
  foes: track(mostFoes), posts: track(mostThings), people: track(mostPeople), shots: track(mostThings), drops: track(mostThings), hit: new Uint8Array(mostFoes), t: 0, long: calmLong,
})

/** Metres a second a bite shoves, as in guard.hot.ts; the word of it comes a little late, when it has worn off in part. */
const shoved = 3.5

export function hearState(m: Mirror, g: Guard, state: HouseState, self: number) {
  const hurt = g.foes.map((foe) => foe.on ? foe.hurt : 9)
  const moves: Moves = {
    foe: (i, x, z, yaw, fresh) => towards(m.foes, i, g.foes[i], x, z, yaw, fresh),
    post: (i, x, z, yaw, fresh) => towards(m.posts, i, g.posts[i], x, z, yaw, fresh),
    person: (i, x, z, yaw, fresh) => towards(m.people, i, g.people[i], x, z, yaw, fresh),
    shot: (i, x, z, fresh) => towards(m.shots, i, g.shots[i], x, z, 0, fresh),
    drop: (i, x, z, fresh) => towards(m.drops, i, g.drops[i], x, z, 0, fresh),
  }
  readState(g, state, self, moves)
  m.t = 0
  m.long = g.phase === 'calm' ? calmLong : fightLong
  // Burning keeps a hurt at a tenth of a second for as long as it lasts: that is no blow.
  g.foes.forEach((foe, i) => { if (foe.on && foe.hurt < 0.11 && foe.hurt < hurt[i] - 0.02) m.hit[i] = 1 })
  const me = g.people[self]
  if (!(Number(state.people[self]?.[14]) & news.bite)) return
  const far = Math.hypot(me.pushX, me.pushZ)
  if (far < 0.01) return
  me.pushX *= shoved / far
  me.pushZ *= shoved / far
}
