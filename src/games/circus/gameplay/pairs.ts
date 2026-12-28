// The magic cards: they are all shown, then turned face down, and two alike are turned up one after the other.
// Level 2: face down they change places, and one follows them. Level 3: three alike belong together, and
// there are nine of them.
import type { Act, Level, Part } from './show'

export type Card = { /** Which picture, 0 to 4. */ face: number; got: boolean; /** When it was last turned. */ at: number }
export type Pairs = Act & {
  clock: number
  part: Part
  way: Level
  /** All face up, then the player's turn. */ stage: 'peek' | 'swap' | 'pick'
  since: number
  cards: Card[]
  /** The place each card lies at, and where it lay before the last change. */ places: number[]
  before: number[]
  /** The cards turned up by the player, at most two, or three on level 3. */ open: number[]
  /** The card the keys point at. */ cursor: number
  keyed: boolean
  wrongs: number
  lost: number | null
}
/** Cards in a row: two of four, three of six. */
export const inRow = (act: Pairs) => act.cards.length === 4 ? 2 : 3
/** Where a place is, -1 to 1 each way. */
export const spotAt = (act: Pairs, i: number): [number, number] => [(i % inRow(act) - (inRow(act) - 1) / 2) * 0.62, act.cards.length > 6 ? 0.52 - Math.floor(i / 3) * 0.5 : 0.36 - Math.floor(i / inRow(act)) * 0.72]
/** Where a card lies now. */
export const spotOf = (act: Pairs, i: number) => spotAt(act, act.places[i])
/** Level 2: how long two cards take to change places. */
export const swapTime = 0.62
const look = 0.7, allowed = 3

export function createPairs(seed = 1): Pairs {
  let ease = 1, bulbs = 0, random = seed >>> 0, swaps = 0
  const chance = () => { random = random * 1664525 + 1013904223 >>> 0; return random / 4294967296 }
  const deal = () => {
    const alike = act.way === 3 ? 3 : 2, many = act.way === 3 ? act.part === 'learn' ? 2 : 3 : act.part === 'breath' ? act.way === 2 ? 3 : 2 : 3, faces = [0, 1, 2, 3, 4].sort(() => chance() - 0.5).slice(0, many)
    const all = Array.from({ length: alike }, () => faces).flat()
    for (let i = all.length - 1; i > 0; i--) { const j = Math.floor(chance() * (i + 1)); [all[i], all[j]] = [all[j], all[i]] }
    act.cards = all.map((face) => ({ face, got: false, at: act.clock }))
    act.places = all.map((_, i) => i)
    act.before = [...act.places]
    act.open = []
    act.cursor = 0
    act.wrongs = 0
    peek()
  }
  const peek = () => { act.stage = 'peek'; act.since = act.clock; act.open = []; for (const c of act.cards) if (!c.got) c.at = act.clock }
  const peekTime = () => (act.part === 'learn' ? 3.4 : act.part === 'rush' ? 2.8 : 2.4) * ease * (act.cards.length > 6 ? 1.35 : 1)
  /** As many are open as belong together, or one is among them that does not. */
  const full = () => act.open.length === (act.way === 3 ? 3 : 2) || act.open.some((i) => act.cards[i].face !== act.cards[act.open[0]].face)
  /** Two that count change places. */
  const change = () => {
    act.before = [...act.places]
    const a = Math.floor(chance() * act.cards.length), b = (a + 1 + Math.floor(chance() * (act.cards.length - 1))) % act.cards.length
    ;[act.places[a], act.places[b]] = [act.places[b], act.places[a]]
    act.since = act.clock
    swaps--
  }
  const up = (i: number) => {
    const card = act.cards[i]
    if (act.stage !== 'pick' || !card || card.got || full() || act.open.includes(i)) return
    card.at = act.clock
    act.open.push(i)
    if (full()) act.since = act.clock
  }
  const act: Pairs = {
    clock: 0, part: 'learn', way: 1, stage: 'peek', since: 0, cards: [], places: [], before: [], open: [], cursor: 0, keyed: false, wrongs: 0, lost: null,
    begin(part, easier, lit, level = 1) {
      Object.assign(act, { clock: 0, part, way: level, lost: null, keyed: false })
      ease = easier
      bulbs = lit
      deal()
    },
    input({ kind, x, y = 0 }) {
      if (kind === 'key') {
        act.keyed = true
        if (!x && !y) up(act.places.indexOf(act.cursor))
        else { const n = act.cards.length; act.cursor = x ? (act.cursor + x + n) % n : (act.cursor + inRow(act)) % n }
      } else if (kind === 'down') up(act.cards.findIndex((_, i) => { const [a, b] = spotOf(act, i); return Math.abs(x - a) < 0.3 && Math.abs(y - b) < (act.cards.length > 6 ? 0.25 : 0.35) }))
    },
    step(seconds, tell) {
      act.clock += seconds
      if (act.lost !== null) return
      if (act.stage === 'peek') {
        if (act.clock - act.since < peekTime()) return
        act.stage = act.way === 2 ? 'swap' : 'pick'
        swaps = act.part === 'learn' ? 1 : act.part === 'breath' ? 4 : bulbs < 6 ? 2 : 3
        act.since = act.clock
        act.before = [...act.places]
        for (const c of act.cards) if (!c.got) c.at = act.clock
        return
      }
      if (act.stage === 'swap') {
        // First they turn over, then they go, one change after another.
        if (act.clock - act.since < swapTime + 0.12) return
        if (swaps) { change(); return }
        act.stage = 'pick'
        act.before = [...act.places]
        return
      }
      if (!act.open.length || !full() || act.clock - act.since < look) return
      const chosen = act.open.map((i) => act.cards[i])
      if (chosen.some(({ face }) => face !== chosen[0].face)) {
        if (++act.wrongs >= allowed && act.part !== 'learn') { act.lost = act.open[act.open.length - 1]; tell('miss'); return }
        for (const c of chosen) c.at = act.clock
        act.open = []
        tell('near')
        return
      }
      for (const c of chosen) c.got = true
      act.open = []
      const last = act.cards.every((c) => c.got)
      if (act.part === 'breath') { tell(last ? 'won' : 'good'); return }
      bulbs++
      tell('bulb')
      if (last && bulbs < 9) deal()
    },
  }
  deal()
  return act
}
