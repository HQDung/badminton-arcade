// The monkey on the ball: rings come rolling, and at a tap it jumps. It has to be up in the air when a ring is there.
import type { Act, Part } from './show'

export type MonkeyRing = { /** When it is where the monkey is. */ at: number; /** The colour it has. */ look: number; passed: boolean }
export type Monkey = Act & {
  clock: number
  part: Part
  rings: MonkeyRing[]
  /** 0 on the ball, 1 at the top of a jump. */ height: number
  /** Seconds since it left the ball, or -1. */ jumped: number
  jumps: number
  lost: number | null
}
/** How long a jump takes, and from which height on a ring is cleared. */
export const jumpTime = 0.72, clears = 0.55
const lead = 0.2
/** A tap now takes it through the next ring. */
export const jumpNow = (act: Monkey): boolean => {
  const ring = act.rings.find(({ passed }) => !passed)
  if (!ring || act.jumped >= 0) return false
  const wait = ring.at - act.clock
  return wait > lead && wait < jumpTime / 2 + 0.06
}

export function createMonkey(seed = 1): Monkey {
  let ease = 1, bulbs = 0, n = 0, look = 0, next = 0
  const chance = () => { const v = Math.sin((seed * 5.31 + ++n) * 127.1) * 43758.5453; return v - Math.floor(v) }
  const act: Monkey = {
    clock: 0, part: 'learn', rings: [], height: 0, jumped: -1, jumps: 0, lost: null,
    begin(part, easier, lit) {
      Object.assign(act, { clock: 0, part, rings: [], height: 0, jumped: -1, lost: null })
      ease = easier
      bulbs = lit
      next = 0.4
    },
    input({ kind }) {
      if ((kind === 'down' || kind === 'key') && act.jumped < 0) { act.jumped = 0; act.jumps++ }
    },
    step(seconds, tell) {
      act.clock += seconds
      if (act.jumped >= 0) act.jumped += seconds
      if (act.jumped >= jumpTime) act.jumped = -1
      const t = act.jumped / jumpTime
      act.height = act.jumped >= 0 ? 4 * t * (1 - t) : 0
      if (!act.rings.length && act.clock >= next) {
        const many = act.part === 'learn' ? 1 : act.part === 'breath' ? 6 : bulbs < 6 ? 2 : 3
        let at = act.clock + 2.2 * ease
        // The gaps change, so that it is the eye that jumps and not a beat.
        for (let i = 0; i < many; i++) { act.rings.push({ at, look: look++ % 4, passed: false }); at += (0.92 + chance() * (act.part === 'rush' ? 0.7 : 0.45)) * (ease > 1 ? 1.1 : 1) }
      }
      const ring = act.rings.find(({ passed }) => !passed)
      if (ring && act.clock >= ring.at) {
        if (act.height < clears) { act.lost = ring.look; tell('miss'); return }
        ring.passed = true
        if (ring !== act.rings[act.rings.length - 1]) { tell('good'); return }
        act.rings = []
        next = act.clock + 0.35
        if (act.part === 'breath') { tell('won'); return }
        bulbs++
        tell('bulb')
      }
    },
  }
  return act
}
