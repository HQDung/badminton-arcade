// The chest: a padlock on a ring of light. The finger brings the key round the ring into the
// keyhole and keeps it there until the lock springs open; later the keyhole slides about.
// Level 2: the lock is wound up: the key goes round and round after the padlock, one way and
// then the other. Level 3: a bolt of light runs round the ring, and the key must not be there.
import type { Act, Level, Part, Told } from './show'

export type Chest = Act & {
  clock: number
  part: Part
  way: Level
  /** Level 3: where the bolt is, clockwise from the top, and until when the key is shaken by it. */ bolt: number
  shaken: number
  /** Which way the padlock runs, 1 for clockwise. */ dir: number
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

/** Level 2: radians to wind for one ring, and how far the padlock keeps ahead. Level 3: how long the key stays, how fast the bolt runs and how wide it is. */
const winds = 7.2, leads = 0.95, longStay = 1.15, boltSpeed = 1.55, boltWide = 0.3
const window = 0.25, stay = 0.6, far = 1.7, lid = 0.75, keySpeed = 1.5
/** How fast the keyhole slides, in radians a second, and how often it turns back in the finale. */
const slide = 0.45, hurry = 0.7, swing = 1.4
/** The way round to the right place, the short way: more than 0 is clockwise. */
export const gapTo = (act: Chest): number => Math.atan2(Math.sin(act.target - act.angle), Math.cos(act.target - act.angle))

export function createChest(seed = 1): Chest {
  let ease = 1, bulbs = 0, n = 0, touched = false, turning = 0, time = 0, scared = false, way = 1, wound = 0
  const chance = () => { const v = Math.sin((seed * 3.77 + ++n) * 127.1) * 43758.5453; return v - Math.floor(v) }
  const next = () => {
    // Never where the finger is already.
    act.target = act.angle + (chance() < 0.5 ? -1 : 1) * (1.2 + chance() * 1.7)
    act.held = 0
    way = act.way === 2 ? -way : chance() < 0.5 ? -1 : 1
    act.dir = way
    wound = act.angle
    if (act.way === 2) act.target = act.angle + way * leads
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
    clock: 0, part: 'learn', way: 1, bolt: 0, shaken: -9, dir: 1, rings: 1, ring: 0, angle: 0, target: 1.8, close: 0, held: 0, left: 1, opened: -1, feeling: false, lost: null,
    begin(part, easier, lit, level = 1) {
      Object.assign(act, { clock: 0, part, way: level, bolt: act.angle + Math.PI, shaken: -9, lost: null, close: 0 })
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
      if (act.way === 2) { wind(seconds, tell); return }
      if (act.way === 3) {
        act.bolt += boltSpeed * (act.part === 'learn' ? 0.8 : act.part === 'rush' ? 1 + 0.04 * (bulbs - 3) : 1.25) * seconds
        // It knocks the key out of the keyhole, and what was turned is lost.
        if (touched && act.clock > act.shaken + 0.9 && Math.abs(Math.atan2(Math.sin(act.bolt - act.angle), Math.cos(act.bolt - act.angle))) < boltWide / ease) { act.shaken = act.clock; act.held = 0; if (act.part !== 'learn') act.left -= 0.1; tell('near') }
      } else if (act.part === 'rush') act.target += way * slide * seconds
      else if (act.part === 'breath') act.target += way * hurry * (Math.floor(act.clock / swing) % 2 ? -1 : 1) * seconds
      const gap = Math.abs(gapTo(act)), there = touched && act.clock > act.shaken + 0.3 && gap <= window * ease
      act.close = touched ? Math.max(0, 1 - Math.max(0, gap - 0.06) / far) ** 1.6 : 0
      act.held = there ? act.held + seconds / (act.way === 3 ? longStay : stay) : Math.max(0, act.held - seconds * 4)
      if (act.held >= 1) { spring(tell); return }
      burn(seconds, tell)
    },
  }
  function spring(tell: (told: Told) => void) {
    act.ring++
    tell('good')
    if (act.ring === act.rings) { act.opened = 0; act.held = 1; return }
    next()
  }
  /** The padlock runs ahead of the key: only what is wound its way counts, and winding back undoes it. */
  function wind(seconds: number, tell: (told: Told) => void) {
    const gone = Math.atan2(Math.sin(act.angle - wound), Math.cos(act.angle - wound))
    wound = act.angle
    if (Math.abs(gone) < 1.3) act.held = Math.max(0, act.held + gone * way / (winds * (act.part === 'learn' ? 0.8 : 1)))
    act.close = touched ? 0.7 : 0
    act.target = act.angle + way * leads
    if (act.held >= 1) { spring(tell); return }
    burn(seconds, tell)
  }
  function burn(seconds: number, tell: (told: Told) => void) {
    if (act.part === 'learn') return
    act.left -= seconds / time
    if (act.left < 0.25 && !scared) { scared = true; tell('near') }
    if (act.left <= 0) { act.left = 0; act.lost = act.ring; tell('miss') }
  }
  lock()
  return act
}
