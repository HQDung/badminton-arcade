// The rings of light: four of them hang round the artist. A song goes from ring to ring, and the
// same rings are touched in the same order. A longer song each time.
import { ways } from './seesaw'
import type { Act, Part } from './show'

export type Hoops = Act & {
  clock: number
  part: Part
  phase: 'show' | 'play' | 'rest'
  at: number
  /** The rings in their order: 0 right, 1 up, 2 left, 3 down. */ song: number[]
  done: number
  /** The ring that shines now, or -1, and since when. */ lit: number
  litAt: number
  lost: number | null
}
const long = [2, 2, 3, 3, 3, 4, 4, 5, 5, 6], wait = 0.75, rest = 0.5, near = 0.18

export function createHoops(seed = 1): Hoops {
  let ease = 1, bulbs = 0, n = 0, beat = 0.6
  const taps: number[] = []
  const chance = () => { const v = Math.sin((seed * 6.71 + ++n) * 127.1) * 43758.5453; return v - Math.floor(v) }
  const enter = (phase: Hoops['phase']) => { act.phase = phase; act.at = 0 }
  const compose = () => {
    act.song = []
    for (let i = 0; i < long[bulbs]; i++) { const way = Math.floor(chance() * (i ? 3 : 4)); act.song.push(i && way >= act.song[i - 1] ? way + 1 : way) }
    show()
  }
  const show = () => { act.done = 0; act.lit = -1; taps.length = 0; enter('show') }
  const act: Hoops = {
    clock: 0, part: 'learn', phase: 'show', at: 0, song: [], done: 0, lit: -1, litAt: -9, lost: null,
    begin(part, easier, lit) {
      Object.assign(act, { clock: 0, part, lost: null, litAt: -9 })
      ease = easier
      bulbs = lit
      beat = (part === 'learn' ? 0.66 : part === 'rush' ? 0.58 - 0.02 * (bulbs - 3) : 0.5) * ease
      compose()
    },
    input({ kind, x, y = 0 }) {
      if (act.phase !== 'play') return
      if (kind === 'key') { const way = ways.findIndex(([a, b]) => a === x && b === y); if (way >= 0) taps.push(way) }
      else if (kind === 'down' && Math.hypot(x, y) > near) taps.push(Math.abs(x) > Math.abs(y) ? x > 0 ? 0 : 2 : y > 0 ? 1 : 3)
    },
    step(seconds, tell) {
      act.clock += seconds
      act.at += seconds
      if (act.phase === 'show') {
        const i = Math.floor((act.at - wait) / beat), on = act.at >= wait && i < act.song.length && (act.at - wait) % beat < beat * 0.72
        if (on && act.done !== i + 1) { act.done = i + 1; act.litAt = act.clock }
        act.lit = on ? act.song[i] : -1
        if (i >= act.song.length) { act.done = 0; act.lit = -1; enter('play') }
        return
      }
      if (act.phase === 'rest') {
        if (act.at < rest) return
        if (act.part === 'breath') { tell('won'); return }
        bulbs++
        compose()
        tell('bulb')
        return
      }
      if (act.lit >= 0 && act.clock - act.litAt > 0.3) act.lit = -1
      while (taps.length) {
        const way = taps.shift()!
        act.lit = way
        act.litAt = act.clock
        if (way !== act.song[act.done]) {
          if (act.part === 'learn') { show(); tell('near') } else { act.lost = way; tell('miss') }
          return
        }
        act.done++
        tell('good')
        if (act.done === act.song.length) { taps.length = 0; enter('rest'); return }
      }
    },
  }
  compose()
  return act
}
