// The ball of steel: one rides round and round by oneself, a golden star hangs on the way, and a tap
// as the bike is on it picks it. Ten stars and it is done. Riding past one costs nothing.
import type { Act, Part } from './show'

export type Globe = Act & {
  clock: number
  part: Part
  /** Where on the round they are, anticlockwise from the right, and how quickly they ride. */ angle: number
  pace: number
  /** Where the star hangs, and half of what counts as on it. */ star: number
  zone: number
  /** When and where the last star was picked, and the last tap that found nothing. */ gotAt: number
  gotAngle: number
  missedAt: number
  missedAngle: number
  lost: number | null
}
const turn = Math.PI * 2, start = -Math.PI / 2, first = 2.6, settle = 0.35
/** How far the star still is, the way they ride: 0 to one whole round. */
export const ahead = (act: Globe): number => ((act.star - act.angle) % turn + turn) % turn
export const inStar = (act: Globe): boolean => { const far = ahead(act); return Math.min(far, turn - far) < act.zone }

export function createGlobe(seed = 1): Globe {
  let random = seed >>> 0, tapped = false
  const chance = () => { random = random * 1664525 + 1013904223 >>> 0; return random / 4294967296 }
  const act: Globe = {
    clock: 0, part: 'learn', angle: start, pace: 1.4, star: start + first, zone: 0.34, gotAt: -9, gotAngle: 0, missedAt: -9, missedAngle: 0, lost: null,
    begin(part, ease, bulbs) {
      // After a fall they are set on their way again from the bottom.
      if (act.lost !== null) Object.assign(act, { angle: start, star: start + first })
      Object.assign(act, { clock: 0, part, gotAt: -9, missedAt: -9, lost: null })
      tapped = false
      act.zone = 0.34 * ease
      act.pace = part === 'learn' ? 1.4 : part === 'rush' ? 1.6 + 0.06 * (bulbs - 3) : 2
    },
    input({ kind }) {
      if ((kind === 'down' || kind === 'key') && act.clock - act.gotAt >= settle) tapped = true
    },
    step(seconds, tell) {
      act.clock += seconds
      if (tapped) {
        tapped = false
        if (inStar(act)) {
          act.gotAt = act.clock
          act.gotAngle = act.star
          act.star = act.angle + 2.2 + chance() * 2.2
          tell(act.part === 'breath' ? 'won' : 'bulb')
        } else {
          act.missedAt = act.clock
          act.missedAngle = act.angle
          if (act.part === 'learn') tell('near')
          else { act.lost = act.angle; tell('miss'); return }
        }
      }
      act.angle += act.pace * seconds
    },
  }
  return act
}
