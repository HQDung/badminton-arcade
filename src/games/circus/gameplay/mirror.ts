// The wilful mirror: the one in it wears other things, and a tap on the hat, the face or the coat changes that piece until both look the same.
import type { Act, Part } from './show'

export type Mirror = Act & {
  clock: number
  part: Part
  /** The mirror spins, the player dresses, and both look the same. */ stage: 'spin' | 'dress' | 'same'
  since: number
  /** Which of the four pieces for hat, face and coat: in the mirror, and on the player. */ want: number[]
  wear: number[]
  /** When each piece was changed last. */ changed: number[]
  /** How long there is, or Infinity. */ time: number
  lost: number | null
}
/** The heights of the three places, in the act's own measure, and how many pieces there are for each. */
export const slots = [0.62, 0.1, -0.5] as const, pieces = 4
export const slotAt = (y: number) => y > 0.36 ? 0 : y > -0.14 ? 1 : 2
const spinTime = 0.7, sameTime = 0.75, looksInBreath = 3

export function createMirror(seed = 1): Mirror {
  let ease = 1, bulbs = 0, n = 0, done = 0
  const chance = () => { const v = Math.sin((seed * 5.71 + ++n) * 127.1) * 43758.5453; return v - Math.floor(v) }
  function spin() {
    const wrong = act.part === 'learn' ? bulbs + 1 : 3, first = Math.floor(chance() * 3)
    act.want = act.wear.map((worn, i) => (i - first + 3) % 3 < wrong ? (worn + 1 + Math.floor(chance() * (pieces - 1))) % pieces : worn)
    act.time = act.part === 'learn' ? Infinity : (act.part === 'breath' ? 4.4 : 6.4 - 0.32 * (bulbs - 3)) * ease
    act.stage = 'spin'
    act.since = act.clock
  }
  const act: Mirror = {
    clock: 0, part: 'learn', stage: 'spin', since: 0, want: [0, 0, 0], wear: [0, 0, 0], changed: [-9, -9, -9], time: Infinity, lost: null,
    begin(part, easier, lit) {
      Object.assign(act, { clock: 0, part, changed: [-9, -9, -9], lost: null })
      ease = easier
      bulbs = lit
      done = 0
      spin()
    },
    input({ kind, y = 0 }) {
      if ((kind !== 'down' && kind !== 'key') || act.stage !== 'dress') return
      const i = kind === 'key' ? 1 - Math.sign(y) : slotAt(y)
      act.wear[i] = (act.wear[i] + 1) % pieces
      act.changed[i] = act.clock
    },
    step(seconds, tell) {
      act.clock += seconds
      const spent = act.clock - act.since
      if (act.stage === 'spin') { if (spent >= spinTime) { act.stage = 'dress'; act.since = act.clock } return }
      if (act.stage === 'same') {
        if (spent < sameTime) return
        if (act.part !== 'breath') { bulbs++; spin(); tell('bulb'); return }
        if (++done < looksInBreath) { spin(); return }
        act.since = Infinity
        tell('won')
        return
      }
      if (act.want.every((w, i) => w === act.wear[i])) { act.stage = 'same'; act.since = act.clock; tell('good'); return }
      if (spent >= act.time) { act.lost = act.want.findIndex((w, i) => w !== act.wear[i]); tell('miss') }
    },
  }
  spin()
  return act
}
