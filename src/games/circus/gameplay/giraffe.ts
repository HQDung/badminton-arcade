// Rings for the giraffe: hold the finger where the ring should go, and let go. The head sways, so one throws ahead of it.
import type { Act, Part } from './show'

export type Giraffe = Act & {
  clock: number
  part: Part
  /** Where the head is, in the measure of the picture. */ headX: number
  headY: number
  /** Where the ring is aimed, and whether a finger or a key is aiming. */ aimX: number
  aimY: number
  aiming: boolean
  /** Seconds since the ring left the hand, or -1; how long it flies; and where it went. */ thrown: number
  readonly flight: number
  toX: number
  toY: number
  /** Whether the ring in the air, or the last one, fell on the head. */ hit: boolean
  /** Where the head will be after so many seconds. */ where(seconds: number): [number, number]
  /** Rings that still have to fall on it before the act is won. */ more: number
  lost: number | null
}
const flight = 0.55, after = 0.75, near = 0.17, keySpeed = 0.9
export const hand: readonly [number, number] = [0, -0.78]

export function createGiraffe(seed = 1): Giraffe {
  let ease = 1, bulbs = 0, n = 0, phase = 0, side = 0, height = 0.36, kx = 0, ky = 0, told = false
  const chance = () => { const v = Math.sin((seed * 8.21 + ++n) * 127.1) * 43758.5453; return v - Math.floor(v) }
  const swing = () => act.part === 'learn' ? 0 : act.part === 'rush' ? 1.3 + 0.12 * (bulbs - 3) : 2.2
  const wide = () => act.part === 'learn' ? 0 : act.part === 'rush' ? 0.34 : 0.44
  const at = (seconds: number): [number, number] => {
    const a = phase + swing() * seconds
    return [side + Math.sin(a) * wide(), height + Math.cos(a * 2) * wide() * 0.18]
  }
  /** It puts its head somewhere else. */
  const place = () => {
    const next = (chance() - 0.5) * 0.7
    side = Math.abs(next - side) < 0.18 ? (next > 0 ? next - 0.3 : next + 0.3) : next
    height = 0.24 + chance() * 0.3
    act.thrown = -1
    ;[act.headX, act.headY] = at(0)
  }
  const act: Giraffe = {
    clock: 0, part: 'learn', headX: 0, headY: 0.36, aimX: 0, aimY: 0, aiming: false, thrown: -1, flight, toX: 0, toY: 0, hit: false, more: 1, lost: null,
    where: at,
    begin(part, easier, lit) {
      Object.assign(act, { clock: 0, part, lost: null, aiming: false, hit: false, more: part === 'breath' ? 3 : 1 })
      ease = easier
      bulbs = lit
      kx = ky = 0
      place()
    },
    input({ kind, x, y = 0 }) {
      if (act.thrown >= 0) return
      if (kind === 'cancel') { act.aiming = false; return }
      if (kind === 'key') {
        // Arrows move the aim while held; the space bar throws.
        if (x === 0 && y === 0 && !kx && !ky && act.aiming) { throwIt(); return }
        kx = x; ky = y
        if (x || y) { if (!act.aiming) { act.aimX = 0; act.aimY = 0 } act.aiming = true }
        return
      }
      if (kind === 'move' && !act.aiming) return
      act.aimX = x
      act.aimY = y
      if (kind === 'up') { if (act.aiming) throwIt(); return }
      act.aiming = true
    },
    step(seconds, tell) {
      act.clock += seconds
      phase += swing() * seconds
      ;[act.headX, act.headY] = at(0)
      if (act.aiming && (kx || ky)) {
        act.aimX = Math.max(-1, Math.min(1, act.aimX + kx * keySpeed * seconds))
        act.aimY = Math.max(-1, Math.min(1, act.aimY + ky * keySpeed * seconds))
      }
      if (act.thrown < 0) return
      act.thrown += seconds
      if (!told && act.thrown >= flight) {
        told = true
        act.hit = Math.hypot(act.toX - act.headX, act.toY - act.headY) < near * (ease > 1 ? ease : 0.5 + ease / 2)
        if (act.hit) tell('good')
        else if (act.part === 'learn') tell('near')
        else { act.lost = act.toX; tell('miss'); return }
      }
      if (act.thrown < flight + after) return
      if (!act.hit) { place(); return }
      act.more--
      if (act.more) { place(); return }
      if (act.part === 'breath') { act.thrown = -1; tell('won'); return }
      bulbs++
      act.more = 1
      place()
      tell('bulb')
    },
  }
  function throwIt() {
    act.aiming = false
    act.thrown = 0
    act.toX = act.aimX
    act.toY = act.aimY
    told = false
  }
  return act
}
