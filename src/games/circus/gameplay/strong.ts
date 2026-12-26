// The strongman: every tap pushes the weight up a little, between the taps it sinks. The last one is the elephant.
import type { Act, Part } from './show'

export type Strong = Act & {
  clock: number
  part: Part
  /** 0 on the chest, 1 over the head. */ lift: number
  /** Which weight, 0 to 9. */ load: number
  /** 0 is fresh, 1 cannot any more. */ tired: number
  pushes: number
  pushedAt: number
  /** When it was up, or -1. */ upAt: number
  lost: number | null
}
const least = 0.07, holdTime = 0.8

export function createStrong(): Strong {
  let ease = 1, waiting = false
  const gain = () => act.part === 'learn' ? 0.12 : act.part === 'breath' ? 0.062 : 0.108
  const sink = () => (act.part === 'learn' ? 0.12 : act.part === 'breath' ? 0.1 : 0.15 + 0.015 * (act.load - 3)) / ease
  const enough = () => (act.part === 'breath' ? 13 : 8) * ease
  const act: Strong = {
    clock: 0, part: 'learn', lift: 0, load: 0, tired: 0, pushes: 0, pushedAt: -9, upAt: -1, lost: null,
    begin(part, easier, lit) {
      Object.assign(act, { clock: 0, part, lift: 0, load: lit, tired: 0, pushes: 0, pushedAt: -9, upAt: -1, lost: null })
      ease = easier
      waiting = false
    },
    input({ kind }) { if ((kind === 'down' || kind === 'key') && act.upAt < 0) waiting = true },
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
        act.lift += gain()
        act.pushes++
        act.pushedAt = act.clock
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
