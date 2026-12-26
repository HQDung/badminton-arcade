// The sleeping lion: held down one goes on tiptoe, let go one stands still. It stirs before it opens its eyes.
import type { Act, Part } from './show'

export type Lion = Act & {
  clock: number
  part: Part
  /** On the way there, putting the flower into the mane, or on the way back. */ stage: 'walk' | 'place' | 'back'
  since: number
  /** How far, 0 to 1. */ at: number
  walking: boolean
  eye: 'sleep' | 'stir' | 'open'
  /** When the eyes last changed. */ eyeAt: number
  lost: number | null
}
/** Walking is safe now. */
export const walkNow = (act: Lion): boolean => act.stage === 'walk' && act.eye === 'sleep'
export const placeTime = 0.65
const grace = 0.12

export function createLion(seed = 1): Lion {
  let ease = 1, bulbs = 0, n = 0, wakes: number[] = [], caught = 0
  const chance = () => { const v = Math.sin((seed * 8.17 + ++n) * 127.1) * 43758.5453; return v - Math.floor(v) }
  const speed = () => (act.part === 'learn' ? 0.42 : act.part === 'breath' ? 0.17 : 0.36 + 0.01 * (bulbs - 3)) / Math.sqrt(ease)
  const warning = () => (act.part === 'learn' ? 0.85 : act.part === 'breath' ? 0.62 : 0.72 - 0.02 * (bulbs - 3)) * ease
  /** The places on the way where it wakes: it always wakes before one is there. */
  const setOut = () => {
    act.stage = 'walk'
    act.since = act.clock
    act.at = 0
    const many = act.part === 'learn' ? 1 : act.part === 'breath' ? 4 : bulbs < 5 ? 1 : 2, room = 0.6 / many
    wakes = Array.from({ length: many }, (_, i) => 0.06 + room * (i + chance() * 0.45))
  }
  const look = (eye: Lion['eye']) => { act.eye = eye; act.eyeAt = act.clock; caught = 0 }
  const act: Lion = {
    clock: 0, part: 'learn', stage: 'walk', since: 0, at: 0, walking: false, eye: 'sleep', eyeAt: -9, lost: null,
    begin(part, easier, lit) {
      Object.assign(act, { clock: 0, part, walking: false, eye: 'sleep', eyeAt: -9, lost: null })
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
      const spent = act.clock - act.since, seen = act.clock - act.eyeAt
      if (act.stage === 'place') {
        if (spent < placeTime) return
        if (act.part === 'breath') { act.since = Infinity; tell('won'); return }
        bulbs++
        act.stage = 'back'
        act.since = act.clock
        tell('bulb')
        return
      }
      if (act.eye === 'stir' && seen >= warning()) look('open')
      else if (act.eye === 'open' && seen >= 0.95) look('sleep')
      if (act.stage === 'back') {
        act.at = Math.max(0, act.at - seconds * 2.4)
        // Whoever still holds on sets out again only when it sleeps.
        if (act.at === 0 && spent > 0.55 && act.eye === 'sleep') setOut()
        return
      }
      if (!act.walking) { caught = 0; return }
      if (act.eye === 'open') {
        caught += seconds
        if (caught < grace) return
        if (act.part !== 'learn') { act.lost = act.at; tell('miss'); return }
        act.stage = 'back'
        act.since = act.clock
        tell('near')
        return
      }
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
