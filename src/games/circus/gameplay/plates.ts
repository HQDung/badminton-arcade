// Plates come down over the ring; the unicycle follows the finger to catch them on
// the head. A higher stack rides more slowly. The last one flies in from the far side.
// Level 2: all of them come in an arc from the left or the right. Level 3: they fly over the
// head to the far side, turn there like a boomerang, and come down on their way back.
import type { Act, Input, Level, Part } from './show'

export type Plate = { look: number; /** Where it comes down. */ x: number; /** Where it is let go. */ from: number; up: number; down: number }
export type Plates = Act & {
  clock: number
  part: Part
  way: Level
  x: number
  speed: number
  target: number
  falling: Plate[]
  /** How far each plate on the head sits off the one below, bottom first. */
  stack: { look: number; off: number }[]
  /** The plate that went past, once one has. */
  lost: Plate | null
}

export const edge = 2.5
export const catchWidth = 0.42
const surely = 0.28
/** How long a plate can be seen before it is down. */
const falls = 1.7, flies = 2.3, returns = 3, hush = 1.6
/** Where a plate leaves the wings, and how far beyond the middle it turns round. */
const wing = 5, turnsAt = 2.5, turned = 0.52
const learnEvery = 3.6, looks = 5

export const speedWith = (plates: number) => 5.2 - 1.8 * Math.min(1, plates / 15)
export const stackAt = (bulbs: number) => bulbs <= 3 ? bulbs : 3 + (bulbs - 3) * 2

/** Where a plate is from side to side, `t` running from 0 when it is let go to 1 when it is down. */
export function plateX(plate: Plate, way: Level, t: number): number {
  if (way !== 3 || plate.from === plate.x) return plate.from + (plate.x - plate.from) * t
  const far = -Math.sign(plate.from) * turnsAt
  return t < turned ? plate.from + (far - plate.from) * Math.sin(t / turned * Math.PI / 2) : far + (plate.x - far) * (1 - Math.cos((t - turned) / (1 - turned) * Math.PI / 2))
}
/** It has turned, and comes back to be caught. */
export const comesBack = (way: Level, t: number) => way !== 3 || t >= turned

export function createPlates(seed = 1): Plates {
  let ease = 1, caught = 0, sent = 0, next = 0, before = 0, random = seed * 7919 + 1
  const roll = () => (random = random * 16807 % 2147483647) / 2147483647
  const act: Plates = {
    clock: 0, part: 'learn', way: 1, x: 0, speed: 0, target: 0, falling: [], stack: [], lost: null,
    begin(part, easier, bulbs, level = 1) {
      Object.assign(act, { clock: 0, part, way: level, x: 0, speed: 0, target: 0, falling: [], lost: null })
      ease = easier
      caught = 0
      sent = part === 'rush' ? (bulbs - 3) * 2 : bulbs
      before = 0
      next = part === 'breath' ? hush : 0.9
      act.stack = Array.from({ length: stackAt(bulbs) }, (_, i) => ({ look: i % looks, off: Math.sin(i * 2.4) * 0.03 }))
    },
    input(i: Input) {
      act.target = Math.max(-edge, Math.min(edge, i.x * edge))
    },
    step(seconds, tell) {
      act.clock += seconds
      ride(seconds)
      if (act.clock >= next && act.falling.length < 2) letGo()
      const plate = act.falling[0]
      if (!plate || act.clock < plate.down) return
      act.falling.shift()
      const off = plate.x - act.x, wide = Math.abs(off)
      if (wide > catchWidth * ease) {
        act.lost = plate
        tell('miss')
        return
      }
      act.stack.push({ look: plate.look, off: off * 0.35 })
      tell(wide > surely * ease ? 'near' : 'good')
      if (act.part === 'breath') tell('won')
      else if (act.part === 'learn' || ++caught % 2 === 0) tell('bulb')
    },
  }

  function ride(seconds: number) {
    const top = speedWith(act.stack.length), want = Math.max(-top, Math.min(top, (act.target - act.x) * 7))
    const push = (24 - act.stack.length * 0.6) * seconds
    act.speed += Math.max(-push, Math.min(push, want - act.speed))
    act.x += act.speed * seconds
    if (Math.abs(act.x) <= edge) return
    act.x = Math.sign(act.x) * edge
    act.speed = 0
  }

  function letGo() {
    if (act.part === 'breath') {
      if (sent < 0) return
      sent = -1
      const side = act.x > 0 ? -1 : 1
      act.falling.push({ look: 4, x: side * (act.way === 3 ? 0.6 : 2), from: -side * wing, up: act.clock, down: act.clock + (act.way === 3 ? returns + 0.4 : flies) })
      return
    }
    const flight = act.way === 1 ? falls : act.way === 2 ? 2 : returns, side = roll() < 0.5 ? -1 : 1
    const every = act.part === 'learn' ? learnEvery : 2.5 - 0.8 * Math.min(1, sent / 11)
    // Far enough to have to ride, near enough to get there.
    const reach = Math.min(3.6, speedWith(act.stack.length + 1) * (every - 0.55) * 0.7)
    let x = 0
    for (let i = 0; i < 40; i++) {
      x = (roll() * 2 - 1) * 2.2
      const way = Math.abs(x - before)
      if (way >= 0.9 && way <= reach) break
      x = before + (before > 0 ? -1 : 1)
    }
    act.falling.push({ look: (sent + act.stack.length) % looks, x, from: act.way === 1 ? x : side * wing, up: act.clock, down: act.clock + flight })
    before = x
    sent++
    next = act.clock + every
  }
  return act
}
