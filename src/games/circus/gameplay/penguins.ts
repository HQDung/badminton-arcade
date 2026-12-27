// The penguins: they hop off a tower, and the cloth has to be under them each time, three times over, till they reach the pool.
import type { Act, Part } from './show'

export type Penguin = { /** When it jumps off the tower. */ from: number; /** Bounces so far. */ bounced: number; /** In the pool. */ home: boolean }
export type Penguins = Act & {
  clock: number
  part: Part
  birds: Penguin[]
  /** Seconds from one bounce to the next. */ hop: number
  /** Where they come down, -1 to 1. */ spots: readonly [number, number, number]
  /** Where the cloth is, and where the finger wants it. */ at: number
  goal: number
  led: boolean
  /** The last bounce on the cloth. */ bouncedAt: number
  lost: number | null
}
export const halfCloth = 0.27
/** Who comes down next, where and when. */
export function nextLanding(act: Penguins): { x: number; at: number; bird: number } | null {
  let best: { x: number; at: number; bird: number } | null = null
  act.birds.forEach(({ from, bounced, home }, bird) => {
    if (home || bounced > 2) return
    const at = from + (bounced + 1) * act.hop
    if (act.clock > from - 0.6 && (!best || at < best.at)) best = { x: act.spots[bounced], at, bird }
  })
  return best
}

export function createPenguins(seed = 1): Penguins {
  let ease = 1, bulbs = 0, n = 0, turning = 0
  const chance = () => { const v = Math.sin((seed * 9.41 + ++n) * 127.1) * 43758.5453; return v - Math.floor(v) }
  const send = () => {
    const { hop } = act, start = act.clock + 0.8, two = act.part !== 'learn'
    // The second one comes down half way between the bounces of the first; the next pair waits until the first is nearly home.
    act.birds = (act.part === 'breath' ? [0, 1.5, 3, 4.5] : two ? [0, chance() < 0.5 ? 0.5 : 1.5] : [0]).map((later) => ({ from: start + later * hop, bounced: 0, home: false }))
  }
  const act: Penguins = {
    clock: 0, part: 'learn', birds: [], hop: 1.4, spots: [-0.55, 0.05, 0.65], at: 0, goal: 0, led: false, bouncedAt: -9, lost: null,
    begin(part, easier, lit) {
      Object.assign(act, { clock: 0, part, lost: null, led: false, bouncedAt: -9 })
      ease = easier
      bulbs = lit
      turning = 0
      act.hop = (part === 'learn' ? 1.45 : part === 'breath' ? 1.3 : 1.45 - 0.03 * (bulbs - 3)) * ease
      send()
    },
    input({ kind, x }) {
      if (kind === 'key') { turning = x; if (x) act.led = true; return }
      if (kind === 'up' || kind === 'cancel') return
      turning = 0
      act.led = true
      act.goal = Math.max(-1, Math.min(1, x))
    },
    step(seconds, tell) {
      act.clock += seconds
      if (turning) act.goal = Math.max(-1, Math.min(1, act.goal + turning * 2 * seconds))
      act.at += (act.goal - act.at) * (1 - Math.exp(-seconds * 14))
      for (let i = 0; i < act.birds.length; i++) {
        const bird = act.birds[i]
        if (bird.home || act.clock < bird.from + (bird.bounced + 1) * act.hop) continue
        if (bird.bounced === 3) { bird.home = true; continue }
        if (Math.abs(act.at - act.spots[bird.bounced]) > halfCloth * ease) { act.lost = i; tell('miss'); return }
        bird.bounced++
        act.bouncedAt = act.clock
        tell('good')
      }
      if (!act.birds.every(({ home }) => home)) return
      if (act.part === 'breath') { act.birds = []; tell('won'); return }
      bulbs++
      send()
      tell('bulb')
    },
  }
  return act
}
