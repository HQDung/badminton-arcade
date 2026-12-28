// A flower goes under one of the hats, the hats change places, and one tap lifts the right one.
// At the end they fly up and change places in the air.
// Level 2: none ever stays: all of them fly to other places at once. Level 3: the flower
// itself leaps out of its hat and into another one between the moves.
import type { Act, Input, Level, Part } from './show'

export type Swap = { /** The slot each hat goes to. */ to: number[]; from: number; until: number; flying: boolean; /** The hat the flower leaps into, or -1. */ leap: number }
export type Hats = Act & {
  clock: number
  part: Part
  way: Level
  /** The flower is shown and covered, the hats move, one is chosen, and it is lifted. */
  stage: 'show' | 'swap' | 'choose' | 'reveal'
  since: number
  /** The slot of each hat, from the left. */ at: number[]
  /** The hat over the flower. */ flower: number
  swap: Swap | null
  /** The hat the keys point at, and the one that was lifted; -1 for none. */ aim: number
  chosen: number
}

const gaps: Record<number, number> = { 3: 0.72, 4: 0.6, 5: 0.48 }
/** Where a slot is, from -1 to 1. */
export const slotAt = (hats: number, slot: number) => (slot - (hats - 1) / 2) * gaps[hats]
export const coverTime = 1.3, liftTime = 1.05
const hushShow = 2.4, missAfter = 0.45, wonAfter = 0.55, between = 0.09
const many = (part: Part, bulbs: number) => part === 'breath' ? 4 : bulbs < 4 ? 3 : bulbs < 7 ? 4 : 5

export function createHats(seed = 1): Hats {
  let ease = 1, bulbs = 0, left = 0, long = 1, pair = '', praised = false, n = 0
  let leapt = false
  const chance = () => { const v = Math.sin((seed * 5.13 + ++n) * 127.1) * 43758.5453; return v - Math.floor(v) }
  const act: Hats = {
    clock: 0, part: 'learn', way: 1, stage: 'show', since: 0, at: [0, 1, 2], flower: 1, swap: null, aim: -1, chosen: -1,
    begin(part: Part, easier, lit, level = 1) {
      act.way = level
      act.clock = 0
      act.part = part
      ease = easier
      bulbs = lit
      deal()
    },
    input({ kind, x }: Input) {
      if (act.stage !== 'choose') return
      if (kind === 'key' && x) {
        const last = act.at.length - 1, slot = act.aim < 0 ? Math.floor(last / 2) + (x < 0 ? 0 : last % 2) : act.at[act.aim]
        act.aim = act.at.indexOf(Math.max(0, Math.min(last, slot + Math.sign(x))))
      } else if (kind === 'key') choose(act.aim)
      else if (kind === 'down') choose(act.at.findIndex((slot) => Math.abs(slotAt(act.at.length, slot) - x) <= gaps[act.at.length] / 2))
    },
    step(seconds, tell) {
      act.clock += seconds
      const { stage, part } = act, spent = act.clock - act.since
      if (stage === 'show' && spent >= (part === 'breath' ? hushShow : coverTime)) go('swap')
      if (act.stage === 'swap') {
        if (act.swap && act.clock < act.swap.until) return
        if (act.swap) { act.at = act.swap.to; if (act.swap.leap >= 0) act.flower = act.swap.leap; act.swap = null }
        if (!left) { go('choose'); return }
        left--
        // Every other move is a leap of the flower, and the last one always is.
        leapt = act.way === 3 && (left === 0 || !leapt)
        const flying = !leapt && (act.way === 2 || part === 'breath'), wait = flying && part === 'breath' ? 0 : between, hop = leapt ? (act.flower + 1 + Math.floor(chance() * (act.at.length - 1))) % act.at.length : -1
        act.swap = { to: leapt ? [...act.at] : flying ? allNew() : twoNew(), from: act.clock + wait, until: act.clock + wait + (leapt ? Math.max(0.8, long) : flying && part !== 'breath' ? long * 1.5 : long), flying, leap: hop }
        return
      }
      if (stage !== 'reveal') return
      const right = act.chosen === act.flower
      if (!right) { if (spent >= missAfter) tell('miss'); return }
      if (part === 'breath') { if (spent >= wonAfter) tell('won'); return }
      if (!praised) { praised = true; tell('good') }
      if (spent < liftTime) return
      bulbs++
      deal()
      tell('bulb')
    },
  }
  function go(stage: Hats['stage']) { act.stage = stage; act.since = act.clock }
  function choose(hat: number) {
    if (hat < 0) return
    act.chosen = hat
    go('reveal')
  }
  /** The next round: more hats, more moves, quicker ones. */
  function deal() {
    const hats = many(act.part, bulbs)
    act.at = Array.from({ length: hats }, (_, i) => i)
    act.flower = Math.floor(chance() * hats)
    act.aim = act.chosen = -1
    act.swap = null
    praised = false
    pair = ''
    leapt = false
    left = act.part === 'learn' ? 2 + Number(bulbs > 1) : act.part === 'rush' ? 3 + Math.floor((bulbs - 3) / 2) : 3
    long = (act.part === 'learn' ? 0.74 : act.part === 'rush' ? 0.64 - 0.035 * (bulbs - 3) : 1.15) * ease
    go('show')
  }
  /** Two hats change places, more often than not the one that counts, and never the same two in a row. */
  function twoNew(): number[] {
    const hats = act.at.length
    let a = 0, b = 0
    do {
      a = chance() < 0.65 ? act.flower : Math.floor(chance() * hats)
      b = (a + 1 + Math.floor(chance() * (hats - 1))) % hats
    } while (pair === [a, b].sort().join())
    pair = [a, b].sort().join()
    const to = [...act.at]
    ;[to[a], to[b]] = [to[b], to[a]]
    return to
  }
  /** Every hat comes down somewhere else. */
  function allNew(): number[] {
    const hats = act.at.length, by = 1 + Math.floor(chance() * (hats - 1))
    // Turned end for end, the middle one of three would stay where it is.
    return hats % 2 || chance() < 0.5 ? act.at.map((slot) => (slot + by) % hats) : act.at.map((slot) => hats - 1 - slot)
  }
  deal()
  return act
}

const soft = (v: number) => { const t = Math.min(1, Math.max(0, v)); return t * t * (3 - 2 * t) }
/** How far the hats are in their move, 0 to 1. */
export const moved = ({ swap, clock }: Hats): number => swap ? soft((clock - swap.from) / (swap.until - swap.from)) : 0
/** Where a hat is right now, from -1 to 1. */
export function hatX(act: Hats, hat: number): number {
  const n = act.at.length, x = slotAt(n, act.at[hat])
  return act.swap ? x + (slotAt(n, act.swap.to[hat]) - x) * moved(act) : x
}
