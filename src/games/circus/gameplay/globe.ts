// The ball of steel, driven by hand: the bike rides round after the finger, either way and as far round as one
// likes. Ride through the golden star to pick it; keep out of the red, where others are about to cut across.
import type { Act, Part } from './show'

export type Wave = { /** When they cross. */ at: number; /** Seen since. */ from: number; /** Where on the round, in radians. */ spots: number[] }
export type Globe = Act & {
  clock: number
  part: Part
  /** Where on the round they are, anticlockwise from the right; how quickly they ride, and the most they can. */ angle: number
  speed: number
  pace: number
  /** Where the finger or the keys want them; null while they coast. */ wish: number | null
  /** Where the star hangs, and when and where the last one was picked. */ star: number
  gotAt: number
  gotAngle: number
  /** What is coming; the first is there first. */ waves: Wave[]
  /** Half of what a crossing takes of the round. */ zone: number
  /** The last time one brushed past while learning. */ bumpedAt: number
  lost: number | null
}
export const crossing = 0.26, reach = 0.22
const start = -Math.PI / 2, first = 2.6
/** The short way from `b` round to `a`, anticlockwise positive. */
export const way = (a: number, b: number): number => Math.atan2(Math.sin(a - b), Math.cos(a - b))
/** Somebody crosses right where they are. */
export const hitBy = (act: Globe): boolean => {
  const wave = act.waves[0]
  return !!wave && act.clock >= wave.at && act.clock < wave.at + crossing && wave.spots.some((spot) => Math.abs(way(act.angle, spot)) < act.zone)
}

export function createGlobe(seed = 1): Globe {
  let random = seed >>> 0, next = 0, bulbs = 0, ease = 1, hit = false
  const chance = () => { random = random * 1664525 + 1013904223 >>> 0; return random / 4294967296 }
  const act: Globe = {
    clock: 0, part: 'learn', angle: start, speed: 0, pace: 3, wish: null, star: start + first, gotAt: -9, gotAngle: 0, waves: [], zone: 0.36, bumpedAt: -9, lost: null,
    begin(part, easier, lit) {
      // After a fall they set off again from the bottom.
      if (act.lost !== null) Object.assign(act, { angle: start, speed: 0, wish: null, star: start + first })
      Object.assign(act, { clock: 0, part, waves: [], gotAt: -9, bumpedAt: -9, lost: null })
      ease = easier
      bulbs = lit
      next = part === 'learn' ? 2.5 : 1
      hit = false
      // Wider margins are a narrower place to keep out of.
      act.zone = 0.36 / ease
      act.pace = part === 'learn' ? 3 : part === 'rush' ? 3.3 : 3.6
    },
    input({ kind, x, y = 0 }) {
      if (kind === 'up' || kind === 'cancel') act.wish = null
      else if (Math.hypot(x, y) > 0.15) act.wish = Math.atan2(y, x)
      // A key let go.
      else if (kind === 'key') act.wish = null
    },
    step(seconds, tell) {
      act.clock += seconds
      const want = act.wish === null ? 0 : Math.max(-act.pace, Math.min(act.pace, way(act.wish, act.angle) * 7))
      act.speed += (want - act.speed) * (1 - Math.exp(-seconds * (act.wish === null ? 4 : 10)))
      act.angle += act.speed * seconds
      if (Math.abs(way(act.angle, act.star)) < reach) {
        act.gotAt = act.clock
        act.gotAngle = act.star
        // The next one hangs well away, to one side or the other.
        act.star = act.angle + (chance() < 0.5 ? -1 : 1) * (1.6 + chance() * 1.5)
        if (act.part === 'breath') { tell('won'); return }
        bulbs++
        tell('bulb')
      }
      if (!act.waves.length && act.clock >= next) {
        const ahead = (act.part === 'learn' ? 2.2 : act.part === 'rush' ? 1.8 : 1.5) * ease, many = act.part === 'learn' ? 1 : act.part === 'breath' ? 3 : bulbs < 6 ? 1 : 2
        // One where they are, so that standing about is no way out; then on the star, and one across from it.
        act.waves.push({ from: act.clock, at: act.clock + ahead, spots: [act.angle, act.star, act.star + Math.PI * 0.75].slice(0, many) })
      }
      const wave = act.waves[0]
      if (!wave) return
      if (hitBy(act) && !hit) {
        hit = true
        if (act.part !== 'learn') { act.lost = act.angle; tell('miss'); return }
        act.bumpedAt = act.clock
        tell('near')
      }
      if (act.clock < wave.at + crossing) return
      act.waves.shift()
      hit = false
      next = act.clock + (act.part === 'learn' ? 1.2 : act.part === 'rush' ? 0.7 : 0.4)
    },
  }
  return act
}
