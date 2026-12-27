// The giant bubble: it grows while the finger stays down, and is let go when it fills the golden ring.
import type { Act, Part } from './show'

export type Bubble = Act & {
  clock: number
  part: Part
  /** How large it is and the ring that asks for it, in the measure of the picture; 0 while there is none. */ size: number
  target: number
  /** How far off the ring still counts. */ gap: number
  blowing: boolean
  /** Seconds since one was let go well and flies, or -1; and how large that one is. */ away: number
  flew: number
  /** Bubbles that still have to fit before the act is won. */ more: number
  lost: number | null
}
const rise = 0.9, shrink = 1.8

export function createBubble(seed = 1): Bubble {
  let ease = 1, bulbs = 0, n = 0
  const chance = () => { const v = Math.sin((seed * 4.19 + ++n) * 127.1) * 43758.5453; return v - Math.floor(v) }
  const ask = () => {
    // Another size than the last one.
    const next = 0.34 + chance() * 0.34
    act.target = Math.abs(next - act.target) < 0.08 ? (next > 0.5 ? next - 0.14 : next + 0.14) : next
    act.size = 0
    act.away = -1
  }
  const speed = () => act.part === 'learn' ? 0.3 : act.part === 'rush' ? 0.42 + 0.035 * (bulbs - 3) : 0.64
  const act: Bubble = {
    clock: 0, part: 'learn', size: 0, target: 0.5, gap: 0.1, blowing: false, away: -1, flew: 0, more: 1, lost: null,
    begin(part, easier, lit) {
      Object.assign(act, { clock: 0, part, lost: null, blowing: false, more: part === 'breath' ? 3 : 1 })
      ease = easier
      bulbs = lit
      act.gap = (part === 'learn' ? 0.1 : part === 'rush' ? 0.075 : 0.065) * ease
      ask()
    },
    input({ kind, x }) {
      // The space bar is the finger: down with 0 and up again.
      if (act.away >= 0) return
      if (kind === 'down' || (kind === 'key' && x === 0)) { act.blowing = true; return }
      if (kind === 'cancel') { act.blowing = false; return }
      if (kind !== 'up' || !act.blowing) return
      act.blowing = false
      if (act.size >= act.target - act.gap) { act.flew = act.size; act.away = 0; act.size = 0 }
    },
    step(seconds, tell) {
      act.clock += seconds
      if (act.away >= 0) {
        const first = act.away === 0
        act.away += seconds
        if (first) { tell('good'); return }
        if (act.away < rise) return
        act.more--
        if (act.more) { ask(); return }
        if (act.part === 'breath') { act.away = -1; tell('won'); return }
        bulbs++
        act.more = 1
        ask()
        tell('bulb')
        return
      }
      if (!act.blowing) { act.size = Math.max(0, act.size - shrink * seconds); return }
      act.size += speed() * seconds
      if (act.size <= act.target + act.gap) return
      act.lost = act.size
      act.size = 0
      act.blowing = false
      tell('miss')
    },
  }
  return act
}
