// The rope: one walks by oneself and only keeps the pole level. Whoever leans leans further by
// itself; the finger tips the pole the other way. Wind and a balloon push, both seen in time.
import type { Act, Input, Part } from './show'

/** Something that pushes to `side`: a wind that swells and dies, or a balloon that bumps the pole. */
export type Gust = { kind: 'wind' | 'balloon'; side: -1 | 1; at: number; until: number }
export type Rope = Act & {
  clock: number
  part: Part
  /** How far they lean, more than 0 to the right; they go at 1. */
  tilt: number
  /** How far the finger tips the pole, -1 to 1. */
  pole: number
  /** What pushes right now. */
  push: number
  /** The share of the whole way that is behind them. */
  walked: number
  /** What is coming and what is there. */
  gusts: Gust[]
  /** Seconds in the light on one leg, and how far the light reaches to each side. */
  held: number
  zone: number
  lost: number | null
}

export const secondsPerBulb = 5, holdFor = 4, hushFor = 2.4
const wayInBulbs = 9
/** The finger need not go to the edge of the screen. */
const reach = 1.6
export const grows = 0.9, grip = 3.2
const seenAhead = 1.25, windTime = 1.3, bumpTime = 0.24
const wide = 0.5, narrow = 0.24

export function createRope(seed = 1): Rope {
  let ease = 1, wanted = 0, steady = 0, bulbs = 0, scared = false, next = 0, n = 0
  const chance = () => { const v = Math.sin((seed * 7.31 + ++n) * 127.1) * 43758.5453; return v - Math.floor(v) }
  const act: Rope = {
    clock: 0, part: 'learn', tilt: 0, pole: 0, push: 0, walked: 0, gusts: [], held: 0, zone: wide, lost: null,
    begin(part: Part, easier, lit) {
      Object.assign(act, { clock: 0, part, tilt: 0, pole: 0, push: 0, gusts: [], held: 0, zone: wide * easier, lost: null })
      ease = easier
      bulbs = lit
      wanted = steady = 0
      scared = false
      act.walked = Math.min(1, bulbs / wayInBulbs)
      next = part === 'learn' ? 6 : 3
    },
    input({ kind, x }: Input) {
      if (kind === 'up' || kind === 'cancel') wanted = 0
      else if (kind !== 'key') wanted = Math.max(-1, Math.min(1, x * reach))
    },
    step(seconds, tell) {
      act.clock += seconds
      const { clock, part } = act
      if (part !== 'breath' && clock > next - seenAhead) {
        // In the first part only the wind blows.
        const kind = part === 'rush' && chance() < 0.45 ? 'balloon' as const : 'wind' as const
        act.gusts.push({ kind, side: chance() < 0.5 ? -1 : 1, at: next, until: next + (kind === 'wind' ? windTime : bumpTime) })
        next += part === 'learn' ? 5 : 3.7 - 0.2 * (bulbs - 3) + chance() * 0.5
      }
      const shake = (part === 'learn' ? 0.2 : part === 'rush' ? 0.24 + 0.03 * (bulbs - 3) : 0.3) * (Math.sin(clock * 1.9 + seed) + 0.6 * Math.sin(clock * 3.1 + seed * 2.7))
      act.push = shake
      for (const { kind, side, at, until } of act.gusts) if (clock > at && clock < until) act.push += side * Math.sin((clock - at) / (until - at) * Math.PI) * (kind === 'wind' ? part === 'learn' ? 0.7 : 1.05 : 1.9)
      act.push /= ease
      act.pole += (wanted - act.pole) * (1 - Math.exp(-seconds * 14))
      act.tilt += (act.tilt * grows / ease + act.push + act.pole * grip) * seconds

      if (Math.abs(act.tilt) >= 1) {
        act.lost = act.tilt
        tell('miss')
        return
      }
      if (Math.abs(act.tilt) > 0.72 && !scared) { scared = true; tell('near') }
      if (Math.abs(act.tilt) < 0.35) scared = false
      if (act.gusts.length && act.gusts[0].until < clock) { act.gusts.shift(); tell('good') }
      if (part === 'breath') {
        if (clock < hushFor) return
        act.held = Math.max(0, act.held + (Math.abs(act.tilt) <= act.zone ? seconds : -seconds * 1.5))
        act.zone = (wide - (wide - narrow) * Math.min(1, act.held / holdFor)) * ease
        if (act.held >= holdFor) tell('won')
        return
      }
      steady += seconds
      act.walked = Math.min(1, (bulbs + steady / secondsPerBulb) / wayInBulbs)
      if (steady < secondsPerBulb) return
      steady -= secondsPerBulb
      bulbs++
      tell('bulb')
    },
  }
  return act
}

/** Where they are on the rope, from -1 at the back to 1 at the front, and which way they step: to the front, back again without turning, and to the middle. */
export function alongRope(walked: number): number {
  const way = walked * 5
  return way <= 2 ? way - 1 : way <= 4 ? 3 - way : way - 5
}
