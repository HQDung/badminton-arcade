// The ostriches: three of them run side by side, and a tap leaps to another. Where the light is red a pie comes down.
// Level 2: some pies fly in low from the side, over all three backs, and one hops up over them.
// Level 3: the birds change places on the run, and the red light goes with its bird.
import type { Act, Level, Part } from './show'

export type Ostrich = Act & {
  clock: number
  part: Part
  way: Level
  /** The one ridden, or leapt to, 0 to 2 from the left. */ lane: number
  from: number
  /** Where the rider is now, and when the leap began. */ x: number
  leaptAt: number
  /** How often the rider hopped on the spot, and when last. */ hops: number
  hoppedAt: number
  /** Level 2: the next pie comes flat, from this side; 0 for one from above. */ flat: -1 | 0 | 1
  /** Where each bird runs now, -1 to 1. */ at: number[]
  /** Where pies come down next, when, and how long before it was shown. */ red: number[]
  lands: number
  warned: number
  /** Where the last pies came down, and when. */ fell: number[]
  fellAt: number
  /** Who got one while it was learnt, and when. */ hitAt: number
  lost: number | null
}
export const laneAt = (i: number) => (i - 1) * 0.76
const near = (x: number) => x < -0.38 ? 0 : x > 0.38 ? 2 : 1
export const leapTime = 0.3, hopTime = 0.6
/** Level 3: how long two birds take to change places. */
export const swapTime = 0.75
/** Off the back: in a hop or in a leap. */
export const inAir = (act: Ostrich): boolean => (act.clock - act.hoppedAt > 0.05 && act.clock - act.hoppedAt < hopTime - 0.06) || (act.clock - act.leaptAt > 0.04 && act.clock - act.leaptAt < leapTime)
const wavesInBreath = 7, late = 0.2

export function createOstrich(seed = 1): Ostrich {
  let ease = 1, bulbs = 0, n = 0, dodged = 0, next = 0, queued = -1, swapped = -9, flats = 0, slots = [0, 1, 2], before = [0, 1, 2]
  const chance = () => { const v = Math.sin((seed * 4.37 + ++n) * 127.1) * 43758.5453; return v - Math.floor(v) }
  const shown = () => (act.part === 'learn' ? 2 - 0.2 * bulbs : act.part === 'breath' ? 0.84 : 1.3 - 0.06 * (bulbs - 3)) * ease
  const leap = (to: number) => { act.from = act.lane; act.lane = to; act.leaptAt = act.clock }
  function warn() {
    act.flat = 0
    if (act.way === 2 && (act.part === 'learn' || flats > 0 || (flats > -2 && chance() < 0.6))) {
      flats = act.part === 'learn' ? 0 : flats > 0 ? 0 : flats - 1
      act.flat = chance() < 0.5 ? -1 : 1
      act.red = [0, 1, 2]
      act.warned = shown() + 0.15
      act.lands = act.clock + act.warned
      return
    }
    flats = 1
    if (act.way === 3) {
      const a = Math.floor(chance() * 3), b = (a + 1 + Math.floor(chance() * 2)) % 3
      before = [...slots]
      ;[slots[a], slots[b]] = [slots[b], slots[a]]
      swapped = act.clock
    }
    // Always where the rider is; with two red lights there is one way out.
    const other = [0, 1, 2].filter((i) => i !== act.lane)
    act.red = act.part === 'learn' ? [act.lane] : [act.lane, other[Math.floor(chance() * 2)]]
    // On level 3 the eye has to follow the birds first.
    act.warned = shown() + (act.way === 3 ? 0.35 : 0)
    act.lands = act.clock + act.warned
  }
  const act: Ostrich = {
    clock: 0, part: 'learn', way: 1, lane: 1, from: 1, x: laneAt(1), leaptAt: -9, hops: 0, flat: 0, at: [laneAt(0), 0, laneAt(2)], hoppedAt: -9, red: [], lands: Infinity, warned: 1, fell: [], fellAt: -9, hitAt: -9, lost: null,
    begin(part, easier, lit, level = 1) {
      slots = [0, 1, 2]; before = [0, 1, 2]; swapped = -9; flats = 0
      Object.assign(act, { clock: 0, part, way: level, flat: 0, at: [laneAt(0), 0, laneAt(2)], lane: 1, from: 1, x: laneAt(1), leaptAt: -9, hoppedAt: -9, red: [], lands: Infinity, fell: [], fellAt: -9, hitAt: -9, lost: null })
      ease = easier
      bulbs = lit
      dodged = 0
      queued = -1
      next = 1
    },
    input({ kind, x }) {
      if (kind !== 'down' && kind !== 'key') return
      const to = act.way !== 3 ? kind === 'key' ? Math.max(0, Math.min(2, act.lane + Math.sign(x))) : near(x) : kind === 'key' ? slots.indexOf(Math.max(0, Math.min(2, slots[act.lane] + Math.sign(x)))) : [0, 1, 2].reduce((m, i) => Math.abs(act.at[i] - x) < Math.abs(act.at[m] - x) ? i : m)
      if (to === act.lane) { if (act.way !== 2 || act.clock - act.hoppedAt > hopTime) { act.hops++; act.hoppedAt = act.clock } return }
      if (act.clock - act.leaptAt < leapTime) queued = to
      else leap(to)
    },
    step(seconds, tell) {
      act.clock += seconds
      if (queued >= 0 && act.clock - act.leaptAt >= leapTime) { if (queued !== act.lane) leap(queued); queued = -1 }
      const t = Math.min(1, (act.clock - act.leaptAt) / leapTime)
      if (act.way === 3) { const k = Math.min(1, (act.clock - swapped) / swapTime), soft = k * k * (3 - 2 * k); for (let i = 0; i < 3; i++) act.at[i] = laneAt(before[i]) + (laneAt(slots[i]) - laneAt(before[i])) * soft }
      act.x = act.at[act.from] + (act.at[act.lane] - act.at[act.from]) * t
      if (!act.red.length) { if (act.clock >= next) warn(); return }
      if (act.clock < act.lands) return
      const { red } = act, there = act.clock - act.leaptAt < leapTime * 0.35 ? act.from : act.lane
      act.fell = act.flat ? [there] : red
      act.fellAt = act.clock
      act.red = []
      act.lands = Infinity
      next = act.clock + (act.part === 'learn' ? 0.8 : act.part === 'breath' ? 0.32 : 0.5)
      if (act.flat ? !inAir(act) : red.includes(there)) {
        if (act.part !== 'learn') { act.lost = there; tell('miss'); return }
        act.hitAt = act.clock
        next += 0.9
        tell('near')
        return
      }
      dodged++
      tell(act.clock - act.leaptAt < late + leapTime * 0.35 ? 'near' : 'good')
      if (act.part === 'breath') { if (dodged === wavesInBreath) tell('won'); return }
      if (act.part === 'rush' && dodged < 2) return
      dodged = 0
      bulbs++
      tell('bulb')
    },
  }
  return act
}
