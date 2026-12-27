// Plates on their sticks. One of them slows down and calls: a lamp falls on it and a ring closes
// round it. A tap on it spins it up again and lights a bulb. At the end all seven call, one after
// the other, and want the same tap.
import type { Act, Input, Part } from './show'

export type SpunPlate = {
  slot: number
  asks: boolean
  /** The time it still has while it calls, from 1 to 0, when it falls. */ left: number
  /** Seconds from the call to the fall. */ time: number
  /** Seconds it still shakes after a tap it did not need. */ wild: number
}
export type Spinning = Act & {
  clock: number
  part: Part
  plates: SpunPlate[]
  /** The slot that was touched last or that the keys went to, and when it was spun. */ touched: number
  touchedAt: number
  lost: number | null
}

export const slots = 7
/** Where a stick stands, from -1 to 1. */
export const slotX = (slot: number) => (slot - 3) / 3
const fingerWide = 0.3, wildTime = 0.6, hush = 1.6, rolling = 0.65
/** The middle ones first, so that a few of them stand apart. */
const order = [3, 1, 5, 6, 0, 4, 2]
const plenty = (part: Part, bulbs: number) => part === 'learn' ? 3 : part === 'breath' ? slots : Math.min(6, 4 + Math.floor((bulbs - 3) / 2))
/** Late in the act a second plate calls before the first is helped. */
const atOnce = (part: Part, bulbs: number) => part === 'breath' ? slots : bulbs < 6 ? 1 : 2

export function createSpinning(seed = 1): Spinning {
  let ease = 1, bulbs = 0, n = 0, next = 0, before = -1, saved = 0
  const taps: number[] = []
  const chance = () => { const v = Math.sin((seed * 3.77 + ++n) * 127.1) * 43758.5453; return v - Math.floor(v) }
  const calm = (slot: number): SpunPlate => ({ slot, asks: false, left: 1, time: 1, wild: 0 })
  const act: Spinning = {
    clock: 0, part: 'learn', plates: [], touched: -1, touchedAt: -9, lost: null,
    begin(part: Part, easier, lit) {
      Object.assign(act, { clock: 0, part, touched: -1, touchedAt: -9, lost: null })
      ease = easier
      bulbs = lit
      saved = 0
      before = -1
      next = part === 'breath' ? hush : 1
      taps.length = 0
      act.plates = order.slice(0, plenty(part, bulbs)).map(calm)
    },
    input({ kind, x }: Input) {
      if (kind === 'key' && x) {
        // From plate to plate; the first press starts from the middle.
        const from = act.touched < 0 ? 3 : act.touched
        let to = -1
        for (const { slot } of act.plates) if ((slot - from) * x > 0 && (to < 0 || Math.abs(slot - from) < Math.abs(to - from))) to = slot
        if (to >= 0) { act.touched = to; act.touchedAt = -9 }
        return
      }
      if (kind === 'key') { taps.push(act.touched < 0 ? 3 : act.touched); return }
      if (kind !== 'down') return
      let near = fingerWide, at = -1
      for (const { slot } of act.plates) if (Math.abs(slotX(slot) - x) < near) { near = Math.abs(slotX(slot) - x); at = slot }
      if (at >= 0) taps.push(at)
    },
    step(seconds, tell) {
      act.clock += seconds
      while (taps.length) {
        const slot = taps.shift(), plate = act.plates.find((one) => one.slot === slot)
        if (!plate) continue
        act.touched = plate.slot
        act.touchedAt = act.clock
        if (!plate.asks) {
          // While they learn it, and while nothing calls, a wrong tap is only a tap.
          if (act.part === 'learn' || !act.plates.some(({ asks }) => asks)) continue
          plate.wild = wildTime
          for (const one of act.plates) if (one.asks) one.left -= 0.28
          tell('near')
          continue
        }
        plate.asks = false
        plate.left = 1
        saved++
        tell('good')
        if (act.part === 'breath') { if (saved === slots) { tell('won'); return } continue }
        bulbs++
        next = Math.max(next, act.clock + (act.part === 'learn' ? 1.3 : bulbs < 6 ? 1.4 : 1))
        tell('bulb')
        if (act.part === 'rush' && act.plates.length < plenty('rush', bulbs)) act.plates.push(calm(order[act.plates.length]))
      }
      if (act.clock >= next) call()
      for (const plate of act.plates) {
        plate.wild = Math.max(0, plate.wild - seconds)
        if (!plate.asks) continue
        plate.left -= seconds / plate.time
        if (plate.left <= 0) { act.lost = plate.slot; tell('miss'); return }
      }
    },
  }
  function call() {
    const rest = act.plates.filter(({ asks, slot }) => !asks && slot !== before)
    let plate: SpunPlate | undefined
    if (act.part === 'breath') {
      // From left to right, each of them once.
      if (before < slots - 1) plate = act.plates.find(({ slot }) => slot === before + 1)
      next = act.clock + rolling
    } else {
      if (act.plates.length - act.plates.filter(({ asks }) => !asks).length >= atOnce(act.part, bulbs)) return
      plate = rest[Math.floor(chance() * rest.length)]
      next = act.clock + 1.2
    }
    if (!plate) return
    before = plate.slot
    plate.asks = true
    plate.left = 1
    plate.time = (act.part === 'learn' ? 5 : act.part === 'breath' ? 3 : 3.4 - 0.2 * (bulbs - 3)) * ease
  }
  act.begin('learn', 1, 0)
  return act
}
