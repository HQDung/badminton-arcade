// The sea lion band: they toss their balls one after another, each with a note of its own, and the player plays the tune again.
// Level 2: there is one ball and no tune: they throw it to one another, and whoever it flies to has to
// be touched before it comes down. Level 3: two of them play at the same time.
import type { Act, Level, Part } from './show'

export type Seals = Act & {
  clock: number
  part: Part
  /** They play, the player plays, and the tune is right. */ stage: 'show' | 'answer' | 'done' | 'toss'
  way: Level
  /** Level 3: the second one of each beat, or -1. */ also: number[]
  /** Level 3: who of this beat has been touched already, or -1. */ half: number
  /** When each tossed its ball last. */ tossed: number[]
  /** Level 2: who has the ball, and the throw that is in the air. */ holder: number
  flight: { from: number; to: number; at: number; long: number; caught: boolean } | null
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
/** Whom to touch now, or -1. */
export const askedSeal = (act: Seals): number => act.stage === 'toss' ? act.flight && !act.flight.caught ? act.flight.to : -1 : act.stage !== 'answer' ? -1 : act.half === act.order[act.at] ? act.also[act.at] : act.order[act.at]

export function createSeals(seed = 1): Seals {
  let ease = 1, bulbs = 0, n = 0, wrong = -1, praised = 0
  const chance = () => { const v = Math.sin((seed * 6.31 + ++n) * 127.1) * 43758.5453; return v - Math.floor(v) }
  const beat = () => (act.part === 'learn' ? 0.72 : act.part === 'breath' ? 0.6 : 0.66 - 0.02 * (bulbs - 3)) * ease
  const play = (wait: number) => { act.stage = 'show'; act.since = act.clock + wait; act.at = 0; act.half = -1 }
  const toss = (who: number) => { act.lit = who; act.litAt = act.tossed[who] = act.clock }
  const deal = () => {
    act.half = -1
    act.flight = null
    if (act.way === 2) {
      const many = act.part === 'learn' ? 2 + bulbs : act.part === 'breath' ? 9 : bulbs < 6 ? 5 : 7
      let at = act.holder
      act.order = Array.from({ length: many }, () => at = (at + 1 + Math.floor(chance() * 2)) % 3)
      act.also = []
      act.stage = 'toss'
      act.since = act.clock + 0.8
      act.at = 0
      return
    }
    const many = act.part === 'breath' ? 5 : act.part === 'learn' ? Math.min(2, bulbs + 1) : bulbs < 6 ? 3 : 4
    const order: number[] = []
    while (order.length < many) {
      const next = Math.floor(chance() * 3), last = order.length - 1
      // Never the same one three times running, and never a whole tune on one of them.
      if (last >= 0 && next === order[last] && (many < 3 || (last > 0 && next === order[last - 1]))) continue
      order.push(next)
    }
    act.order = order
    // Every beat has two of them but for one in the middle, so that they have to be told apart.
    act.also = act.way === 3 ? order.map((who, i) => many > 2 && i === 1 ? -1 : (who + 1 + Math.floor(chance() * 2)) % 3) : order.map(() => -1)
    play(0.6)
  }
  const throwOn = () => { act.flight = { from: act.holder, to: act.order[act.at], at: act.clock, long: (act.part === 'learn' ? 1.35 : act.part === 'breath' ? 0.88 : 1.1 - 0.03 * (bulbs - 3)) * ease, caught: false } }
  const act: Seals = {
    clock: 0, part: 'learn', way: 1, also: [], half: -1, tossed: [-9, -9, -9], holder: 1, flight: null, stage: 'show', since: 0, order: [], at: 0, lit: -1, litAt: -9, poked: -1, pokedAt: -9, lost: null,
    begin(part, easier, lit, level = 1) {
      Object.assign(act, { clock: 0, part, way: level, tossed: [-9, -9, -9], lit: -1, litAt: -9, poked: -1, pokedAt: -9, lost: null })
      ease = easier
      bulbs = lit
      wrong = -1
      praised = 0
      deal()
    },
    input({ kind, x }) {
      if (kind !== 'down') return
      const who = near(x)
      if (act.stage === 'toss') {
        const { flight } = act
        act.poked = who; act.pokedAt = act.clock
        if (!flight || flight.caught) return
        if (who === flight.to) flight.caught = true
        else wrong = who
        return
      }
      if (act.stage !== 'answer' || wrong >= 0) { act.poked = who; act.pokedAt = act.clock; return }
      const two = act.also[act.at]
      if (who === act.half) return
      if (who !== act.order[act.at] && who !== two) { wrong = who; act.poked = who; act.pokedAt = act.clock; return }
      toss(who)
      praised++
      if (two >= 0 && act.half < 0) { act.half = who; return }
      act.half = -1
      act.at++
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
        if (act.way === 2) deal(); else play(0.9)
        tell('near')
        return
      }
      const spent = act.clock - act.since
      if (act.stage === 'toss') {
        const { flight } = act
        if (!flight) { if (spent >= 0) throwOn(); return }
        if (act.clock < flight.at + flight.long) return
        if (!flight.caught) { wrong = flight.to; return }
        act.holder = flight.to
        act.flight = null
        act.at++
        toss(act.holder)
        tell('good')
        if (act.at < act.order.length) throwOn(); else { act.stage = 'done'; act.since = act.clock }
        return
      }
      if (act.stage === 'show') {
        if (spent < act.at * beat()) return
        if (act.at === act.order.length) { act.stage = 'answer'; act.since = act.clock; act.at = 0; return }
        const two = act.also[act.at]
        if (two >= 0) toss(two)
        toss(act.order[act.at++])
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
