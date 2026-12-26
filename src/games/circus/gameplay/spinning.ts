// Plates on their sticks: each one slows down, wobbles and falls. A stroke across one that
// wobbles spins it up; one that still turns well does not take it. At the end all seven
// wobble together and want one unbroken line.
import type { Act, Input, Part } from './show'

export type SpunPlate = {
  slot: number
  /** 1 at full speed, wobbling under `wobbleAt`, off the stick at 0. */ spin: number
  /** Seconds from full speed to the fall. */ life: number
  /** Seconds it still reels after a push it did not need. */ wild: number
}
export type Spinning = Act & {
  clock: number
  part: Part
  plates: SpunPlate[]
  /** The slots the finger has gone through in the one long line of the end. */ stroke: number[]
  /** The slot that was touched last, and when. */ touched: number
  touchedAt: number
  lost: number | null
}

export const slots = 7, wobbleAt = 0.4
/** Where a stick stands, from -1 to 1. */
export const slotX = (slot: number) => (slot - 3) / 3
export const reelFrom = 2.2, reelTime = 3.2
const enough = 0.6, wildTime = 1.2, least = 0.1, beside = 0.06
/** The middle ones first, so that a few of them stand apart. */
const order = [3, 1, 5, 6, 0, 4, 2]
const plenty = (part: Part, bulbs: number) => part === 'learn' ? 3 : part === 'breath' ? slots : Math.min(6, 4 + Math.floor((bulbs - 3) / 2))
const savesPerBulb = 4

export function createSpinning(seed = 1): Spinning {
  let ease = 1, bulbs = 0, saves = 0, n = 0, from = 0, last = 0, down = false, spent = false
  const struck: number[] = []
  const chance = () => { const v = Math.sin((seed * 3.77 + ++n) * 127.1) * 43758.5453; return v - Math.floor(v) }
  const lifeNow = () => (act.part === 'learn' ? 9 : Math.max(6.5, act.plates.length * 1.7)) * (0.86 + chance() * 0.3) * ease
  const act: Spinning = {
    clock: 0, part: 'learn', plates: [], stroke: [], touched: -1, touchedAt: 0, lost: null,
    begin(part: Part, easier, lit) {
      Object.assign(act, { clock: 0, part, stroke: [], touched: -1, touchedAt: 0, lost: null })
      ease = easier
      bulbs = lit
      saves = 0
      down = spent = false
      struck.length = 0
      const many = plenty(part, bulbs)
      act.plates = order.slice(0, many).map((slot, i) => ({ slot, spin: part === 'breath' ? 1 : 0.6 + 0.4 * i / (many - 1), life: 1, wild: 0 }))
      for (const plate of act.plates) plate.life = lifeNow()
    },
    input({ kind, x }: Input) {
      if (kind === 'down') { down = true; spent = false; from = last = x; act.stroke = [] }
      if (kind === 'up') { down = false; act.stroke = [] }
      if (kind !== 'move' || !down) return
      if (act.part === 'breath') {
        if (act.clock >= reelFrom) for (const { slot } of act.plates) {
          const at = slotX(slot)
          if (at >= Math.min(last, x) - 0.03 && at <= Math.max(last, x) + 0.03 && !act.stroke.includes(slot)) { act.stroke.push(slot); touch(slot) }
        }
        last = x
        return
      }
      // One stroke, one plate: the first it comes across.
      if (spent || Math.abs(x - from) < least) return
      const way = Math.sign(x - from)
      let first = -1, near = Infinity
      for (const { slot } of act.plates) {
        const ahead = (slotX(slot) - from) * way
        if (ahead >= -beside && ahead <= Math.abs(x - from) + beside && ahead < near) { near = ahead; first = slot }
      }
      if (first < 0) return
      spent = true
      struck.push(first)
    },
    step(seconds, tell) {
      act.clock += seconds
      if (act.part === 'breath') {
        const left = 1 - Math.max(0, act.clock - reelFrom) / (reelTime * ease)
        for (const plate of act.plates) plate.spin = act.clock < reelFrom ? 1 : act.stroke.includes(plate.slot) ? 0.9 : wobbleAt * Math.max(0, left)
        if (act.stroke.length === slots) { tell('won'); return }
        if (left <= 0) fall(act.plates.find(({ slot }) => !act.stroke.includes(slot))!.slot, tell)
        return
      }
      while (struck.length) {
        const plate = act.plates.find(({ slot }) => slot === struck[0])
        struck.shift()
        if (!plate) continue
        touch(plate.slot)
        if (plate.wild > 0) { fall(plate.slot, tell); return }
        if (plate.spin > enough) {
          if (act.part === 'learn') continue
          plate.wild = wildTime
          tell('near')
          continue
        }
        plate.spin = 1
        plate.life = lifeNow()
        tell('good')
        if (++saves < (act.part === 'learn' ? 1 : savesPerBulb)) continue
        saves = 0
        bulbs++
        tell('bulb')
        if (act.part === 'rush' && act.plates.length < Math.min(6, plenty('rush', bulbs))) act.plates.push({ slot: order[act.plates.length], spin: 1, life: lifeNow(), wild: 0 })
      }
      for (const plate of act.plates) {
        plate.spin -= seconds / plate.life
        plate.wild = Math.max(0, plate.wild - seconds)
        if (plate.spin <= 0) { fall(plate.slot, tell); return }
      }
    },
  }
  function touch(slot: number) { act.touched = slot; act.touchedAt = act.clock }
  function fall(slot: number, tell: (told: 'miss') => void) { act.lost = slot; tell('miss') }
  act.begin('learn', 1, 0)
  return act
}
