// The drums of the panda: notes come down to two drums, and each is struck as its note reaches it.
// Level 2: the notes fly in from the far side, each in the colour of its drum. Level 3: some change over
// to the other drum on the way, and the red ones must not be struck.
import type { Act, Level, Part } from './show'

export type Note = { side: 0 | 1; /** Level 3: it begins over the other drum and changes over. */ over: boolean; /** Level 3: to be left alone. */ red: boolean; /** When it reaches its drum. */ at: number; /** When it was struck, or -1. */ hit: number }
export type Drums = Act & {
  clock: number
  part: Part
  way: Level
  notes: Note[]
  /** How long a note is seen on its way. */ fall: number
  /** When each drum was last struck, and the last miss. */ struck: [number, number]
  missedAt: number
  lost: number | null
}
/** Where the drums stand, from -1 to 1. */
export const sides = [-0.55, 0.55] as const
const window = 0.17
/** Level 3: when on its way, 1 far and 0 there, a note changes over. */
export const turnsAt = 0.62, turned = 0.38

export function createDrums(seed = 1): Drums {
  let bulbs = 0, ease = 1, random = seed >>> 0, next = 0, hits = 0, left = 0, sent = 0
  const taps: number[] = []
  const chance = () => { random = random * 1664525 + 1013904223 >>> 0; return random / 4294967296 }
  const gap = () => (act.part === 'learn' ? 1.3 : act.part === 'rush' ? 1.0 - 0.02 * (bulbs - 3) : 0.55)
  const act: Drums = {
    clock: 0, part: 'learn', way: 1, notes: [], fall: 1.8, struck: [-9, -9], missedAt: -9, lost: null,
    begin(part, easier, lit, level = 1) {
      sent = 0
      Object.assign(act, { clock: 0, part, way: level, notes: [], struck: [-9, -9], missedAt: -9, lost: null })
      ease = easier
      bulbs = lit
      hits = 0
      taps.length = 0
      act.fall = part === 'learn' ? 1.9 : 1.6
      next = act.fall + 0.4
      // The last part is a roll of five.
      left = part === 'breath' ? 5 : Infinity
    },
    input({ kind, x }) {
      if (kind === 'down') taps.push(x < 0 ? 0 : 1)
      else if (kind === 'key' && x) taps.push(x < 0 ? 0 : 1)
    },
    step(seconds, tell) {
      act.clock += seconds
      while (left > 0 && next - act.clock <= act.fall) {
        const red = act.way === 3 && ++sent % (act.part === 'breath' ? 4 : 3) === 2
        act.notes.push({ side: chance() < 0.5 ? 0 : 1, over: act.way === 3 && !red && chance() < 0.6, red, at: next, hit: -1 })
        next += gap()
        if (!red) left--
      }
      const fail = (side: number) => {
        act.missedAt = act.clock
        if (act.part === 'learn') { tell('near'); return false }
        act.lost = side
        tell('miss')
        return true
      }
      while (taps.length) {
        const side = taps.shift()!
        act.struck[side] = act.clock
        const note = act.notes.find((n) => n.hit < 0 && n.side === side && Math.abs(act.clock - n.at) <= window * ease)
        if (!note || note.red) { if (note) act.notes.splice(act.notes.indexOf(note), 1); if (fail(side)) return; continue }
        note.hit = act.clock
        if (act.part === 'breath') { if (!left && act.notes.every((n) => n.red || n.hit >= 0)) { tell('won'); return } tell('good'); continue }
        if (++hits % 2) tell('good')
        else { bulbs++; tell('bulb') }
      }
      for (let i = 0; i < act.notes.length; i++) {
        const note = act.notes[i]
        if (note.hit < 0 && act.clock > note.at + window * ease) {
          // It is gone; while learning another takes its place.
          act.notes.splice(i--, 1)
          // A red one that was left alone is well done.
          if (note.red) continue
          left++
          if (fail(note.side)) return
        }
        else if (note.hit >= 0 && act.clock - note.hit > 0.4) act.notes.splice(i--, 1)
      }
    },
  }
  return act
}
