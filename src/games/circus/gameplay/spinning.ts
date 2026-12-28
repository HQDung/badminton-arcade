// Plates on their sticks. One of them slows down and calls: a lamp falls on it and a ring closes
// round it. A tap on it spins it up again and lights a bulb. At the end all seven call, one after
// the other, and want the same tap.
// Level 2: the sticks change places all the while, the one that calls as well. Level 3: nobody
// waits to call: every plate slows down by itself, and all of them have to be kept going.
import type { Act, Input, Level, Part } from './show'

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
  way: Level
  /** Where each stick stands, in slots from the left, and the two that change places. */ at: number[]
  trade: { a: number; b: number; from: number; until: number } | null
  plates: SpunPlate[]
  /** The slot that was touched last or that the keys went to, and when it was spun. */ touched: number
  touchedAt: number
  lost: number | null
}

export const slots = 7
/** Where a stick stands, from -1 to 1. */
export const slotX = (slot: number) => (slot - 3) / 3
const soft = (v: number) => { const t = Math.min(1, Math.max(0, v)); return t * t * (3 - 2 * t) }
/** How far the two that change places have come, 0 to 1. */
export const traded = ({ trade, clock }: Spinning): number => trade ? soft((clock - trade.from) / (trade.until - trade.from)) : 0
/** Where a stick is right now, from -1 to 1. */
export function stickX(act: Spinning, slot: number): number {
  const { trade, at } = act, x = slotX(at[slot])
  return trade && (slot === trade.a || slot === trade.b) ? x + (slotX(at[slot === trade.a ? trade.b : trade.a]) - x) * traded(act) : x
}
const fingerWide = 0.3, wildTime = 0.6, hush = 1.6, rolling = 0.65
/** On level 3 the lamp falls on a plate once this much of its speed is left. */
const asksBelow = 0.55
/** The middle ones first, so that a few of them stand apart. */
const order = [3, 1, 5, 6, 0, 4, 2]
const plenty = (part: Part, bulbs: number) => part === 'learn' ? 3 : part === 'breath' ? slots : Math.min(6, 4 + Math.floor((bulbs - 3) / 2))
/** Late in the act a second plate calls before the first is helped. */
const atOnce = (part: Part, bulbs: number) => part === 'breath' ? slots : bulbs < 6 ? 1 : 2

export function createSpinning(seed = 1): Spinning {
  let ease = 1, bulbs = 0, n = 0, next = 0, before = -1, saved = 0, moveAt = 0
  const taps: number[] = []
  const chance = () => { const v = Math.sin((seed * 3.77 + ++n) * 127.1) * 43758.5453; return v - Math.floor(v) }
  const calm = (slot: number): SpunPlate => ({ slot, asks: false, left: 1, time: 1, wild: 0 })
  const act: Spinning = {
    clock: 0, part: 'learn', way: 1, at: [0, 1, 2, 3, 4, 5, 6], trade: null, plates: [], touched: -1, touchedAt: -9, lost: null,
    begin(part: Part, easier, lit, level = 1) {
      if (act.lost !== null || act.way !== level) act.at = [0, 1, 2, 3, 4, 5, 6]
      Object.assign(act, { clock: 0, part, way: level, trade: null, touched: -1, touchedAt: -9, lost: null })
      ease = easier
      bulbs = lit
      saved = 0
      before = -1
      next = part === 'breath' ? hush : 1
      taps.length = 0
      moveAt = 0.8
      act.plates = order.slice(0, plenty(part, bulbs)).map(calm)
      // Level 3: all of them are slowing down already, one a little sooner than the other.
      if (level === 3) act.plates.forEach((plate, i) => tire(plate, 0.62 + 0.38 * (i + 1) / act.plates.length))
    },
    input({ kind, x }: Input) {
      if (kind === 'key' && x) {
        // From plate to plate; the first press starts from the middle.
        const from = act.touched < 0 ? 3 : act.at[act.touched]
        let to = -1
        for (const { slot } of act.plates) if ((act.at[slot] - from) * x > 0 && (to < 0 || Math.abs(act.at[slot] - from) < Math.abs(act.at[to] - from))) to = slot
        if (to >= 0) { act.touched = to; act.touchedAt = -9 }
        return
      }
      if (kind === 'key') { taps.push(act.touched < 0 ? 3 : act.touched); return }
      if (kind !== 'down') return
      let near = fingerWide, at = -1
      for (const { slot } of act.plates) { const far = Math.abs(stickX(act, slot) - x); if (far < near) { near = far; at = slot } }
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
          for (const one of act.plates) if (one.asks) one.left -= act.way === 3 ? 0.08 : 0.28
          tell('near')
          continue
        }
        plate.asks = false
        plate.left = 1
        if (act.way === 3) { if (act.part === 'breath') plate.time = 1; else tire(plate, 1) }
        saved++
        tell('good')
        if (act.part === 'breath') { if (saved === slots) { tell('won'); return } continue }
        // Where all of them slow down a bulb takes two in the rush.
        if (act.way === 3 && act.part === 'rush' && saved % 2) continue
        bulbs++
        next = Math.max(next, act.clock + (act.part === 'learn' ? 1.3 : bulbs < 6 ? 1.4 : 1))
        tell('bulb')
        if (act.part === 'rush' && act.plates.length < plenty('rush', bulbs)) {
          const plate = calm(order[act.plates.length])
          if (act.way === 3) tire(plate, 1)
          act.plates.push(plate)
        }
      }
      if (act.way === 2) trade()
      if (act.way !== 3 && act.clock >= next) call()
      for (const plate of act.plates) {
        plate.wild = Math.max(0, plate.wild - seconds)
        if (act.way === 3 && plate.time > 1 && !plate.asks) { plate.left -= seconds / plate.time; plate.asks = plate.left < asksBelow; continue }
        if (!plate.asks) continue
        plate.left -= seconds / plate.time
        if (plate.left <= 0) { act.lost = plate.slot; tell('miss'); return }
      }
    },
  }
  /** From now on it loses its speed by itself, and falls when none is left. */
  function tire(plate: SpunPlate, left: number) {
    plate.left = left
    plate.time = (act.part === 'learn' ? 9 : act.part === 'breath' ? 9.5 : 8.2 - 0.12 * (bulbs - 3)) * (0.85 + chance() * 0.3) * ease
  }
  /** Two sticks change places, one round in front and one behind. */
  function trade() {
    if (act.trade && act.clock >= act.trade.until) {
      const { a, b } = act.trade, there = act.at[a]
      act.at[a] = act.at[b]; act.at[b] = there
      act.trade = null
      moveAt = act.clock + (act.part === 'learn' ? 0.9 : 0.35)
    }
    if (act.trade || act.clock < moveAt) return
    const many = act.plates.length, i = Math.floor(chance() * many), k = (i + 1 + Math.floor(chance() * (many - 1))) % many, a = act.plates[i].slot, b = act.plates[k].slot
    act.trade = { a, b, from: act.clock, until: act.clock + (act.part === 'learn' ? 1.3 : 1) }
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
