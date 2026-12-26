// The sea lion band: they toss their balls one after another, each with a note of its own, and the player plays the tune again.
import type { Act, Part } from './show'

export type Seals = Act & {
  clock: number
  part: Part
  /** They play, the player plays, and the tune is right. */ stage: 'show' | 'answer' | 'done'
  /** When this stage began, or will begin. */ since: number
  /** The tune: which sea lion, 0 to 2 from the left. */ order: number[]
  /** How much of it has been played. */ at: number
  /** Who tossed its ball last, and when. */ lit: number
  litAt: number
  /** Who was touched while it was not the player's turn. */ poked: number
  pokedAt: number
  lost: number | null
}
/** Where they sit, from -1 to 1. */
export const seatAt = (i: number) => (i - 1) * 0.76
const near = (x: number) => x < -0.38 ? 0 : x > 0.38 ? 2 : 1
const calm = 0.7

export function createSeals(seed = 1): Seals {
  let ease = 1, bulbs = 0, n = 0, wrong = -1, praised = 0
  const chance = () => { const v = Math.sin((seed * 6.31 + ++n) * 127.1) * 43758.5453; return v - Math.floor(v) }
  const beat = () => (act.part === 'learn' ? 0.72 : act.part === 'breath' ? 0.6 : 0.66 - 0.02 * (bulbs - 3)) * ease
  const play = (wait: number) => { act.stage = 'show'; act.since = act.clock + wait; act.at = 0 }
  const deal = () => {
    const many = act.part === 'breath' ? 5 : act.part === 'learn' ? Math.min(2, bulbs + 1) : bulbs < 6 ? 3 : 4
    const order: number[] = []
    while (order.length < many) {
      const next = Math.floor(chance() * 3), last = order.length - 1
      // Never the same one three times running, and never a whole tune on one of them.
      if (last >= 0 && next === order[last] && (many < 3 || (last > 0 && next === order[last - 1]))) continue
      order.push(next)
    }
    act.order = order
    play(0.6)
  }
  const act: Seals = {
    clock: 0, part: 'learn', stage: 'show', since: 0, order: [], at: 0, lit: -1, litAt: -9, poked: -1, pokedAt: -9, lost: null,
    begin(part, easier, lit) {
      Object.assign(act, { clock: 0, part, lit: -1, litAt: -9, poked: -1, pokedAt: -9, lost: null })
      ease = easier
      bulbs = lit
      wrong = -1
      praised = 0
      deal()
    },
    input({ kind, x }) {
      if (kind !== 'down') return
      const who = near(x)
      if (act.stage !== 'answer' || wrong >= 0) { act.poked = who; act.pokedAt = act.clock; return }
      if (who !== act.order[act.at]) { wrong = who; act.poked = who; act.pokedAt = act.clock; return }
      act.lit = who
      act.litAt = act.clock
      act.at++
      praised++
      if (act.at < act.order.length) return
      act.stage = 'done'
      act.since = act.clock
    },
    step(seconds, tell) {
      act.clock += seconds
      for (; praised; praised--) tell('good')
      if (wrong >= 0) {
        if (act.part !== 'learn') { act.lost = wrong; wrong = -1; tell('miss'); return }
        wrong = -1
        play(0.9)
        tell('near')
        return
      }
      const spent = act.clock - act.since
      if (act.stage === 'show') {
        if (spent < act.at * beat()) return
        if (act.at === act.order.length) { act.stage = 'answer'; act.since = act.clock; act.at = 0; return }
        act.lit = act.order[act.at++]
        act.litAt = act.clock
      } else if (act.stage === 'done' && spent >= calm) {
        if (act.part === 'breath') { act.since = Infinity; tell('won'); return }
        bulbs++
        deal()
        tell('bulb')
      }
    },
  }
  deal()
  return act
}
