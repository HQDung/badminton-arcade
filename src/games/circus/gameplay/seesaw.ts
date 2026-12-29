// The seesaw: the partner jumps on the other end and up one goes. In the air a way is shown; a
// swipe that way does the trick. All tricks done, one lands on one's feet and a bulb is lit.
// Level 2: the ways are shown one after the other while the partner jumps, and in the air one
// does them by heart. Level 3: a blue arrow means the way it does not point.
import type { Act, Input, Level, Part } from './show'

export type Seesaw = Act & {
  clock: number
  part: Part
  way: Level
  /** Which of the ways are shown the wrong way round. */ blue: boolean[]
  /** The partner is in the air, or the player is. */ phase: 'partner' | 'flight'
  /** Seconds since the phase began, and how long it takes. */ at: number
  time: number
  /** The ways of this flight, as places in `ways`, and how many are done. */ calls: number[]
  done: number
  doneAt: number
  /** Until when a wrong swipe keeps the next one waiting. */ stuck: number
  lost: number | null
}

/** Right, up, left and down. */
export const ways: readonly (readonly [number, number])[] = [[1, 0], [0, 1], [-1, 0], [0, -1]]
const enough = 0.13, clear = 1.3, seenAfter = 0.3, locked = 0.45
/** So long before the landing it is too late: they come down sitting. */
export const tooLate = 0.42

/** The way that is asked for right now, or -1. */
export const calling = (act: Seesaw): number => act.phase === 'flight' && act.at >= seenAfter && act.at < act.time - tooLate && act.done < act.calls.length ? act.calls[act.done] : -1

/** Seconds each way is shown for on level 2, and the first of them. */
const showsFor = 0.8, showsFrom = 0.35
/** The arrow to be seen right now, as a place in `ways`, or -1: on level 2 it is what is to come, on level 3 it may be turned round. */
export function pointing(act: Seesaw): number {
  if (act.way === 2 && act.phase === 'partner') { const t = act.at - showsFrom, i = Math.floor(t / showsFor); return t >= 0 && i < act.calls.length && t % showsFor < showsFor - 0.16 ? act.calls[i] : -1 }
  const way = calling(act)
  // Whoever has forgotten it is told while they learn.
  if (act.way === 2) return act.part === 'learn' && act.at > seenAfter + 1.3 && act.clock - act.doneAt > 1.3 ? way : -1
  return way >= 0 && act.blue[act.done] ? (way + 2) % 4 : way
}

export function createSeesaw(seed = 1): Seesaw {
  let ease = 1, bulbs = 0, n = 0, down = false, spent = false, chained = false, x0 = 0, y0 = 0, before = -1, last = -1
  const swiped: number[] = []
  const chance = () => { const v = Math.sin((seed * 5.13 + ++n) * 127.1) * 43758.5453; return v - Math.floor(v) }
  const partnerTime = () => act.way === 2 ? showsFrom + showsFor * act.calls.length + 0.35 : act.part === 'learn' ? 1.3 : act.part === 'rush' ? 1.05 : 1.9
  const act: Seesaw = {
    clock: 0, part: 'learn', way: 1, blue: [], phase: 'partner', at: 0, time: 1.3, calls: [], done: 0, doneAt: -9, stuck: 0, lost: null,
    begin(part: Part, easier, lit, level = 1) {
      Object.assign(act, { clock: 0, part, way: level, blue: [], phase: 'partner', at: 0, calls: [], done: 0, doneAt: -9, stuck: 0, lost: null })
      ease = easier
      bulbs = lit
      swiped.length = 0
      if (level === 2) plan()
      act.time = partnerTime()
    },
    input({ kind, x, y = 0 }: Input) {
      if (kind === 'key') { const way = ways.findIndex(([a, b]) => a === x && b === y); if (way >= 0) swiped.push(way); return }
      if (kind === 'down') { down = true; spent = chained = false; x0 = x; y0 = y }
      if (kind === 'up' || kind === 'cancel') down = false
      if (kind !== 'move' || !down || spent) return
      const dx = x - x0, dy = y - y0, wide = Math.abs(dx), high = Math.abs(dy)
      if (Math.max(wide, high) < enough) return
      // Halfway between two ways: wait until it is clear.
      if (Math.max(wide, high) < Math.min(wide, high) * clear) { if (Math.hypot(dx, dy) > enough * 3) { x0 = x; y0 = y } return }
      const way = wide > high ? dx > 0 ? 0 : 2 : dy > 0 ? 1 : 3
      x0 = x; y0 = y
      // Further along in one stroke only what is asked for counts, so that a long swipe does no harm.
      if (chained) { if (way === calling(act)) swiped.push(way); return }
      if (calling(act) < 0) return
      if (way === calling(act)) chained = true
      else spent = true
      swiped.push(way)
    },
    step(seconds, tell) {
      act.clock += seconds
      act.at += seconds
      const way = calling(act)
      // A stroke that was under way before the sign was seen begins anew.
      if (way !== before && way >= 0 && before < 0 && !chained) spent = down
      before = way
      while (swiped.length) {
        const got = swiped.shift(), want = calling(act)
        if (want < 0 || act.clock < act.stuck) continue
        if (got === want) { act.done++; act.doneAt = act.clock; tell('good'); continue }
        if (act.part !== 'learn') act.stuck = act.clock + locked
        tell('near')
      }
      if (act.phase === 'flight' && act.done < act.calls.length && act.part !== 'learn' && act.at >= act.time - tooLate) { act.lost = act.done; tell('miss'); return }
      if (act.at < act.time) return
      if (act.phase === 'partner') { launch(); return }
      const all = act.done === act.calls.length
      act.phase = 'partner'
      act.at = 0
      act.calls = []
      act.done = 0
      if (all && act.part === 'breath') { tell('won'); return }
      if (all) { bulbs++; tell('bulb') }
      if (act.way === 2) plan()
      act.time = partnerTime()
    },
  }
  /** What is to be done in the next flight. */
  function plan() {
    const more = act.way === 2 ? 1 : 0, many = act.part === 'breath' ? 3 + more : act.part === 'rush' ? bulbs > 4 ? 2 + more : 1 + more : 1 + Math.min(more, bulbs)
    act.calls = []
    act.blue = []
    for (let i = 0; i < many; i++) {
      let way = Math.floor(chance() * 3)
      // Never the same twice running, not even from one flight to the next.
      if (last >= 0 && way >= last) way++
      act.calls.push(last = way % 4)
      act.blue.push(act.way === 3 && (act.part === 'learn' ? bulbs !== 1 : chance() < 0.55))
    }
  }
  function launch() {
    if (act.way !== 2) plan()
    const many = act.calls.length
    act.phase = 'flight'
    act.at = 0
    act.done = 0
    act.time = (act.part === 'learn' ? 2.7 : act.part === 'breath' ? 3.7 : 2.3 + 0.55 * (many - 1) - 0.07 * (bulbs - 3)) * ease
  }
  act.time = partnerTime()
  return act
}
