// The ball of steel, driven by hand: the bike rides round after the finger, either way and as far round as one
// likes. Ride through the golden star to pick it; keep out of the red, where others are about to cut across.
// Level 2: the star rides away and has to be caught up with. Level 3: nobody cuts across, but one
// of them rides after the player all the time; the star may have to be reached the other way round.
import type { Act, Level, Part } from './show'

export type Wave = { /** When they cross. */ at: number; /** Seen since. */ from: number; /** Where on the round, in radians. */ spots: number[] }
export type Globe = Act & {
  clock: number
  part: Part
  mode: Level
  /** Level 3: whoever rides after them, and how quickly. */ chaser: number
  chasing: number
  /** Level 2: how quickly the star rides off. */ flees: number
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
  let chased = 0, random = seed >>> 0, next = 0, bulbs = 0, ease = 1, hit = false
  const chance = () => { random = random * 1664525 + 1013904223 >>> 0; return random / 4294967296 }
  const act: Globe = {
    clock: 0, part: 'learn', mode: 1, chaser: start + Math.PI, chasing: 0, flees: 0, angle: start, speed: 0, pace: 3, wish: null, star: start + first, gotAt: -9, gotAngle: 0, waves: [], zone: 0.36, bumpedAt: -9, lost: null,
    begin(part, easier, lit, level = 1) {
      // After a fall they set off again from the bottom.
      if (act.lost !== null) Object.assign(act, { angle: start, speed: 0, wish: null, star: start + first })
      if (level === 3 && (act.mode !== 3 || Math.abs(way(act.chaser, act.angle)) < 1.6)) act.chaser = act.angle + Math.PI
      Object.assign(act, { clock: 0, part, mode: level, chasing: 0, flees: 0, waves: [], gotAt: -9, bumpedAt: -9, lost: null })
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
      if (act.mode === 2) {
        // It sets off once the bike is near, and tires a little before it starts again.
        const near = Math.abs(way(act.star, act.angle)) < 1.9
        if (near) chased += seconds
        const want = Math.sign(way(act.star, act.angle)) * (near ? Math.max(0.15, 1 - chased / 2.6) : 0.25) * (act.part === 'learn' ? 1.3 : act.part === 'rush' ? 1.75 + 0.04 * (bulbs - 3) : 2.1) / ease
        act.flees += (want - act.flees) * (1 - Math.exp(-seconds * 5))
        act.star += act.flees * seconds
      }
      if (act.mode === 3) {
        const want = Math.sign(way(act.angle, act.chaser)) * (act.part === 'learn' ? 0.95 : act.part === 'rush' ? 1.35 + 0.06 * (bulbs - 3) : 1.85) / ease
        // Heavy as it is it needs a moment to turn round.
        act.chasing += (want - act.chasing) * (1 - Math.exp(-seconds * 2.6))
        act.chaser += act.chasing * seconds
        if (Math.abs(way(act.angle, act.chaser)) < 0.3 && act.clock > act.bumpedAt + 0.8) {
          if (act.part !== 'learn') { act.lost = act.angle; tell('miss'); return }
          act.bumpedAt = act.clock
          act.chaser = act.angle + Math.PI
          tell('near')
        }
      }
      if (Math.abs(way(act.angle, act.star)) < reach) {
        act.gotAt = act.clock
        chased = act.flees = 0
        act.gotAngle = act.star
        // The next one hangs well away, to one side or the other.
        act.star = act.angle + (chance() < 0.5 ? -1 : 1) * (1.6 + chance() * 1.5)
        if (act.part === 'breath') { tell('won'); return }
        bulbs++
        tell('bulb')
      }
      if (act.mode === 3) return
      if (!act.waves.length && act.clock >= next) {
        const ahead = (act.part === 'learn' ? 2.2 : act.part === 'rush' ? 1.8 : 1.5) * ease, many = act.part === 'learn' || act.mode === 2 ? 1 : act.part === 'breath' ? 3 : bulbs < 6 ? 1 : 2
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
