// Chairs swing on a rope above the tower; a tap lets one drop straight down. A chair
// that lands off the middle makes the tower lean. For the last one the tower sways, and
// the handstand is done in the short while it holds still.
import type { Act, Input, Part } from './show'

export type Chairs = Act & {
  clock: number
  part: Part
  /** Each chair's middle, the lowest first. The first one stands there from the start. */
  chairs: number[]
  topX: number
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
export const swayCycle = 2.6, stillFrom = 1.9, stillTime = 0.45
const reach = (period: number) => period * 0.3
/** The sum of small steps never lands exactly on an edge. */
const hair = 1e-6

export function createChairs(): Chairs {
  let ease = 1, taps = 0
  const act: Chairs = {
    clock: 0, part: 'learn', chairs: [0], topX: 0, lean: 0, ready: false, period: 3, dropping: null, since: 0, comesIn: 1.6, lost: null,
    begin(part: Part, easier, bulbs) {
      Object.assign(act, { clock: 0, part, lean: 0, ready: false, dropping: null, since: 0, lost: null })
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
      if (act.part === 'breath') {
        if (tapped) tell(still(act, ease) ? 'won' : 'miss')
        return
      }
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
        act.chairs.push(act.topX + off * 0.5)
        act.topX = act.chairs[act.chairs.length - 1]
        hang(act.chairs.length - 1)
        tell(wide <= steadyWidth * ease ? 'good' : 'near')
        tell('bulb')
        return
      }
      act.ready = act.clock - act.since >= act.comesIn
      if (tapped && act.ready) act.dropping = { x: hangingX(act), at: act.clock }
    },
  }
  /** Later chairs come sooner and swing faster. */
  function hang(bulbs: number) {
    act.period = bulbs < 3 ? 3 : 2.9 - 0.1 * (bulbs - 3)
    act.comesIn = bulbs < 3 ? 1.6 : 1.4 - 0.08 * (bulbs - 3)
  }
  return act
}

/** Where the chair above the tower hangs. It starts at the far end of its swing. */
export function hangingX(act: Chairs): number {
  if (act.dropping) return act.dropping.x
  const side = act.chairs.length % 2 ? 1 : -1
  return act.topX + side * reach(act.period) * Math.cos(2 * Math.PI * Math.max(0, act.clock - act.since - act.comesIn) / act.period)
}

function still(act: Chairs, ease: number): boolean {
  const at = act.clock % swayCycle
  return act.clock >= swayCycle && at >= stillFrom - hair && at <= stillFrom + stillTime * ease + hair
}

/** How the tower sways before the handstand, -1 to 1: it dies down, holds still, and starts again. */
export function swayOf(act: Chairs): number {
  if (act.part !== 'breath') return 0
  const at = act.clock % swayCycle, from = stillFrom + stillTime, first = swayCycle + stillFrom
  // The first time it sways twice as long, so that the hall can fall silent.
  if (act.clock < first) return sway(act.clock / first, 8)
  if (at >= stillFrom && at <= from) return 0
  return sway((at > from ? at - from : at + swayCycle - from) / (swayCycle - stillTime), 4)
}
const sway = (part: number, halves: number) => Math.sin(part * Math.PI * halves) * Math.sin(part * Math.PI) ** 0.7
