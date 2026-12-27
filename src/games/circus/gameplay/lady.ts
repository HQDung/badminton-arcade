// The lady in the air: she rises while the finger rests on the glass and sinks when it is gone. Rings of light drift by, and she passes through them.
import type { Act, Part } from './show'

export type LadyRing = { /** When it is where she lies. */ at: number; /** How high it hangs, 0 to 1. */ y: number; /** Went by: 1 through it, -1 past it. */ gone: number }
export type Lady = Act & {
  clock: number
  part: Part
  /** How high she is, 0 to 1, and how quickly she moves. */ y: number
  speed: number
  up: boolean
  rings: LadyRing[]
  /** Half of the way through a ring. */ gap: number
  lost: number | null
}
export const nextRing = (act: Lady): LadyRing | undefined => act.rings.find(({ gone }) => !gone)
const pull = 0.62

export function createLady(seed = 1): Lady {
  let ease = 1, bulbs = 0, n = 0, next = 0, before = 0.5
  const chance = () => { const v = Math.sin((seed * 8.23 + ++n) * 127.1) * 43758.5453; return v - Math.floor(v) }
  const act: Lady = {
    clock: 0, part: 'learn', y: 0.35, speed: 0, up: false, rings: [], gap: 0.2, lost: null,
    begin(part, easier, lit) {
      if (act.lost !== null) Object.assign(act, { y: 0.35, speed: 0, up: false })
      Object.assign(act, { clock: 0, part, rings: [], lost: null })
      ease = easier
      bulbs = lit
      next = 0.3
      before = act.y
      act.gap = 0.17 * ease
    },
    input({ kind }) {
      if (kind === 'down') act.up = true
      if (kind === 'up' || kind === 'cancel') act.up = false
    },
    step(seconds, tell) {
      act.clock += seconds
      act.speed += ((act.up ? pull : -pull) - act.speed) * (1 - Math.exp(-seconds * 6))
      act.y += act.speed * seconds
      if (act.y < 0 || act.y > 1) { act.y = Math.max(0, Math.min(1, act.y)); act.speed = 0 }
      if (!act.rings.length && act.clock >= next) {
        const many = act.part === 'learn' ? 1 : act.part === 'breath' ? 6 : 2, gap = (act.part === 'learn' ? 2 : act.part === 'rush' ? 1.5 - 0.04 * (bulbs - 3) : 1.25) * ease
        let at = act.clock + 2.6
        for (let i = 0; i < many; i++) {
          // High and low by turns, never where she could simply stay, and never farther than she can come.
          const far = Math.min(0.62, 0.3 + chance() * 0.34), way = before > 0.6 ? -1 : before < 0.4 ? 1 : chance() < 0.5 ? -1 : 1
          before = Math.max(0.14, Math.min(0.9, before + way * far))
          act.rings.push({ at, y: before, gone: 0 })
          at += gap
        }
      }
      const ring = nextRing(act)
      if (!ring || act.clock < ring.at) return
      if (Math.abs(act.y - ring.y) > act.gap) {
        ring.gone = -1
        if (act.part !== 'learn') { act.lost = ring.y; tell('miss'); return }
        act.rings = []
        next = act.clock + 0.3
        tell('near')
        return
      }
      ring.gone = 1
      if (ring !== act.rings[act.rings.length - 1]) { tell('good'); return }
      act.rings = []
      next = act.clock + 0.2
      if (act.part === 'breath') { tell('won'); return }
      bulbs++
      tell('bulb')
    },
  }
  return act
}
