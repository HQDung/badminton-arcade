// The rings of light: four of them hang round the artist. A song goes from ring to ring, and the
// same rings are touched in the same order. A longer song each time.
// Level 2: after the song the rings change places, and it is their colours one goes by.
// Level 3: the song is given back from its end to its beginning.
import { ways } from './seesaw'
import type { Act, Level, Part } from './show'

export type Hoops = Act & {
  clock: number
  part: Part
  way: Level
  phase: 'show' | 'move' | 'play' | 'rest'
  at: number
  /** The rings in their order: 0 right, 1 up, 2 left, 3 down. */ song: number[]
  /** Where each ring hangs, as a place in `ways`, and where it hung before it moved. */ place: number[]
  from: number[]
  done: number
  /** The ring that shines now, or -1, and since when. */ lit: number
  litAt: number
  lost: number | null
}
const long = [2, 2, 3, 3, 3, 4, 4, 5, 5, 6], moves = 1.15, wait = 0.75, rest = 0.5, near = 0.18

/** The ring that is to be touched now, or -1. */
export const wanted = (act: Hoops): number => act.phase !== 'play' || act.done >= act.song.length ? -1 : act.song[act.way === 3 ? act.song.length - 1 - act.done : act.done]
/** How far the rings are on their way to their new places, 0 to 1. */
export const shifted = (act: Hoops): number => { if (act.phase !== 'move') return 1; const t = Math.min(1, act.at / moves); return t * t * (3 - 2 * t) }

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
  /** While it is learnt two rings change places; later all of them move on. */
  const shuffle = () => {
    act.from = [...act.place]
    if (act.part === 'learn') { const a = Math.floor(chance() * 4), b = (a + 1 + Math.floor(chance() * 3)) % 4, there = act.place[a]; act.place[a] = act.place[b]; act.place[b] = there } else { const by = 1 + Math.floor(chance() * 3); act.place = act.place.map((at) => (at + by) % 4) }
  }
  const act: Hoops = {
    clock: 0, part: 'learn', way: 1, phase: 'show', at: 0, song: [], place: [0, 1, 2, 3], from: [0, 1, 2, 3], done: 0, lit: -1, litAt: -9, lost: null,
    begin(part, easier, lit, level = 1) {
      if (act.lost !== null || act.way !== level) { act.place = [0, 1, 2, 3]; act.from = [0, 1, 2, 3] }
      Object.assign(act, { clock: 0, part, way: level, lost: null, litAt: -9 })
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
        if (i >= act.song.length) {
          act.done = 0
          act.lit = -1
          if (act.way === 2) { shuffle(); enter('move') } else enter('play')
        }
        return
      }
      if (act.phase === 'move') { if (act.at >= moves) enter('play'); return }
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
        const way = act.place.indexOf(taps.shift()!)
        act.lit = way
        act.litAt = act.clock
        if (way !== wanted(act)) {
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
