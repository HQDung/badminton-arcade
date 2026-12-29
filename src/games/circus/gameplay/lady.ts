// The lady in the air: she rises while the finger rests on the glass and sinks when it is gone. Rings of light drift by, and she passes through them.
// Level 2: the rings rise and sink as they come. Level 3: a storm cloud drifts ahead of each ring,
// right where she lies, so that she has to be gone before it is there.
import type { Act, Level, Part } from './show'

export type LadyRing = { /** When it is where she lies. */ at: number; /** How high it hangs, 0 to 1. */ y: number; /** Went by: 1 through it, -1 past it. */ gone: number; /** Level 2: its middle height, and where in its rising and sinking it is as it arrives. */ base: number; beat: number }
export type Cloud = { at: number; y: number; hit: boolean }
export type Lady = Act & {
  clock: number
  part: Part
  way: Level
  clouds: Cloud[]
  /** How high she is, 0 to 1, and how quickly she moves. */ y: number
  speed: number
  up: boolean
  rings: LadyRing[]
  /** Half of the way through a ring. */ gap: number
  lost: number | null
}
export const nextRing = (act: Lady): LadyRing | undefined => act.rings.find(({ gone }) => !gone)
const pull = 0.62
/** Half of a cloud's height, and for how long it is over her. */
export const cloudHalf = 0.13, cloudTime = 0.16

export function createLady(seed = 1): Lady {
  let ease = 1, bulbs = 0, n = 0, next = 0, before = 0.5
  const chance = () => { const v = Math.sin((seed * 8.23 + ++n) * 127.1) * 43758.5453; return v - Math.floor(v) }
  const act: Lady = {
    clock: 0, part: 'learn', way: 1, clouds: [], y: 0.35, speed: 0, up: false, rings: [], gap: 0.2, lost: null,
    begin(part, easier, lit, level = 1) {
      if (act.lost !== null) Object.assign(act, { y: 0.35, speed: 0, up: false })
      Object.assign(act, { clock: 0, part, way: level, clouds: [], rings: [], lost: null })
      ease = easier
      bulbs = lit
      next = 0.3
      before = act.y
      act.gap = (level === 2 ? 0.2 : 0.17) * ease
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
          if (act.way === 3) act.clouds.push({ at: at - (i ? gap * 0.5 : 0.8), y: i ? before : act.y, hit: false })
          before = Math.max(0.14, Math.min(0.9, before + way * far))
          if (act.way === 2) before = Math.max(0.26, Math.min(0.76, before))
          act.rings.push({ at, y: before, gone: 0, base: before, beat: chance() * Math.PI * 2 })
          at += gap
        }
      }
      if (act.way === 2) for (const ring of act.rings) if (!ring.gone) ring.y = ring.base + 0.24 * Math.sin((act.clock - ring.at) * (act.part === 'learn' ? 1.3 : 1.8) + ring.beat)
      for (const cloud of act.clouds) {
        // The first one comes at her wherever she waits for it.
        if (cloud === act.clouds[0] && cloud.at - act.clock > 1.7) cloud.y = Math.max(0.1, Math.min(0.9, act.y))
        if (cloud.hit || Math.abs(act.clock - cloud.at) > cloudTime || Math.abs(act.y - cloud.y) > cloudHalf / ease) continue
        cloud.hit = true
        if (act.part !== 'learn') { act.lost = cloud.y; tell('miss'); return }
        tell('near')
      }
      const ring = nextRing(act)
      if (!ring || act.clock < ring.at) return
      if (Math.abs(act.y - ring.y) > act.gap) {
        ring.gone = -1
        if (act.part !== 'learn') { act.lost = ring.y; tell('miss'); return }
        act.rings = []
        act.clouds = []
        next = act.clock + 0.3
        tell('near')
        return
      }
      ring.gone = 1
      if (ring !== act.rings[act.rings.length - 1]) { tell('good'); return }
      act.rings = []
      act.clouds = []
      next = act.clock + 0.2
      if (act.part === 'breath') { tell('won'); return }
      bulbs++
      tell('bulb')
    },
  }
  return act
}
