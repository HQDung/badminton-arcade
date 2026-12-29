// The sleeping lion: held down one goes on tiptoe, let go one stands still. It stirs before it opens its eyes.
// Level 2: it is awake and lets its eyes wander over the way there and back: whoever is in that light
// stands still. Level 3: every step makes a noise, and only short ways at a time let it fade.
import type { Act, Level, Part } from './show'

export type Lion = Act & {
  clock: number
  part: Part
  way: Level
  /** Level 2: where on the way it looks, 0 to 1. */ gaze: number
  gazeIn(seconds: number): number
  /** Level 3: how loud it has become, 0 to 1. */ noise: number
  /** Level 3: time to stand until it is quiet again. */ hush: boolean
  /** On the way there, putting the flower into the mane, or on the way back. */ stage: 'walk' | 'place' | 'back'
  since: number
  /** How far, 0 to 1. */ at: number
  walking: boolean
  eye: 'sleep' | 'stir' | 'open'
  /** When the eyes last changed. */ eyeAt: number
  lost: number | null
}
/** Half of what its eyes take of the way. */
export const seen = 0.13
/** Walking is safe now. */
export const walkNow = (act: Lion): boolean => {
  if (act.stage !== 'walk') return false
  if (act.way === 2) return Math.abs(act.at - act.gazeIn(0)) > seen + 0.03 && Math.abs(act.at - act.gazeIn(0.22)) > seen + 0.03
  return act.eye === 'sleep' && !act.hush
}
export const placeTime = 0.65
const grace = 0.12

export function createLion(seed = 1): Lion {
  let ease = 1, bulbs = 0, n = 0, phase = 0, wakes: number[] = [], caught = 0
  const chance = () => { const v = Math.sin((seed * 8.17 + ++n) * 127.1) * 43758.5453; return v - Math.floor(v) }
  const speed = () => (act.part === 'learn' ? 0.42 : act.part === 'breath' ? 0.17 : 0.36 + 0.01 * (bulbs - 3)) / Math.sqrt(ease)
  const warning = () => (act.part === 'learn' ? 0.85 : act.part === 'breath' ? 0.62 : 0.72 - 0.02 * (bulbs - 3)) * ease
  /** The places on the way where it wakes: it always wakes before one is there. */
  const setOut = () => {
    act.stage = 'walk'
    act.since = act.clock
    act.at = 0
    const many = act.part === 'learn' ? 1 : act.part === 'breath' ? 4 : bulbs < 5 ? 1 : 2, room = 0.6 / many
    act.noise = 0
    act.hush = false
    // On level 2 it never sleeps, and while level 3 is learnt only the noise can wake it.
    wakes = act.way === 2 || (act.way === 3 && act.part === 'learn') ? [] : Array.from({ length: act.way === 3 ? Math.ceil(many / 2) : many }, (_, i) => 0.06 + room * (i + chance() * 0.45))
  }
  const look = (eye: Lion['eye']) => { act.eye = eye; act.eyeAt = act.clock; caught = 0 }
  const wander = () => (act.part === 'learn' ? 1.15 : act.part === 'breath' ? 1.75 : 1.4 + 0.04 * (bulbs - 3)) / ease
  const loud = () => (act.part === 'learn' ? 1.05 : act.part === 'breath' ? 1.5 : 1.3 + 0.03 * (bulbs - 3)) / ease
  const act: Lion = {
    clock: 0, part: 'learn', way: 1, gaze: 0, noise: 0, hush: false, gazeIn: (seconds) => 0.52 + 0.58 * Math.cos(phase + wander() * seconds), stage: 'walk', since: 0, at: 0, walking: false, eye: 'sleep', eyeAt: -9, lost: null,
    begin(part, easier, lit, level = 1) {
      phase = 0
      Object.assign(act, { clock: 0, part, way: level, noise: 0, hush: false, walking: false, eye: 'sleep', eyeAt: -9, lost: null })
      ease = easier
      bulbs = lit
      caught = 0
      setOut()
    },
    input({ kind }) {
      if (kind === 'down') act.walking = true
      else if (kind === 'up' || kind === 'cancel') act.walking = false
    },
    step(seconds, tell) {
      act.clock += seconds
      const spent = act.clock - act.since, looked = act.clock - act.eyeAt
      if (act.stage === 'place') {
        if (spent < placeTime) return
        if (act.part === 'breath') { act.since = Infinity; tell('won'); return }
        bulbs++
        act.stage = 'back'
        act.since = act.clock
        tell('bulb')
        return
      }
      if (act.eye === 'stir' && looked >= warning()) look('open')
      else if (act.eye === 'open' && looked >= 0.95) look('sleep')
      if (act.stage === 'back') {
        act.at = Math.max(0, act.at - seconds * 2.4)
        // Whoever still holds on sets out again only when it sleeps.
        if (act.at === 0 && spent > 0.55 && act.eye === 'sleep') setOut()
        return
      }
      if (act.way === 2) { phase += wander() * seconds; act.gaze = act.gazeIn(0) }
      if (act.way === 3) {
        act.noise = Math.max(0, Math.min(1, act.noise + (act.walking && act.eye !== 'open' ? loud() : -1.25) * seconds))
        act.hush = act.noise > 0.62 || (act.hush && act.noise > 0.12)
        // Too loud: its eyes are open at once.
        if (act.noise >= 1 && act.eye !== 'open') { look('open'); caught = grace }
      }
      if (!act.walking) { caught = 0; return }
      if (act.eye === 'open' || (act.way === 2 && Math.abs(act.at - act.gaze) < seen)) {
        caught += seconds
        if (caught < grace) return
        if (act.part !== 'learn') { act.lost = act.at; tell('miss'); return }
        act.stage = 'back'
        act.since = act.clock
        tell('near')
        return
      }
      if (act.way === 2) caught = 0
      act.at = Math.min(1, act.at + speed() * seconds)
      if (act.eye === 'sleep' && wakes.length && act.at >= wakes[0]) { wakes.shift(); look('stir') }
      if (act.at < 1) return
      act.stage = 'place'
      act.since = act.clock
      look('sleep')
      tell('good')
    },
  }
  setOut()
  return act
}
