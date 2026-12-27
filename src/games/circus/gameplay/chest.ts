// The chest: a padlock on a ring of light. The finger brings the key round the ring into the
// keyhole and keeps it there until the lock springs open; later the keyhole slides about.
import type { Act, Part } from './show'

export type Chest = Act & {
  clock: number
  part: Part
  /** The rings of this lock, and which one is felt for now. */ rings: number
  ring: number
  /** Where the key is, clockwise from the top, and where the keyhole is. */ angle: number
  target: number
  /** 0 to 1: how near they are. */ close: number
  /** The share of the stay that is done. */ held: number
  /** The share of the light that is left. */ left: number
  /** Seconds since the last ring sprang open and the lid goes up; less than 0 while there is a lock. */ opened: number
  /** A finger lies on it. */ feeling: boolean
  lost: number | null
}

const window = 0.25, stay = 0.6, far = 1.7, lid = 0.75, keySpeed = 1.5
/** How fast the keyhole slides, in radians a second, and how often it turns back in the finale. */
const slide = 0.45, hurry = 0.7, swing = 1.4
/** The way round to the right place, the short way: more than 0 is clockwise. */
export const gapTo = (act: Chest): number => Math.atan2(Math.sin(act.target - act.angle), Math.cos(act.target - act.angle))

export function createChest(seed = 1): Chest {
  let ease = 1, bulbs = 0, n = 0, touched = false, turning = 0, time = 0, scared = false, way = 1
  const chance = () => { const v = Math.sin((seed * 3.77 + ++n) * 127.1) * 43758.5453; return v - Math.floor(v) }
  const next = () => {
    // Never where the finger is already.
    act.target = act.angle + (chance() < 0.5 ? -1 : 1) * (1.2 + chance() * 1.7)
    act.held = 0
    way = chance() < 0.5 ? -1 : 1
  }
  const lock = () => {
    act.rings = act.part === 'learn' ? 1 : act.part === 'breath' ? 3 : bulbs < 5 ? 1 : 2
    act.ring = 0
    act.opened = -1
    act.left = 1
    time = (act.part === 'breath' ? 5.4 : 7.4 - 0.25 * (bulbs - 3)) * act.rings * ease
    scared = false
    next()
  }
  const act: Chest = {
    clock: 0, part: 'learn', rings: 1, ring: 0, angle: 0, target: 1.8, close: 0, held: 0, left: 1, opened: -1, feeling: false, lost: null,
    begin(part, easier, lit) {
      Object.assign(act, { clock: 0, part, lost: null, close: 0 })
      ease = easier
      bulbs = lit
      turning = 0
      touched = false
      lock()
    },
    input({ kind, x, y = 0 }) {
      if (kind === 'key') { turning = x; act.feeling = x !== 0; touched ||= x !== 0; return }
      if (kind === 'up' || kind === 'cancel') { act.feeling = false; return }
      if (kind === 'down') act.feeling = true
      // Right in the middle a finger points nowhere.
      if (Math.hypot(x, y) < 0.12) return
      turning = 0
      touched = true
      act.angle = Math.atan2(x, y)
    },
    step(seconds, tell) {
      act.clock += seconds
      if (act.opened >= 0) {
        act.opened += seconds
        if (act.opened < lid) return
        bulbs++
        if (act.part === 'breath') { tell('won'); return }
        lock()
        tell('bulb')
        return
      }
      act.angle += turning * keySpeed * seconds
      if (act.part === 'rush') act.target += way * slide * seconds
      else if (act.part === 'breath') act.target += way * hurry * (Math.floor(act.clock / swing) % 2 ? -1 : 1) * seconds
      const gap = Math.abs(gapTo(act)), there = touched && gap <= window * ease
      act.close = touched ? Math.max(0, 1 - Math.max(0, gap - 0.06) / far) ** 1.6 : 0
      act.held = there ? act.held + seconds / stay : Math.max(0, act.held - seconds * 4)
      if (act.held >= 1) {
        act.ring++
        tell('good')
        if (act.ring === act.rings) { act.opened = 0; act.held = 1; return }
        next()
        return
      }
      if (act.part === 'learn') return
      act.left -= seconds / time
      if (act.left < 0.25 && !scared) { scared = true; tell('near') }
      if (act.left <= 0) { act.left = 0; act.lost = act.ring; tell('miss') }
    },
  }
  lock()
  return act
}
