// The monkey on the ball: rings come rolling, and at a tap it jumps. It has to be up in the air when a ring is there.
// Level 2: some rings hang low, and the monkey runs through them: no jump. Level 3: some hang so
// high that it takes a second tap in the air to reach them.
import type { Act, Level, Part } from './show'

export type MonkeyRing = { /** When it is where the monkey is. */ at: number; /** The colour it has. */ look: number; passed: boolean; /** 0 low, for running through; 1 a jump high; 2 as high as two jumps. */ tier: 0 | 1 | 2 }
export type Monkey = Act & {
  clock: number
  part: Part
  way: Level
  rings: MonkeyRing[]
  /** 0 on the ball, 1 at the top of a jump, about 2 at the top of a second one. */ height: number
  /** Seconds since it left the ball, or -1. */ jumped: number
  jumps: number
  /** The second jump of this leap has been taken. */ twice: boolean
  lost: number | null
}
/** How long a jump takes, and from which height on a ring is cleared; how high it may be for a low one, and must be for a tall one. */
export const jumpTime = 0.72, clears = 0.55, under = 0.4, reaches = 1.3
const leaves = 4 / jumpTime, falls = 8 / jumpTime / jumpTime
const lead = 0.2
/** A tap now takes it through the next ring. */
export const jumpNow = (act: Monkey): boolean => {
  const ring = act.rings.find(({ passed }) => !passed)
  if (!ring || ring.tier === 0) return false
  const wait = ring.at - act.clock
  if (ring.tier === 2) return act.jumped < 0 ? wait > 0.5 && wait < 0.84 : !act.twice && act.height > 0.6 && wait > 0.12 && wait < 0.5
  if (act.jumped >= 0) return false
  return wait > lead && wait < jumpTime / 2 + 0.06
}

export function createMonkey(seed = 1): Monkey {
  let ease = 1, bulbs = 0, n = 0, look = 0, next = 0, speed = 0, straight = 0
  const chance = () => { const v = Math.sin((seed * 5.31 + ++n) * 127.1) * 43758.5453; return v - Math.floor(v) }
  const act: Monkey = {
    clock: 0, part: 'learn', way: 1, rings: [], height: 0, jumped: -1, jumps: 0, twice: false, lost: null,
    begin(part, easier, lit, level = 1) {
      straight = 0
      Object.assign(act, { clock: 0, part, way: level, twice: false, rings: [], height: 0, jumped: -1, lost: null })
      ease = easier
      bulbs = lit
      next = 0.4
    },
    input({ kind }) {
      if (kind !== 'down' && kind !== 'key') return
      if (act.jumped < 0) { act.jumped = 0; act.jumps++; act.twice = false; speed = leaves }
      else if (act.way === 3 && !act.twice) { act.twice = true; act.jumps++; speed = leaves }
    },
    step(seconds, tell) {
      act.clock += seconds
      if (act.jumped >= 0) act.jumped += seconds
      if (act.way === 3) {
        // With a second jump there is no telling beforehand when it lands.
        if (act.jumped >= 0) { act.height += speed * seconds - falls * seconds * seconds / 2; speed -= falls * seconds }
        if (act.height <= 0) { act.height = 0; if (speed < 0) act.jumped = -1 }
      } else {
        if (act.jumped >= jumpTime) act.jumped = -1
        const t = act.jumped / jumpTime
        act.height = act.jumped >= 0 ? 4 * t * (1 - t) : 0
      }
      if (!act.rings.length && act.clock >= next) {
        const many = act.part === 'learn' ? act.way === 1 ? 1 : 2 : act.part === 'breath' ? 6 : bulbs < 6 ? 2 : 3
        let at = act.clock + 2.2 * ease
        // The gaps change, so that it is the eye that jumps and not a beat.
        for (let i = 0; i < many; i++) { act.rings.push({ at, look: look++ % 4, passed: false, tier: tier() }); at += (act.way === 3 ? 0.75 : 0) + (0.92 + chance() * (act.part === 'rush' ? 0.7 : 0.45)) * (ease > 1 ? 1.1 : 1) }
      }
      const ring = act.rings.find(({ passed }) => !passed)
      if (ring && act.clock >= ring.at) {
        if (ring.tier === 0 ? act.height > under : act.height < (ring.tier === 2 ? reaches : clears)) { act.lost = ring.look; tell('miss'); return }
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
  /** Now this kind and now that, but never the same more than twice. */
  function tier(): 0 | 1 | 2 {
    if (act.way === 1) return 1
    const other = act.way === 2 ? 0 : 2, plain = straight === 0 ? false : straight >= 2 ? false : straight <= -2 ? true : chance() < 0.5
    straight = plain ? Math.max(1, straight + 1) : Math.min(-1, straight - 1)
    return plain ? 1 : other
  }
  return act
}
