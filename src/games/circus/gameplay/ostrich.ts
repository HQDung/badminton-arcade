// The ostriches: three of them run side by side, and a tap leaps to another. Where the light is red a pie comes down.
import type { Act, Part } from './show'

export type Ostrich = Act & {
  clock: number
  part: Part
  /** The one ridden, or leapt to, 0 to 2 from the left. */ lane: number
  from: number
  /** Where the rider is now, and when the leap began. */ x: number
  leaptAt: number
  /** How often the rider hopped on the spot, and when last. */ hops: number
  hoppedAt: number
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
export const leapTime = 0.3
const wavesInBreath = 7, late = 0.2

export function createOstrich(seed = 1): Ostrich {
  let ease = 1, bulbs = 0, n = 0, dodged = 0, next = 0, queued = -1
  const chance = () => { const v = Math.sin((seed * 4.37 + ++n) * 127.1) * 43758.5453; return v - Math.floor(v) }
  const shown = () => (act.part === 'learn' ? 2 - 0.2 * bulbs : act.part === 'breath' ? 0.84 : 1.3 - 0.06 * (bulbs - 3)) * ease
  const leap = (to: number) => { act.from = act.lane; act.lane = to; act.leaptAt = act.clock }
  function warn() {
    // Always where the rider is; with two red lights there is one way out.
    const other = [0, 1, 2].filter((i) => i !== act.lane)
    act.red = act.part === 'learn' ? [act.lane] : [act.lane, other[Math.floor(chance() * 2)]]
    act.warned = shown()
    act.lands = act.clock + act.warned
  }
  const act: Ostrich = {
    clock: 0, part: 'learn', lane: 1, from: 1, x: laneAt(1), leaptAt: -9, hops: 0, hoppedAt: -9, red: [], lands: Infinity, warned: 1, fell: [], fellAt: -9, hitAt: -9, lost: null,
    begin(part, easier, lit) {
      Object.assign(act, { clock: 0, part, lane: 1, from: 1, x: laneAt(1), leaptAt: -9, hoppedAt: -9, red: [], lands: Infinity, fell: [], fellAt: -9, hitAt: -9, lost: null })
      ease = easier
      bulbs = lit
      dodged = 0
      queued = -1
      next = 1
    },
    input({ kind, x }) {
      if (kind !== 'down' && kind !== 'key') return
      const to = kind === 'key' ? Math.max(0, Math.min(2, act.lane + Math.sign(x))) : near(x)
      if (to === act.lane) { act.hops++; act.hoppedAt = act.clock; return }
      if (act.clock - act.leaptAt < leapTime) queued = to
      else leap(to)
    },
    step(seconds, tell) {
      act.clock += seconds
      if (queued >= 0 && act.clock - act.leaptAt >= leapTime) { if (queued !== act.lane) leap(queued); queued = -1 }
      const t = Math.min(1, (act.clock - act.leaptAt) / leapTime)
      act.x = laneAt(act.from) + (laneAt(act.lane) - laneAt(act.from)) * t
      if (!act.red.length) { if (act.clock >= next) warn(); return }
      if (act.clock < act.lands) return
      const { red } = act, there = act.clock - act.leaptAt < leapTime * 0.35 ? act.from : act.lane
      act.fell = red
      act.fellAt = act.clock
      act.red = []
      act.lands = Infinity
      next = act.clock + (act.part === 'learn' ? 0.8 : act.part === 'breath' ? 0.32 : 0.5)
      if (red.includes(there)) {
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
