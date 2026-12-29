// The giant bubble: it grows while the finger stays down, and is let go when it fills the golden ring.
// Level 2: the ring breathes in and out, so that there is a moment for letting go. Level 3: it takes a
// tap for every puff, the bubble leaks, and has to be kept in the ring for a while.
import type { Act, Level, Part } from './show'

export type Bubble = Act & {
  clock: number
  part: Part
  way: Level
  /** How large it is and the ring that asks for it, in the measure of the picture; 0 while there is none. */ size: number
  target: number
  /** How far off the ring still counts. */ gap: number
  blowing: boolean
  /** Level 3: how long it has been kept in the ring, 0 to 1, and when the last puff was given. */ kept: number
  puffAt: number
  /** Where the ring will be after so many seconds. */ ringIn(seconds: number): number
  /** Seconds since one was let go well and flies, or -1; and how large that one is. */ away: number
  flew: number
  /** Bubbles that still have to fit before the act is won. */ more: number
  lost: number | null
}
const breathes = 0.13, puff = 0.095, keep = 1.3, rise = 0.9, shrink = 1.8

export function createBubble(seed = 1): Bubble {
  let ease = 1, bulbs = 0, n = 0, middle = 0.5, puffs = 0
  const chance = () => { const v = Math.sin((seed * 4.19 + ++n) * 127.1) * 43758.5453; return v - Math.floor(v) }
  const ask = () => {
    // Another size than the last one.
    const next = 0.34 + chance() * 0.34
    act.target = Math.abs(next - act.target) < 0.08 ? (next > 0.5 ? next - 0.14 : next + 0.14) : next
    middle = act.target
    puffs = act.kept = 0
    act.size = 0
    act.away = -1
  }
  const breath = () => (act.part === 'learn' ? 1.7 : act.part === 'rush' ? 2.1 + 0.08 * (bulbs - 3) : 2.8) / ease
  const leak = () => (act.part === 'learn' ? 0.13 : act.part === 'rush' ? 0.2 + 0.012 * (bulbs - 3) : 0.29) / ease
  const speed = () => act.part === 'learn' ? 0.3 : act.part === 'rush' ? 0.42 + 0.035 * (bulbs - 3) : 0.64
  const act: Bubble = {
    clock: 0, part: 'learn', way: 1, size: 0, target: 0.5, gap: 0.1, blowing: false, kept: 0, puffAt: -9, ringIn: (seconds) => act.way === 2 ? middle + breathes * Math.sin((act.clock + seconds) * breath()) : act.target, away: -1, flew: 0, more: 1, lost: null,
    begin(part, easier, lit, level = 1) {
      Object.assign(act, { clock: 0, part, way: level, puffAt: -9, lost: null, blowing: false, more: part === 'breath' ? 3 : 1 })
      ease = easier
      bulbs = lit
      act.gap = (part === 'learn' ? 0.1 : part === 'rush' ? 0.075 : 0.065) * ease
      if (level === 3) act.gap *= 1.25
      ask()
    },
    input({ kind, x }) {
      // The space bar is the finger: down with 0 and up again.
      if (act.away >= 0) return
      if (act.way === 3) { if (kind === 'down' || (kind === 'key' && x === 0)) puffs++; return }
      if (kind === 'down' || (kind === 'key' && x === 0)) { act.blowing = true; return }
      if (kind === 'cancel') { act.blowing = false; return }
      if (kind !== 'up' || !act.blowing) return
      act.blowing = false
      if (Math.abs(act.size - act.target) <= act.gap) { act.flew = act.size; act.away = 0; act.size = 0 }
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
      if (act.way === 2) act.target = act.ringIn(0)
      if (act.way === 3) {
        if (puffs) { act.size += puffs * puff; act.puffAt = act.clock; puffs = 0 }
        act.size = Math.max(0, act.size - leak() * seconds)
        act.kept = Math.max(0, Math.min(1, act.kept + (Math.abs(act.size - act.target) <= act.gap ? seconds / keep : -seconds / keep * 0.7)))
        if (act.kept >= 1) { act.flew = act.size; act.away = 0; act.size = 0; return }
        if (act.size > act.target + act.gap + 0.1) { act.lost = act.size; act.size = 0; tell('miss') }
        return
      }
      if (!act.blowing) { act.size = Math.max(0, act.size - shrink * seconds); return }
      act.size += speed() * seconds
      if (act.size <= (act.way === 2 ? middle + breathes : act.target) + act.gap) return
      act.lost = act.size
      act.size = 0
      act.blowing = false
      tell('miss')
    },
  }
  return act
}
