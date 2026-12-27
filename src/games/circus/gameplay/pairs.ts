// The magic cards: they are all shown, then turned face down, and two alike are turned up one after the other.
import type { Act, Part } from './show'

export type Card = { /** Which picture, 0 to 4. */ face: number; got: boolean; /** When it was last turned. */ at: number }
export type Pairs = Act & {
  clock: number
  part: Part
  /** All face up, then the player's turn. */ stage: 'peek' | 'pick'
  since: number
  cards: Card[]
  /** The cards turned up by the player, at most two. */ open: number[]
  /** The card the keys point at. */ cursor: number
  keyed: boolean
  wrongs: number
  lost: number | null
}
/** Cards in a row: two of four, three of six. */
export const inRow = (act: Pairs) => act.cards.length === 4 ? 2 : 3
/** Where a card lies, -1 to 1 each way. */
export const spotOf = (act: Pairs, i: number): [number, number] => [(i % inRow(act) - (inRow(act) - 1) / 2) * 0.62, 0.36 - Math.floor(i / inRow(act)) * 0.72]
const look = 0.7, allowed = 3

export function createPairs(seed = 1): Pairs {
  let ease = 1, bulbs = 0, random = seed >>> 0
  const chance = () => { random = random * 1664525 + 1013904223 >>> 0; return random / 4294967296 }
  const deal = () => {
    const many = act.part === 'breath' ? 2 : 3, faces = [0, 1, 2, 3, 4].sort(() => chance() - 0.5).slice(0, many)
    const all = [...faces, ...faces]
    for (let i = all.length - 1; i > 0; i--) { const j = Math.floor(chance() * (i + 1)); [all[i], all[j]] = [all[j], all[i]] }
    act.cards = all.map((face) => ({ face, got: false, at: act.clock }))
    act.open = []
    act.cursor = 0
    act.wrongs = 0
    peek()
  }
  const peek = () => { act.stage = 'peek'; act.since = act.clock; act.open = []; for (const c of act.cards) if (!c.got) c.at = act.clock }
  const peekTime = () => (act.part === 'learn' ? 3.4 : act.part === 'rush' ? 2.8 : 2.4) * ease
  const up = (i: number) => {
    const card = act.cards[i]
    if (act.stage !== 'pick' || !card || card.got || act.open.length > 1 || act.open.includes(i)) return
    card.at = act.clock
    act.open.push(i)
    if (act.open.length === 2) act.since = act.clock
  }
  const act: Pairs = {
    clock: 0, part: 'learn', stage: 'peek', since: 0, cards: [], open: [], cursor: 0, keyed: false, wrongs: 0, lost: null,
    begin(part, easier, lit) {
      Object.assign(act, { clock: 0, part, lost: null, keyed: false })
      ease = easier
      bulbs = lit
      deal()
    },
    input({ kind, x, y = 0 }) {
      if (kind === 'key') {
        act.keyed = true
        if (!x && !y) up(act.cursor)
        else { const n = act.cards.length; act.cursor = x ? (act.cursor + x + n) % n : (act.cursor + inRow(act)) % n }
      } else if (kind === 'down') up(act.cards.findIndex((_, i) => { const [a, b] = spotOf(act, i); return Math.abs(x - a) < 0.3 && Math.abs(y - b) < 0.35 }))
    },
    step(seconds, tell) {
      act.clock += seconds
      if (act.lost !== null) return
      if (act.stage === 'peek') {
        if (act.clock - act.since < peekTime()) return
        act.stage = 'pick'
        for (const c of act.cards) if (!c.got) c.at = act.clock
        return
      }
      if (act.open.length < 2 || act.clock - act.since < look) return
      const [a, b] = act.open.map((i) => act.cards[i])
      if (a.face !== b.face) {
        if (++act.wrongs >= allowed && act.part !== 'learn') { act.lost = act.open[1]; tell('miss'); return }
        for (const c of [a, b]) c.at = act.clock
        act.open = []
        tell('near')
        return
      }
      a.got = b.got = true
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
