// The drums of the panda: notes come down to two drums, and each is struck as its note reaches it.
import type { Act, Part } from './show'

export type Note = { side: 0 | 1; /** When it reaches its drum. */ at: number; /** When it was struck, or -1. */ hit: number }
export type Drums = Act & {
  clock: number
  part: Part
  notes: Note[]
  /** How long a note is seen on its way. */ fall: number
  /** When each drum was last struck, and the last miss. */ struck: [number, number]
  missedAt: number
  lost: number | null
}
/** Where the drums stand, from -1 to 1. */
export const sides = [-0.55, 0.55] as const
const window = 0.17

export function createDrums(seed = 1): Drums {
  let bulbs = 0, ease = 1, random = seed >>> 0, next = 0, hits = 0, left = 0
  const taps: number[] = []
  const chance = () => { random = random * 1664525 + 1013904223 >>> 0; return random / 4294967296 }
  const gap = () => (act.part === 'learn' ? 1.3 : act.part === 'rush' ? 1.0 - 0.02 * (bulbs - 3) : 0.55)
  const act: Drums = {
    clock: 0, part: 'learn', notes: [], fall: 1.8, struck: [-9, -9], missedAt: -9, lost: null,
    begin(part, easier, lit) {
      Object.assign(act, { clock: 0, part, notes: [], struck: [-9, -9], missedAt: -9, lost: null })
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
        act.notes.push({ side: chance() < 0.5 ? 0 : 1, at: next, hit: -1 })
        next += gap()
        left--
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
        if (!note) { if (fail(side)) return; continue }
        note.hit = act.clock
        if (act.part === 'breath') { if (!left && act.notes.every((n) => n.hit >= 0)) { tell('won'); return } tell('good'); continue }
        if (++hits % 2) tell('good')
        else { bulbs++; tell('bulb') }
      }
      for (let i = 0; i < act.notes.length; i++) {
        const note = act.notes[i]
        if (note.hit < 0 && act.clock > note.at + window * ease) {
          // It is gone; while learning another takes its place.
          act.notes.splice(i--, 1)
          left++
          if (fail(note.side)) return
        }
        else if (note.hit >= 0 && act.clock - note.hit > 0.4) act.notes.splice(i--, 1)
      }
    },
  }
  return act
}
