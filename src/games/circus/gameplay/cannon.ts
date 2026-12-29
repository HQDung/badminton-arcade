// The human cannonball: the barrel swings up and down by itself, an arc of light shows the way one would fly, and a tap fires.
// Level 2: the barrel rests and the ring moves: one fires ahead of it. Level 3: the barrel goes up
// only while a finger holds it, and letting go fires.
import type { Act, Level, Part } from './show'

export type Cannon = Act & {
  clock: number
  part: Part
  way: Level
  /** Level 3: a finger holds the barrel up. */ held: boolean
  /** How high the barrel points, 0 to 1, and where the ring is on the same measure. */ aim: number
  target: number
  /** Half of what goes through the ring. */ gap: number
  /** Seconds since the shot, or -1; and what the barrel pointed at then. */ flown: number
  shot: number
  /** Flights that still have to work before the bulb. */ more: number
  /** Where the barrel will point after so many seconds, or on level 2 where the ring will be. */ soon(seconds: number): number
  lost: number | null
}
/** Seconds from the barrel to the ring, and to the net behind it. */
export const toRing = 0.62, toNet = 1.15
/** A tap now goes through the ring; on level 3, letting go now. */
export const fireNow = (act: Cannon): boolean => act.way === 2 ? act.flown < 0 && Math.abs(act.soon(toRing) - act.aim) < act.gap * 0.85 && Math.abs(act.soon(toRing + 0.1) - act.aim) < act.gap * 0.85 : act.flown < 0 && (act.way !== 3 || act.held) && Math.abs(act.aim - act.target) < act.gap * 0.95 && Math.abs(act.soon(0.1) - act.target) < act.gap * 0.85

export function createCannon(seed = 1): Cannon {
  let ease = 1, bulbs = 0, n = 0, phase = 0, power = 0
  const chance = () => { const v = Math.sin((seed * 2.63 + ++n) * 127.1) * 43758.5453; return v - Math.floor(v) }
  const beat = () => (act.part === 'learn' ? 1.5 : act.part === 'breath' ? 1.95 : 1.65 + 0.05 * (bulbs - 3)) / ease
  const at = (p: number) => 0.5 - 0.5 * Math.cos(p)
  const slow = () => (act.part === 'learn' ? 1 : act.part === 'breath' ? 1.35 : 1.15 + 0.03 * (bulbs - 3)) / ease
  const raise = () => (act.part === 'learn' ? 0.5 : act.part === 'breath' ? 0.78 : 0.6 + 0.02 * (bulbs - 3)) / ease
  /** Up, and held too long down again. */
  const upDown = (p: number) => 1 - Math.abs(p % 2 - 1)
  const ring = (p: number) => 0.1 + 0.8 * at(p)
  const place = () => {
    act.held = false
    if (act.way === 2) { act.aim = 0.2 + chance() * 0.6; act.target = ring(phase); act.flown = -1; return }
    if (act.way === 3) { power = act.aim = 0; act.target = 0.32 + chance() * 0.54; act.flown = -1; return }
    // Never where the barrel points at that moment.
    const next = 0.14 + chance() * 0.72
    act.target = Math.abs(next - act.aim) < 0.25 ? (act.aim > 0.5 ? next - 0.35 : next + 0.35) : next
    act.target = Math.max(0.12, Math.min(0.88, act.target))
    act.flown = -1
  }
  const act: Cannon = {
    clock: 0, part: 'learn', way: 1, held: false, aim: 0, target: 0.5, gap: 0.12, flown: -1, shot: 0, more: 1, lost: null,
    soon: (seconds) => act.way === 2 ? ring(phase + slow() * seconds) : act.way === 3 ? act.held ? upDown(power + raise() * seconds) : act.aim : at(phase + beat() * seconds),
    begin(part, easier, lit, level = 1) {
      Object.assign(act, { clock: 0, part, way: level, lost: null, more: part === 'breath' ? 3 : 1 })
      ease = easier
      bulbs = lit
      act.gap = (part === 'learn' ? 0.16 : 0.14) * ease
      place()
    },
    input({ kind }) {
      if (act.way === 3) {
        if (act.flown >= 0) return
        if (kind === 'down') { act.held = true; power = act.aim }
        // A mere touch is no shot yet.
        else if (kind === 'up' && act.held) { act.held = false; if (act.aim > 0.08) { act.flown = 0; act.shot = act.aim } }
        else if (kind === 'cancel') act.held = false
        return
      }
      if ((kind === 'down' || kind === 'key') && act.flown < 0) { act.flown = 0; act.shot = act.aim }
    },
    step(seconds, tell) {
      act.clock += seconds
      if (act.way === 2) { phase += slow() * seconds; act.target = ring(phase); if (act.flown < 0) return }
      if (act.way === 3 && act.flown < 0) { if (act.held) { power += raise() * seconds; act.aim = upDown(power) } else act.aim = Math.max(0, act.aim - 1.6 * seconds); return }
      if (act.flown < 0) { phase += beat() * seconds; act.aim = at(phase); return }
      const before = act.flown
      act.flown += seconds
      if (before < toRing && act.flown >= toRing && Math.abs(act.shot - act.target) >= act.gap) { act.lost = act.shot; tell('miss'); return }
      if (act.flown < toNet) return
      act.more--
      if (act.more) { place(); tell('good'); return }
      if (act.part === 'breath') { act.flown = -1; tell('won'); return }
      bulbs++
      act.more = 1
      place()
      tell('bulb')
    },
  }
  return act
}
