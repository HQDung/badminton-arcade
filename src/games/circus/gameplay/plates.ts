// Plates come down over the ring; the unicycle follows the finger to catch them on
// the head. A higher stack rides more slowly. The last one flies in from the far side.
import type { Act, Input, Part } from './show'

export type Plate = { look: number; /** Where it comes down. */ x: number; /** Where it is let go. */ from: number; up: number; down: number }
export type Plates = Act & {
  clock: number
  part: Part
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
const falls = 1.7, flies = 2.3, hush = 1.6
const learnEvery = 3.6, looks = 5

export const speedWith = (plates: number) => 5.2 - 1.8 * Math.min(1, plates / 15)
export const stackAt = (bulbs: number) => bulbs <= 3 ? bulbs : 3 + (bulbs - 3) * 2

export function createPlates(seed = 1): Plates {
  let ease = 1, caught = 0, sent = 0, next = 0, before = 0, random = seed * 7919 + 1
  const roll = () => (random = random * 16807 % 2147483647) / 2147483647
  const act: Plates = {
    clock: 0, part: 'learn', x: 0, speed: 0, target: 0, falling: [], stack: [], lost: null,
    begin(part, easier, bulbs) {
      Object.assign(act, { clock: 0, part, x: 0, speed: 0, target: 0, falling: [], lost: null })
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
      act.falling.push({ look: 4, x: side * 2, from: -side * 5, up: act.clock, down: act.clock + flies })
      return
    }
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
    act.falling.push({ look: (sent + act.stack.length) % looks, x, from: x, up: act.clock, down: act.clock + falls })
    before = x
    sent++
    next = act.clock + every
  }
  return act
}
