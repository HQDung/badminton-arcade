// The strongman: every tap pushes the weight up a little, between the taps it sinks. The last one is the elephant.
// Level 2: a ring of light closes round the weight, and only a push as it closes lifts. Level 3: the
// weight tips to one side or the other, and has to be pushed on the side that hangs.
import type { Act, Level, Part } from './show'

export type Strong = Act & {
  clock: number
  part: Part
  way: Level
  /** Level 2: seconds from one closing of the ring to the next. */ beat: number
  /** Level 3: the side that hangs, -1 left and 1 right. */ side: -1 | 1
  /** The last push that was no good. */ slipAt: number
  /** 0 on the chest, 1 over the head. */ lift: number
  /** Which weight, 0 to 9. */ load: number
  /** 0 is fresh, 1 cannot any more. */ tired: number
  pushes: number
  pushedAt: number
  /** When it was up, or -1. */ upAt: number
  lost: number | null
}
/** Level 2: how far off the beat a push may be. */
export const onBeat = 0.15
/** Seconds until the ring closes next. */
export const toBeat = (act: Strong): number => act.beat - act.clock % act.beat
/** Level 2: a push now is on the beat. */
export const pushNow = (act: Strong): boolean => act.upAt < 0 && act.clock > act.beat / 2 && Math.min(toBeat(act), act.beat - toBeat(act)) < onBeat
const least = 0.07, holdTime = 0.8

export function createStrong(seed = 1): Strong {
  let ease = 1, waiting = false, across = 0, n = 0, counted = -1
  const chance = () => { const v = Math.sin((seed * 3.19 + ++n) * 127.1) * 43758.5453; return v - Math.floor(v) }
  const gain = () => act.way === 2 ? act.part === 'learn' ? 0.24 : act.part === 'breath' ? 0.115 : 0.17 : act.way === 3 ? act.part === 'learn' ? 0.17 : act.part === 'breath' ? 0.075 : 0.125 : act.part === 'learn' ? 0.12 : act.part === 'breath' ? 0.062 : 0.108
  const sink = () => (act.way === 2 ? 0.03 : act.way === 3 ? 0.09 : act.part === 'learn' ? 0.12 : act.part === 'breath' ? 0.1 : 0.15 + 0.015 * (act.load - 3)) / ease
  const enough = () => (act.way === 2 ? act.part === 'breath' ? 13 : 9.5 : act.way === 3 ? act.part === 'breath' ? 14 : 9 : act.part === 'breath' ? 13 : 8) * ease
  const act: Strong = {
    clock: 0, part: 'learn', way: 1, beat: 0.8, side: 1, slipAt: -9, lift: 0, load: 0, tired: 0, pushes: 0, pushedAt: -9, upAt: -1, lost: null,
    begin(part, easier, lit, level = 1) {
      Object.assign(act, { clock: 0, part, way: level, slipAt: -9, beat: (part === 'learn' ? 0.85 : part === 'breath' ? 0.62 : 0.78 - 0.015 * (lit - 3)) * easier, lift: 0, load: lit, tired: 0, pushes: 0, pushedAt: -9, upAt: -1, lost: null })
      ease = easier
      waiting = false
      counted = -1
    },
    input({ kind, x }) { if ((kind === 'down' || kind === 'key') && act.upAt < 0) { waiting = true; across = x } },
    step(seconds, tell) {
      act.clock += seconds
      if (act.upAt >= 0) {
        if (act.clock - act.upAt < holdTime) return
        if (act.part === 'breath') { act.upAt = Infinity; tell('won'); return }
        Object.assign(act, { lift: 0, tired: 0, load: act.load + 1, upAt: -1 })
        tell('bulb')
        return
      }
      act.lift = Math.max(0, act.lift - sink() * seconds)
      if (waiting && act.clock - act.pushedAt >= least) {
        // Once for each beat, and never but on it; or on the side that hangs.
        const beat = Math.round(act.clock / act.beat), good = act.way === 2 ? pushNow(act) && beat !== counted : act.way === 3 ? across * act.side > 0 : true
        if (good) {
          act.lift += gain()
          act.pushes++
          act.pushedAt = act.clock
          counted = beat
          if (act.way === 3) act.side = chance() < 0.62 ? -act.side as -1 | 1 : act.side
        } else if (act.way !== 2 || beat !== counted) { act.lift = Math.max(0, act.lift - (act.part === 'learn' ? 0 : 0.09)); act.slipAt = act.clock }
      }
      waiting = false
      if (act.lift >= 1) { act.lift = 1; act.upAt = act.clock; tell('good'); return }
      if (act.part === 'learn') return
      act.tired += seconds / enough()
      if (act.tired >= 1) { act.lost = act.lift; tell('miss') }
    },
  }
  return act
}
