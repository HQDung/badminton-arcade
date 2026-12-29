// The flying trapeze: hold to swing, let go in the light to fly to the other bar. The last flight
// is let go in the same light; the somersault and the partner's hands follow by themselves.
// Level 2: the other bar swings as well, and is only sometimes there to be caught.
// Level 3: a hand has to take hold again on arrival: let go, and press once more.
import type { Act, Level, Part } from './show'

export type Trapeze = Act & {
  clock: number
  part: Part
  way: Level
  /** Seconds a flight takes. */ flies: number
  /** Which of one's own swings the other bar comes to meet, from 1 to 3, and then every third. */ meets: number
  /** Level 3: the hands have taken hold in this flight. */ took: boolean
  phase: 'swing' | 'flight' | 'somersault'
  /** Seconds since the phase began. */ at: number
  /** The bar in hand: -1 left, 1 right. */ side: -1 | 1
  held: boolean
  /** How high the swing goes, 0 to 1. */ swing: number
  /** Seconds to each side of the best moment in which they fly. */ wide: number
  period: number
  /** The bar they fell from. */ lost: number | null
}

export const flightTime = 0.7, somersaultTime = 1.3
/** The widest swing in radians: the bars come near each other and never cross. */
export const widest = 0.72
const enough = 0.8, caught = 0.35
/** Longer in the air where one has to take hold, and how late that may be. */
const longFlight = 1.05, grace = 0.12

/** The angle of the ropes in radians; more than 0 leans towards the other bar. */
export const angleOf = (act: Trapeze): number => (0.25 + 0.75 * act.swing) * widest * Math.cos(2 * Math.PI * act.at / act.period)
/** Seconds away from the nearest best moment to let go; less than 0 is early. */
export const offBeat = (act: Trapeze): number => act.at - Math.max(1, Math.round(act.at / act.period)) * act.period
/** How near the other bar is on level 2: 1 when it leans over to meet the flyer, less than 0 when it is away. */
export const otherSwing = (act: Trapeze): number => Math.cos(2 * Math.PI * (act.at / act.period - act.meets) / 1.5)
/** Level 3: a press now takes hold of the bar, or of the partner's hands. */
export const grabNow = (act: Trapeze): boolean => {
  if (act.way !== 3 || act.phase === 'swing' || act.took) return false
  const left = (act.phase === 'somersault' ? somersaultTime : act.flies) - act.at
  return left <= (act.part === 'learn' ? 0.62 : 0.5) && left >= -grace
}
/** Letting go now is a flight. */
export const ready = (act: Trapeze): boolean => act.phase === 'swing' && act.swing >= enough && Math.abs(offBeat(act)) <= act.wide && (act.way !== 2 || otherSwing(act) > 0.4)

export function createTrapeze(): Trapeze {
  let ease = 1, bulbs = 0, scared = false, flew = false, slipped = false, grabbed = false
  const enter = (phase: Trapeze['phase']) => { act.phase = phase; act.at = 0 }
  const tune = () => {
    act.wide = (act.part === 'learn' ? 0.42 : 0.32) * ease
    act.period = act.part === 'rush' ? 2.4 - 0.1 * (bulbs - 3) : 2.6
  }
  const act: Trapeze = {
    clock: 0, part: 'learn', way: 1, flies: flightTime, meets: 1, took: false, phase: 'swing', at: 0, side: -1, held: false, swing: 0, wide: 0, period: 1, lost: null,
    begin(part, easier, lit, level = 1) {
      // A new part begins in full swing; after a fall one climbs back to the first bar.
      if (act.lost !== null) Object.assign(act, { side: -1, swing: 0, held: false, lost: null, phase: 'swing', at: 0 })
      Object.assign(act, { clock: 0, part, way: level, flies: level === 3 ? longFlight : flightTime, took: false })
      ease = easier
      bulbs = lit
      scared = flew = slipped = grabbed = false
      tune()
    },
    input({ kind }) {
      if (kind === 'down') { act.held = true; if (grabNow(act)) act.took = grabbed = true }
      if (kind === 'cancel') act.held = false
      if (kind !== 'up' || !act.held) return
      act.held = false
      if (act.phase !== 'swing' || act.swing < enough) return
      if (ready(act)) { flew = true; act.took = false; enter(act.part === 'breath' ? 'somersault' : 'flight') }
      // While it is learnt a wrong moment only costs some of the swing.
      else if (act.part === 'learn') { scared = true; act.swing = 0.5 }
      else slipped = true
    },
    step(seconds, tell) {
      act.clock += seconds
      if (scared) { scared = false; tell('near') }
      if (slipped) { slipped = false; act.lost = act.side; tell('miss'); return }
      if (flew) { flew = false; tell('good') }
      if (grabbed) { grabbed = false; tell('good') }
      act.at += seconds
      // Nobody took hold: past the bar, and down into the net.
      if (act.way === 3 && act.phase !== 'swing' && !act.took && act.at > (act.phase === 'somersault' ? somersaultTime : act.flies) + grace) { act.lost = act.side; tell('miss'); return }
      if (act.phase === 'swing') act.swing = Math.max(0, Math.min(1, act.swing + (act.held ? seconds / 1.5 : -seconds)))
      else if (act.phase === 'somersault') { if (act.at >= somersaultTime && (act.way === 3 ? act.took : act.at - seconds < somersaultTime)) tell('won') }
      else if (act.at >= act.flies && (act.way !== 3 || act.took)) {
        act.meets = act.meets % 3 + 1
        act.side = act.side === 1 ? -1 : 1
        act.swing = caught
        enter('swing')
        bulbs++
        tune()
        tell('bulb')
      }
    },
  }
  tune()
  return act
}
