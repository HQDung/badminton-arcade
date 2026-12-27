// The rabbits in the hats: tap every rabbit while it looks out, and leave the ravens alone.
import type { Act, Part } from './show'

export type Pop = { hole: number; raven: boolean; /** Out from then until then. */ from: number; till: number; /** When it was tapped, or -1. */ caught: number }
export type Rabbits = Act & {
  clock: number
  part: Part
  pops: Pop[]
  /** The hat the keys stand on, and whether they have been used. */ cursor: number
  keyed: boolean
  /** Rabbits still to catch before the bulb or the end. */ more: number
  lost: number | null
}
/** The six hats, three behind and three before, in the measure of the picture. */
export const holes: readonly (readonly [number, number])[] = [[-0.66, 0.2], [0, 0.2], [0.66, 0.2], [-0.66, -0.46], [0, -0.46], [0.66, -0.46]]
const reach = 0.3

export function createRabbits(seed = 1): Rabbits {
  let ease = 1, bulbs = 0, n = 0, next = 0, sent = 0, taps: number[] = []
  const chance = () => { const v = Math.sin((seed * 6.47 + ++n) * 127.1) * 43758.5453; return v - Math.floor(v) }
  const stay = () => (act.part === 'breath' ? 1.25 : 1.85 - 0.08 * (bulbs - 3)) * ease
  /** Up out of an empty hat; every third later on is a raven. */
  const send = () => {
    const free = holes.map((_, i) => i).filter((i) => !act.pops.some((p) => p.hole === i))
    const hole = free[Math.floor(chance() * free.length)], raven = act.part !== 'learn' && ++sent % 3 === 0
    act.pops.push({ hole, raven, from: act.clock, till: act.part === 'learn' ? Infinity : act.clock + stay(), caught: -1 })
  }
  const act: Rabbits = {
    clock: 0, part: 'learn', pops: [], cursor: 1, keyed: false, more: 1, lost: null,
    begin(part, easier, lit) {
      Object.assign(act, { clock: 0, part, lost: null, pops: [], more: part === 'breath' ? 5 : 1 })
      ease = easier
      bulbs = lit
      next = 0.6
      sent = 0
      taps = []
    },
    input({ kind, x, y = 0 }) {
      if (kind === 'down') {
        const far = holes.map(([hx, hy]) => Math.hypot(hx - x, hy - y)), near = far.indexOf(Math.min(...far))
        if (far[near] < reach) taps.push(near)
        return
      }
      if (kind !== 'key') return
      act.keyed = true
      if (!x && !y) { taps.push(act.cursor); return }
      const col = Math.max(0, Math.min(2, act.cursor % 3 + Math.sign(x))), row = y > 0 ? 0 : y < 0 ? 1 : Math.floor(act.cursor / 3)
      act.cursor = row * 3 + col
    },
    step(seconds, tell) {
      act.clock += seconds
      for (const hole of taps.splice(0)) {
        const pop = act.pops.find((p) => p.hole === hole && p.caught < 0)
        if (!pop) continue
        pop.caught = act.clock
        if (pop.raven) { act.lost = hole; tell('miss'); return }
        act.more--
        if (act.more) { tell('good'); continue }
        if (act.part === 'breath') { tell('won'); return }
        tell('good')
        bulbs++
        act.more = 1
        tell('bulb')
      }
      const gone = act.pops.find((p) => !p.raven && p.caught < 0 && act.clock > p.till)
      if (gone) { act.lost = gone.hole; tell('miss'); return }
      act.pops = act.pops.filter((p) => act.clock < (p.caught >= 0 ? p.caught + 0.45 : p.till))
      // How many look out at once: one, and two when it gets busy.
      const many = act.part === 'breath' || (act.part === 'rush' && bulbs >= 6) ? 2 : 1
      if (act.clock >= next && act.pops.filter((p) => p.caught < 0).length < many) {
        send()
        next = act.clock + (act.part === 'breath' ? 0.55 : 0.8)
      }
    },
  }
  return act
}
