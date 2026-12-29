// The silks: a way of light hangs in the air, and the finger draws the artist along it before it
// goes out behind them. One light, one bulb; the last one is only the longest.
// Level 2: only the next stretch of it is lit, and the rest comes out of the dark as one goes.
// Level 3: the whole way sways like the silks themselves, and the finger sways along.
import type { Act, Level, Part } from './show'

export type Silks = Act & {
  clock: number
  part: Part
  mode: Level
  /** How far ahead the light is seen. */ sight: number
  /** Which light this is, from 0: as many as there are bulbs. */ figure: number
  /** Its length, how far they have come and how far it has gone out, all in the measure of the picture: 1 is from its middle to its edge. */
  long: number
  gone: number
  out: number
  /** Points along it, evenly apart, two numbers each. */ readonly way: Float32Array
  /** Seconds since this light began. */ since: number
  /** A finger or a key leads them right now. */ held: boolean
  lost: number | null
}

export const wayPoints = 96
/** How far a finger may be beside the light, and how far it may be ahead. */
const beside = 0.27, ahead = 0.45, fastest = 3.2, keyReach = 0.2, close = 0.05, stride = 0.016
type Figure = { to: readonly [number, number]; /** Swings to both sides of the straight way: how wide and how many halves. */ wave?: readonly [number, number]; /** Rounds: how large and how many. */ loop?: readonly [number, number] }
const start: readonly [number, number] = [0, -0.7]
const figures: readonly Figure[] = [
  { to: [0.62, 0.3], wave: [0.16, 1] },
  { to: [-0.62, 0.2], wave: [0.34, 1] },
  { to: [0.6, -0.45], wave: [0.2, 2] },
  { to: [-0.62, -0.4], loop: [0.32, 1] },
  { to: [0.66, 0.35], wave: [0.2, 3] },
  { to: [-0.5, -0.45], wave: [0.3, 2] },
  { to: [0.6, -0.35], loop: [0.26, 2] },
  { to: [-0.6, 0.45], wave: [0.24, 3] },
  { to: [0, 0.88], loop: [0.16, 1] },
  // From under the roof down to the floor, swinging less and less.
  { to: [0, -0.86], wave: [0.62, 5] },
]

/** Level 3: how far the way has swung aside at this height; it hangs from the roof, so it swings most at the bottom. */
export const swayAt = (act: Silks, y: number): number => act.mode === 3 ? 0.26 * (0.35 + 0.65 * (0.9 - y) / 1.8) * Math.sin(act.clock * (act.part === 'learn' ? 1.1 : 1.5)) : 0

/** Where the light is this far from its beginning. */
export function onWay(act: Silks, far: number, out: [number, number]) {
  const at = Math.max(0, Math.min(1, far / act.long)) * (wayPoints - 1), i = Math.min(wayPoints - 2, Math.floor(at)), t = at - i
  const y = act.way[i * 2 + 1] + (act.way[i * 2 + 3] - act.way[i * 2 + 1]) * t
  out[0] = swayAt(act, y) + act.way[i * 2] + (act.way[i * 2 + 2] - act.way[i * 2]) * t
  out[1] = y
}

export function createSilks(seed = 1): Silks {
  const side = seed % 2 ? 1 : -1, spot: [number, number] = [0, 0]
  let ease = 1, down = false, touched = false, fx = 0, fy = 0, kx = 0, ky = 0, scared = false
  const act: Silks = {
    clock: 0, part: 'learn', mode: 1, sight: 99, figure: 0, long: 1, gone: 0, out: 0, way: new Float32Array(wayPoints * 2), since: 0, held: false, lost: null,
    begin(part, easier, lit, level = 1) {
      Object.assign(act, { clock: 0, part, mode: level, sight: level === 2 ? 0.62 : 99, lost: null })
      ease = easier
      draw(lit)
    },
    input({ kind, x, y = 0 }) {
      if (kind === 'key') { kx = x; ky = y; touched ||= x !== 0 || y !== 0; return }
      if (kind === 'down') down = touched = true
      if (kind === 'up' || kind === 'cancel') down = false
      fx = x; fy = y
    },
    step(seconds, tell) {
      act.clock += seconds
      act.since += seconds
      act.held = down || kx !== 0 || ky !== 0
      if (act.held) {
        onWay(act, act.gone, spot)
        const x = down ? fx : spot[0] + kx * keyReach, y = down ? fy : spot[1] + ky * keyReach
        let best = beside, to = act.gone
        for (let s = act.gone; s <= Math.min(act.long, act.gone + ahead); s += stride) {
          onWay(act, s, spot)
          const far = Math.hypot(spot[0] - x, spot[1] - y)
          if (far < best - 1e-6) { best = far; to = s }
        }
        act.gone = Math.min(to, act.gone + fastest * seconds)
      }
      if (act.gone >= act.long - close) {
        if (act.part === 'breath') { tell('won'); return }
        draw(act.figure + 1)
        tell('bulb')
        return
      }
      // The first lights wait for the first touch.
      if (act.part === 'learn' && !touched) return
      const pace = act.part === 'learn' ? 0.36 : act.part === 'rush' ? 0.52 + 0.035 * (act.figure - 3) : 0.72
      if (act.since > (act.part === 'learn' ? 2 : 1.3) * ease) act.out += pace / ease * seconds
      if (act.out > act.gone) { act.lost = act.figure; tell('miss'); return }
      if (act.gone - act.out < 0.16 && act.out > 0.05 && !scared) { scared = true; tell('near') }
    },
  }
  function draw(figure: number) {
    const from = figure ? figures[figure - 1].to : start, { to, wave = [0, 1], loop = [0, 1] } = figures[figure], fine: [number, number][] = [], n = 480
    const dx = to[0] - from[0], dy = to[1] - from[1], straight = Math.hypot(dx, dy), nx = -dy / straight, ny = dx / straight
    for (let i = 0; i <= n; i++) {
      const u = i / n, sway = wave[0] * Math.sin(u * Math.PI * wave[1]) * (figure === figures.length - 1 ? 1.12 - 0.75 * u : 1), round = u * Math.PI * 2 * loop[1]
      fine.push([from[0] + dx * u + nx * sway + loop[0] * Math.sin(round) * Math.sign(dx || 1), from[1] + dy * u + ny * sway + loop[0] * (1 - Math.cos(round))])
    }
    const run = [0]
    for (let i = 1; i <= n; i++) run.push(run[i - 1] + Math.hypot(fine[i][0] - fine[i - 1][0], fine[i][1] - fine[i - 1][1]))
    act.long = run[n]
    for (let k = 0, i = 0; k < wayPoints; k++) {
      const far = act.long * k / (wayPoints - 1)
      while (i < n - 1 && run[i + 1] < far) i++
      const t = Math.min(1, (far - run[i]) / Math.max(1e-9, run[i + 1] - run[i]))
      act.way[k * 2] = (fine[i][0] + (fine[i + 1][0] - fine[i][0]) * t) * side
      act.way[k * 2 + 1] = fine[i][1] + (fine[i + 1][1] - fine[i][1]) * t
    }
    act.figure = figure
    act.gone = act.out = act.since = 0
    touched = act.part !== 'learn' || down
    scared = false
  }
  act.begin('learn', 1, 0)
  return act
}
