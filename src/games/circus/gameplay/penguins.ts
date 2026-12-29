// The penguins: they hop off a tower, and the cloth has to be under them each time, three times over, till they reach the pool.
// Level 2: there are two towers, and they come from the left and from the right. Level 3: no two
// bounces are alike: high or low, short or wide, and only the light says where the next one lands.
import type { Act, Level, Part } from './show'

export type Penguin = { /** When it jumps off the tower. */ from: number; /** Bounces so far. */ bounced: number; /** The tower it jumps from: 1 on the left, -1 on the right. */ side: 1 | -1; /** Where it comes down, and when; the last time is the pool. */ spots: readonly number[]; lands: readonly number[]; /** In the pool. */ home: boolean }
export type Penguins = Act & {
  clock: number
  part: Part
  way: Level
  birds: Penguin[]
  /** Seconds from one bounce to the next. */ hop: number
  /** Where the cloth is, and where the finger wants it. */ at: number
  goal: number
  led: boolean
  /** The last bounce on the cloth. */ bouncedAt: number
  lost: number | null
}
export const halfCloth = 0.27
const usual = [-0.55, 0.05, 0.65] as const, apart = 0.52
/** Who comes down next, where and when. */
export function nextLanding(act: Penguins): { x: number; at: number; bird: number } | null {
  let best: { x: number; at: number; bird: number } | null = null
  act.birds.forEach(({ from, bounced, home, spots, lands }, bird) => {
    if (home || bounced > 2) return
    const at = lands[bounced]
    if (act.clock > from - 0.6 && (!best || at < best.at)) best = { x: spots[bounced], at, bird }
  })
  return best
}

export function createPenguins(seed = 1): Penguins {
  let ease = 1, bulbs = 0, n = 0, turning = 0
  const chance = () => { const v = Math.sin((seed * 9.41 + ++n) * 127.1) * 43758.5453; return v - Math.floor(v) }
  const send = () => {
    const { hop } = act, start = act.clock + 0.8, two = act.part !== 'learn'
    // The second one comes down half way between the bounces of the first; the next pair waits until the first is nearly home.
    const laters = act.part === 'breath' ? act.way === 3 ? [0, 2, 4, 6] : [0, 1.5, 3, 4.5] : two ? [0, act.way === 3 ? 1.6 : chance() < 0.5 ? 0.5 : 1.5] : [0]
    let side: 1 | -1 = chance() < 0.5 ? 1 : -1
    act.birds = laters.map((later) => {
      const from = start + later * hop
      side = act.way === 2 ? -side as 1 | -1 : 1
      const flip = side
      return { from, bounced: 0, home: false, side, spots: act.way === 3 ? wild() : usual.map((x) => x * flip), lands: [1, 2, 3, 4].map((k) => from + k * hop) }
    })
    if (act.way !== 3) return
    // Bounces of every length, but never two to be caught at once.
    for (let tries = 0; tries < 400; tries++) {
      const made = act.birds.map(({ from }) => { let at = from; return [0, 1, 2, 3].map((k) => at += hop * (k ? 0.72 + chance() * 0.62 : 0.9)) }), all = made.flatMap((lands) => lands.slice(0, 3)).sort((a, b) => a - b)
      if (all.some((at, i) => i > 0 && at - all[i - 1] < apart * hop)) continue
      act.birds.forEach((bird, i) => { bird.lands = made[i] })
      return
    }
  }
  /** Three places, each well away from the one before. */
  const wild = () => {
    let x = -0.75 + chance() * 0.7
    return [0, 1, 2].map((k) => { if (k) { const by = 0.45 + chance() * 0.5; x = x + by > 0.8 || (x - by > -0.8 && chance() < 0.5) ? x - by : x + by } return x })
  }
  const act: Penguins = {
    clock: 0, part: 'learn', birds: [], hop: 1.4, way: 1, at: 0, goal: 0, led: false, bouncedAt: -9, lost: null,
    begin(part, easier, lit, level = 1) {
      Object.assign(act, { clock: 0, part, way: level, lost: null, led: false, bouncedAt: -9 })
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
        if (bird.home || act.clock < bird.lands[bird.bounced]) continue
        if (bird.bounced === 3) { bird.home = true; continue }
        if (Math.abs(act.at - bird.spots[bird.bounced]) > halfCloth * ease) { act.lost = i; tell('miss'); return }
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
