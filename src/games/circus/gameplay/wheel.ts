// The wheel of balloons: it turns by itself, and a tap throws. The balloon that is at the lowest point when the throw arrives goes pop.
import type { Act, Part } from './show'

export type Balloon = { /** Where on the wheel, in radians. */ at: number; look: number; /** When it went pop, or -1. */ popped: number }
export type Wheel = Act & {
  clock: number
  part: Part
  /** How far the wheel has turned; the lowest point is 0. */ angle: number
  speed: number
  balloons: Balloon[]
  /** Seconds since the throw, or -1. */ thrown: number
  /** Where on the wheel throws stick that hit the wood. */ stuck: number[]
  throws: number
  /** Seconds since the last balloon of this turn went pop, or -1. */ calm: number
  lost: number | null
}
export const flight = 0.26, halfBalloon = 0.27
const rest = 0.55
const turn = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))
/** The balloon that would be hit after this long, or -1. */
const hitAfter = (act: Wheel, seconds: number, half: number) => act.balloons.findIndex(({ at, popped }) => popped < 0 && Math.abs(turn(at + act.angle + act.speed * seconds)) < half)
/** A throw now meets a balloon. */
export const throwNow = (act: Wheel): boolean => act.thrown < 0 && act.calm < 0 && hitAfter(act, flight, halfBalloon * 0.92) >= 0 && hitAfter(act, flight + 0.1, halfBalloon * 0.7) >= 0

export function createWheel(seed = 1): Wheel {
  let ease = 1, bulbs = 0, n = 0, look = 0, way = 1
  const chance = () => { const v = Math.sin((seed * 7.07 + ++n) * 127.1) * 43758.5453; return v - Math.floor(v) }
  const hang = () => {
    const many = act.part === 'learn' ? 1 : act.part === 'breath' ? 5 : 2, first = -act.angle + Math.PI * (0.8 + chance() * 0.5) * -way
    act.balloons = Array.from({ length: many }, (_, i) => ({ at: first + (many === 5 ? i / 5 * Math.PI * 2 + (chance() - 0.5) * 0.3 : i * (1.3 + chance() * 1.9)), look: look++ % 5, popped: -1 }))
    act.stuck = []
    act.calm = act.thrown = -1
  }
  const act: Wheel = {
    clock: 0, part: 'learn', angle: 0, speed: 1, balloons: [], thrown: -1, stuck: [], throws: 0, calm: -1, lost: null,
    begin(part, easier, lit) {
      Object.assign(act, { clock: 0, part, lost: null })
      ease = easier
      bulbs = lit
      act.speed = way * pace()
      hang()
    },
    input({ kind }) {
      if ((kind === 'down' || kind === 'key') && act.thrown < 0 && act.calm < 0) { act.thrown = 0; act.throws++ }
    },
    step(seconds, tell) {
      act.clock += seconds
      // The wheel changes its pace a little at a time, never in the middle of a throw.
      if (act.thrown < 0) act.speed += (way * pace() - act.speed) * (1 - Math.exp(-seconds * 4))
      act.angle += act.speed * seconds
      if (act.calm >= 0) {
        act.calm += seconds
        if (act.calm < rest) return
        if (act.part === 'breath') { tell('won'); return }
        bulbs++
        // Later on it goes the other way round each time.
        if (bulbs > 5) way = -way
        hang()
        tell('bulb')
        return
      }
      if (act.thrown < 0) return
      act.thrown += seconds
      if (act.thrown < flight) return
      act.thrown = -1
      const hit = hitAfter(act, 0, halfBalloon * (ease > 1 ? 1.15 : 1))
      if (hit >= 0) {
        act.balloons[hit].popped = act.clock
        tell('good')
        if (act.balloons.every(({ popped }) => popped >= 0)) act.calm = 0
        return
      }
      if (act.part === 'learn') { act.stuck.push(-act.angle); if (act.stuck.length > 6) act.stuck.shift(); tell('near'); return }
      act.lost = -act.angle
      tell('miss')
    },
  }
  const pace = () => (act.part === 'learn' ? 1.15 : act.part === 'breath' ? 1.75 : 1.4 + 0.07 * (bulbs - 3)) / ease
  hang()
  return act
}
