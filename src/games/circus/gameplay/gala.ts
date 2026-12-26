// The grand show: the held breath of ten acts, one after the other. Every one that is done lights a bulb.
import type { ActId } from '../save/circusSave'
import type { Act } from './show'

export type Turn = { id: ActId; make: () => Act }
export type Gala = Act & {
  clock: number
  /** Which of the ten, and the act itself; `last` is the one just done, still to be seen until the velvet is shut. */ index: number
  id: ActId
  inner: Act
  last: Act | null
  /** The clothes are changed, the act is on, and the tent cheers. */ stage: 'change' | 'play' | 'cheer'
  since: number
  /** The latest act whose things stand in the ring: told by whoever puts them there. */ staged: number
}
export const cheerTime = 1.5
/** What the grand show is made of: never the same move twice running, and the elephant last. */
export const programme = ['plates', 'hats', 'trapeze', 'globe', 'monkey', 'seals', 'cannon', 'penguins', 'lion', 'strong'] as const satisfies readonly ActId[]
/** Ten hard moments in a row: two slips are still a perfect evening. */
export const galaStars = (falls: number): 1 | 2 | 3 => falls <= 2 ? 3 : falls <= 6 ? 2 : 1

export function createGala(turns: readonly Turn[]): Gala {
  let ease = 1
  const put = (index: number) => {
    act.index = index
    act.id = turns[index].id
    act.inner = turns[index].make()
    act.inner.begin('breath', ease, 9)
  }
  const act: Gala = {
    clock: 0, index: 0, id: turns[0].id, inner: turns[0].make(), last: null, stage: 'change', since: 0, staged: -1,
    begin(_, easier, bulbs) {
      ease = easier
      // A new part of the show begins in the middle of the cheering; the act that was just done stays till then.
      if (act.stage === 'cheer') return
      put(Math.min(bulbs, turns.length - 1))
    },
    input(i) { if (act.stage === 'play') act.inner.input(i) },
    step(seconds, tell) {
      act.clock += seconds
      if (act.stage === 'change') {
        if (act.staged === act.index) act.stage = 'play'
        return
      }
      if (act.stage === 'cheer') {
        if (act.index === turns.length - 1 || act.clock - act.since < cheerTime) return
        act.last = act.inner
        put(act.index + 1)
        act.stage = 'change'
        act.since = act.clock
        return
      }
      act.inner.step(seconds, (told) => {
        if (act.stage !== 'play') return
        if (told !== 'won') { if (told !== 'bulb') tell(told); return }
        act.stage = 'cheer'
        act.since = act.clock
        tell(act.index === turns.length - 1 ? 'won' : 'bulb')
      })
    },
  }
  put(0)
  return act
}
