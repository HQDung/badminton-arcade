// The juggling clown: things come down on the beat, left and right by turns, and the
// hand on that side must be touched as they reach it. Each one caught goes up again
// behind the last, so any number of them keeps the same steady beat.
// Level 2: they shoot in flat from the wings, on either side. Level 3: they are thrown at
// the floor, and only the bounce shows which hand they go to.
import type { Act, Input, Level, Part, Told } from './show'

export type Hand = -1 | 1
export type Thing = {
  /** 0 to 2 are balls, 3 is the shoe, 4 the rubber chicken. */
  look: number
  /** Which hand it left; 0 when it is thrown in from the wings. */
  from: Hand | 0
  hand: Hand
  up: number
  down: number
  state: 'air' | 'held' | 'lost'
}
export type Juggling = Act & {
  clock: number
  part: Part
  way: Level
  balls: Thing[]
  /** When each hand last reached out, and whether it caught something. */
  hands: Record<Hand, { at: number; caught: boolean }>
}

export const early = 0.27, late = 0.18
/** A hand that reached for nothing is empty for this long, and longer while it keeps reaching. */
const emptyFor = 0.35
const nearEdge = 0.07
/** On levels 2 and 3 no hand can count on being next. */
const anyHand: readonly Hand[] = [1, -1, -1, 1, 1, 1, -1, 1, -1, -1, 1, -1, 1, 1, -1, -1, -1, 1]
const roundsForBulb = 2
const breathHands: readonly (readonly Hand[])[] = [[-1, 1, 1, -1, 1], [1, 1, -1, 1, -1], [1, -1, -1, 1, 1]]
const breathGaps = [1.1, 0.9, 0.75, 0.62]

const countFor = (part: Part, bulbs: number) => part === 'learn' ? 2 : part === 'breath' ? 5 : Math.min(5, 3 + Math.floor((bulbs - 3) / 2))
const beatFor = (part: Part, bulbs: number) => part === 'learn' ? 0.9 : 0.62 - 0.024 * (bulbs - 3)

export function createJuggling(): Juggling {
  let ease = 1, bulbs = 0, caught = 0, last = 0, lastHand: Hand = 1, tries = 0, sent = 0
  const taps: Hand[] = []
  const act: Juggling = {
    clock: 0, part: 'learn', way: 1, balls: [], hands: { [-1]: { at: -9, caught: false }, 1: { at: -9, caught: false } },
    begin(part, easier, lit, level = 1) {
      act.clock = 0
      act.way = level
      sent = tries * 5 + lit * 2
      act.part = part
      ease = easier
      bulbs = lit
      caught = 0
      taps.length = 0
      act.hands[-1].at = act.hands[1].at = -9
      act.balls = []
      if (part === 'breath') {
        const hands = breathHands[tries++ % breathHands.length]
        let down = 1.9
        hands.forEach((hand, i) => {
          act.balls.push({ look: i, from: i % 2 ? 1 : -1, hand, up: 0.1 + i * 0.05, down, state: 'air' })
          down += breathGaps[i] ?? 0
        })
        return
      }
      last = 1.1
      lastHand = 1
      for (let i = 0; i < countFor(part, bulbs); i++) send({ look: i, from: 0, hand: 1, up: 0, down: 0, state: 'air' })
    },
    input(i: Input) {
      if (i.kind === 'down') taps.push(i.x < 0 ? -1 : 1)
    },
    step(seconds, tell) {
      act.clock += seconds
      for (const hand of taps) reach(hand, tell)
      taps.length = 0
      const gone = act.balls.find((b) => b.state === 'air' && act.clock > b.down + late * ease)
      if (!gone) return
      gone.state = 'lost'
      tell('miss')
    },
  }

  /** Up it goes, to come down a beat after the one before it, in the other hand. */
  function send(thing: Thing) {
    last += beatFor(act.part, bulbs)
    thing.from = thing.down ? thing.hand : 0
    thing.up = thing.down ? act.clock : Math.max(act.clock, last - 1.2)
    lastHand = act.way === 1 ? -lastHand as Hand : anyHand[sent++ % anyHand.length]
    thing.down = last
    thing.hand = lastHand
    act.balls.push(thing)
  }

  function reach(hand: Hand, tell: (told: Told) => void) {
    const own = act.hands[hand], empty = !own.caught && act.clock - own.at < emptyFor
    const thing = empty ? undefined : act.balls.find((b) => b.state === 'air' && b.hand === hand && act.clock >= b.down - early * ease && act.clock <= b.down + late * ease)
    own.at = act.clock
    own.caught = !!thing
    if (!thing) return
    const off = act.clock - thing.down
    tell(off > (late - nearEdge) * ease || off < (nearEdge - early) * ease ? 'near' : 'good')
    caught++
    if (act.part === 'breath') {
      thing.state = 'held'
      if (act.balls.every((b) => b.state === 'held')) tell('won')
      return
    }
    act.balls.splice(act.balls.indexOf(thing), 1)
    send(thing)
    if (caught < act.balls.length * roundsForBulb) return
    caught = 0
    bulbs++
    tell('bulb')
    // One more is thrown in from the side, behind all the others.
    if (act.part === 'rush' && countFor('rush', bulbs) > act.balls.length) send({ look: act.balls.length, from: 0, hand: 1, up: 0, down: 0, state: 'air' })
  }
  return act
}

/** The one to catch next. */
export const nextBall = (act: Juggling): Thing | undefined => {
  let next: Thing | undefined
  for (const thing of act.balls) if (thing.state === 'air' && (!next || thing.down < next.down)) next = thing
  return next
}
