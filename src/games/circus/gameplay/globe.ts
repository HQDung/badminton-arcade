// The ball of steel: one rides round and round by oneself, and a tap turns round. Where others are
// going to cross, the track glows red in time: whoever is there when they come through is caught.
import type { Act, Part } from './show'

export type Wave = { /** When they cross. */ at: number; /** Seen since. */ from: number; /** Where on the round, in radians. */ spots: number[] }
export type Globe = Act & {
  clock: number
  part: Part
  /** Where on the round they are, anticlockwise from the right; which way they ride, and how quickly now. */ angle: number
  dir: 1 | -1
  speed: number
  pace: number
  /** What is coming; the first is there first. */ waves: Wave[]
  /** Half of what a crossing takes of the round. */ zone: number
  /** Crossings still to come in the last part. */ more: number
  turns: number
  lost: number | null
}
export const crossing = 0.26
const away = (a: number, b: number) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)))
/** Somebody crosses right where they are. */
export const hitBy = (act: Globe): boolean => {
  const wave = act.waves[0]
  return !!wave && act.clock >= wave.at && act.clock < wave.at + crossing && wave.spots.some((spot) => away(act.angle, spot) < act.zone)
}

/** Riding on would end in somebody's way, and it is time to turn round. */
export const turnNow = (act: Globe): boolean => {
  const wave = act.waves[0]
  if (!wave || wave.at - act.clock > 1.1) return false
  const there = act.angle + act.dir * act.pace * Math.max(0, wave.at + crossing / 2 - act.clock)
  return wave.spots.some((spot) => away(there, spot) < act.zone + act.pace * crossing / 2 + 0.05)
}

export function createGlobe(): Globe {
  let ease = 1, bulbs = 0, next = 0, scared = false
  const act: Globe = {
    clock: 0, part: 'learn', angle: -Math.PI / 2, dir: 1, speed: 0, pace: 1.4, waves: [], zone: 0.4, more: 0, turns: 0, lost: null,
    begin(part, easier, lit) {
      if (act.lost !== null) Object.assign(act, { angle: -Math.PI / 2, speed: 0 })
      Object.assign(act, { clock: 0, part, waves: [], lost: null, more: 4 })
      ease = easier
      bulbs = lit
      next = 1
      scared = false
      act.zone = 0.37 / ease
      act.pace = part === 'learn' ? 1.4 : part === 'rush' ? 1.7 + 0.08 * (bulbs - 3) : 2.1
    },
    input({ kind }) {
      if (kind !== 'down' && kind !== 'key') return
      act.dir = act.dir === 1 ? -1 : 1
      act.turns++
    },
    step(seconds, tell) {
      act.clock += seconds
      act.speed += (act.dir * act.pace - act.speed) * (1 - Math.exp(-seconds * 9))
      act.angle += act.speed * seconds
      if (!act.waves.length && act.clock >= next) {
        const ahead = (act.part === 'learn' ? 2.1 : act.part === 'rush' ? 1.75 - 0.05 * (bulbs - 3) : 1.45) * ease
        // The first one comes just where they are heading, the second where they are now, so that standing about is no way out; the third in the longer gap.
        const first = act.angle + act.dir * act.pace * (ahead + crossing / 2), many = act.part === 'learn' ? 1 : act.part === 'breath' ? 3 : bulbs < 5 ? 1 : 2, here = act.angle, wide = first - here
        act.waves.push({ from: act.clock, at: act.clock + ahead, spots: [first, here, here + (Math.abs(wide) > Math.PI ? wide / 2 : wide / 2 + Math.PI)].slice(0, many) })
      }
      const wave = act.waves[0]
      if (!wave) return
      if (hitBy(act)) { act.lost = act.angle; tell('miss'); return }
      if (act.clock >= wave.at && !scared && wave.spots.some((spot) => away(act.angle, spot) < act.zone + 0.16)) { scared = true; tell('near') }
      if (act.clock < wave.at + crossing) return
      act.waves.shift()
      scared = false
      next = act.clock + (act.part === 'breath' ? 0.25 : 0.5)
      if (act.part === 'breath') { act.more--; tell(act.more ? 'good' : 'won'); return }
      bulbs++
      tell('bulb')
    },
  }
  return act
}
