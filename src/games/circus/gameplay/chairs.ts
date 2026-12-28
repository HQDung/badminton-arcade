// Chairs swing on a rope above the tower; a tap lets one drop straight down. A chair
// that lands off the middle makes the tower lean. The tenth is dropped like all the others;
// once it stands, the handstand is done without another tap.
// Level 2: the chair hangs still over the ring and the tower rolls to and fro beneath it.
// Level 3: the chair flies past from one side to the other, over a tower that rolls as well.
import type { Act, Input, Level, Part } from './show'

export type Chairs = Act & {
  clock: number
  part: Part
  way: Level
  /** How far the tower has rolled from the middle; it stands still while a chair comes down. */
  shift: number
  /** Each chair's middle on the tower, the lowest first. The first one stands there from the start. */
  chairs: number[]
  /** The middle of the top chair, with all the tower has rolled. */ topX: number
  /** How far the tower leans, more than 0 to the right; it goes at `tooFar`. */
  lean: number
  /** The chair in the air has swung in and can be dropped. */
  ready: boolean
  /** Seconds for one swing there and back. */
  period: number
  /** The chair on its way down, and since when. */
  dropping: { x: number; at: number } | null
  /** When the chair above came in, and how long it takes to be there. It is held at the far end until then. */
  since: number
  comesIn: number
  lost: number | null
}

export const steadyWidth = 0.2, nearWidth = 0.42, tooFar = 0.7
export const fallsIn = 0.35
/** How far a chair swings. The first three and the last one swing gently. */
const reach = (act: Chairs) => act.period * (act.part === 'rush' ? 0.3 : 0.2)

/** How far the tower rolls, and for how long there and back. */
const rolls = (act: Chairs) => act.way === 1 ? 0 : act.way === 2 ? (act.part === 'rush' ? 1.45 : 1) : 0.7
const rollTime = 5, passes = 3.3, passTime = (act: Chairs) => act.part === 'rush' ? 3.4 : 4.4

export function createChairs(): Chairs {
  let ease = 1, taps = 0, rolled = 0
  const act: Chairs = {
    clock: 0, part: 'learn', way: 1, shift: 0, chairs: [0], topX: 0, lean: 0, ready: false, period: 3, dropping: null, since: 0, comesIn: 1.6, lost: null,
    begin(part: Part, easier, bulbs, level = 1) {
      rolled = 0
      Object.assign(act, { clock: 0, part, way: level, shift: 0, lean: 0, ready: false, dropping: null, since: 0, lost: null })
      ease = easier
      taps = 0
      act.chairs = Array.from({ length: bulbs + 1 }, (_, i) => Math.sin(i * 2.1) * 0.05)
      act.topX = act.chairs[bulbs]
      hang(bulbs)
    },
    input(i: Input) {
      if (i.kind === 'down') taps++
    },
    step(seconds, tell) {
      act.clock += seconds
      const tapped = taps > 0
      taps = 0
      if (act.dropping) {
        if (act.clock - act.dropping.at < fallsIn) return
        const { x } = act.dropping, off = x - act.topX, wide = Math.abs(off)
        act.dropping = null
        act.since = act.clock
        act.ready = false
        const lean = wide <= steadyWidth * ease ? act.lean * 0.6 + off * 0.3 : act.lean + off
        if (wide > nearWidth * ease || Math.abs(lean) > tooFar * ease) {
          act.lost = x
          tell('miss')
          return
        }
        act.lean = lean
        act.chairs.push(act.topX - act.shift + off * 0.5)
        act.topX = act.shift + act.chairs[act.chairs.length - 1]
        hang(act.chairs.length - 1)
        tell(wide <= steadyWidth * ease ? 'good' : 'near')
        tell(act.part === 'breath' ? 'won' : 'bulb')
        return
      }
      rolled += seconds
      act.shift = rolls(act) * Math.sin(rolled / rollTime * 2 * Math.PI)
      act.topX = act.shift + act.chairs[act.chairs.length - 1]
      act.ready = act.clock - act.since >= act.comesIn
      if (tapped && act.ready) act.dropping = { x: hangingX(act), at: act.clock }
    },
  }
  /** Later chairs come sooner and swing faster. The last one keeps the hall waiting. */
  function hang(bulbs: number) {
    const calm = act.part !== 'rush'
    act.period = calm ? 3 : 2.9 - 0.1 * (bulbs - 3)
    act.comesIn = act.part === 'breath' ? 2.4 : calm ? 1.6 : 1.4 - 0.08 * (bulbs - 3)
  }
  return act
}

/** Where the chair above the tower hangs. It starts at the far end of its swing. */
export function hangingX(act: Chairs): number {
  if (act.dropping) return act.dropping.x
  if (act.way === 2) return 0
  if (act.way === 3) {
    // From one side to the other and back again, always at the same pace.
    const gone = Math.max(0, act.clock - act.since - act.comesIn) / passTime(act), leg = gone % 2, from = act.chairs.length % 2 ? 1 : -1
    return from * passes * (leg < 1 ? 1 - 2 * leg : 2 * leg - 3)
  }
  const side = act.chairs.length % 2 ? 1 : -1
  return act.topX + side * reach(act) * Math.cos(2 * Math.PI * Math.max(0, act.clock - act.since - act.comesIn) / act.period)
}

/** The chair hangs right over the tower: a tap now sets it down straight. */
export const overTower = (act: Chairs): boolean => act.ready && !act.dropping && Math.abs(hangingX(act) - act.topX) <= steadyWidth
