// What stands on the other side of the gate, ported from the approved sample
// (docs/superpowers/specs/2026-12-26-zombie-house-sample/kit.ts): the house, its
// furniture, the garden wall and the dead trees. The gate itself is in gateShapes.ts.
import { both, oldStone as stone, rand, range } from './gateShapes'
import { bar, pebble, plate, spun } from './itemShapes'
import type { Piece } from './peopleShapes'
import { placed, slabData } from './roundShapes'

type P = Piece
export function deadTree(seed: number, h = 4.2): P[] {
  const out: P[] = [], hex = ['#4b423f', '#554a45', '#403a3b']
  const grow = (x: number, y: number, z: number, a: number, up: number, long: number, r: number, deep: number) => {
    const bend = (rand(seed + deep * 7 + a) - 0.5) * 0.7, mx = x + Math.cos(a) * long * 0.45 * (1 - up), mz = z + Math.sin(a) * long * 0.45 * (1 - up), my = y + long * up * 0.55
    const ex = mx + Math.cos(a + bend) * long * 0.55 * (1 - up), ez = mz + Math.sin(a + bend) * long * 0.55 * (1 - up), ey = y + long * up
    out.push(bar(hex[deep % 3], [[x, y, z, r], [mx, my, mz, r * 0.8], [ex, ey, ez, r * 0.5]], { sides: deep > 1 ? 6 : 10, smooth: 3 }))
    if (deep < 3) for (const i of range(deep ? 2 : 4)) { const t = 0.55 + 0.45 * (i + 1) / (deep ? 2 : 4); grow(x + (ex - x) * t, y + (ey - y) * t, z + (ez - z) * t, a + (i - 0.5) * 1.9 + rand(seed + i + deep * 5) * 1.6 + deep, 0.42 + rand(i + seed) * 0.25, long * (0.5 + rand(seed * 2 + i) * 0.16), r * 0.5, deep + 1) }
  }
  grow(0, -0.05, 0, seed, 0.94, h * 0.62, 0.24, 0)
  for (const i of range(5)) { const a = i * 1.26 + seed; out.push(bar(hex[0], [[Math.cos(a) * 0.1, 0.18, Math.sin(a) * 0.1, 0.12], [Math.cos(a) * 0.52, -0.02, Math.sin(a) * 0.52, 0.04]], { sides: 7 })) }
  return out
}

export const wallHigh = 3.25
type Hole = { at: number; w: number; y0: number; y1: number }
const plaster = '#d9c8a4', beam = '#5b4334'
/** A wall from a to b along x or z, 0.24 thick, with its holes framed in wood. */
export function wall(along: 'x' | 'z', a: number, b: number, fixed: number, holes: Hole[] = [], hex = plaster): P[] {
  const out: P[] = [], put = (h: string, u0: number, u1: number, y0: number, y1: number, thick = 0.24) => {
    if (u1 - u0 < 0.01 || y1 - y0 < 0.01) return
    const m = (u0 + u1) / 2, y = (y0 + y1) / 2
    out.push(along === 'x' ? plate(h, m, y, fixed, u1 - u0, y1 - y0, thick) : plate(h, fixed, y, m, thick, y1 - y0, u1 - u0))
  }
  let from = a
  for (const h of [...holes].sort((p, q) => p.at - q.at)) {
    const l = h.at - h.w / 2, r = h.at + h.w / 2
    put(hex, from, l, 0, wallHigh); put(hex, l, r, 0, h.y0); put(hex, l, r, h.y1, wallHigh)
    put(beam, l - 0.1, l + 0.03, h.y0, h.y1 + 0.1, 0.32); put(beam, r - 0.03, r + 0.1, h.y0, h.y1 + 0.1, 0.32); put(beam, l - 0.16, r + 0.16, h.y1, h.y1 + 0.16, 0.36)
    if (h.y0 > 0.2) put(beam, l - 0.16, r + 0.16, h.y0 - 0.1, h.y0, 0.42)
    from = r
  }
  put(hex, from, b, 0, wallHigh)
  let low = a
  for (const h of [...holes.filter((q) => q.y0 < 0.2)].sort((p, q) => p.at - q.at)) { put('#7b6a57', low, h.at - h.w / 2 - 0.1, 0, 0.42, 0.3); low = h.at + h.w / 2 + 0.1 }
  put('#7b6a57', low, b, 0, 0.42, 0.3)
  put(beam, a, b, wallHigh - 0.16, wallHigh, 0.3)
  return out
}
export const windowGlass = (along: 'x' | 'z', at: number, fixed: number): P[] => [along === 'x' ? plate('#ffffff', at, 1.72, fixed, 1.24, 1.16, 0.05) : plate('#ffffff', fixed, 1.72, at, 0.05, 1.16, 1.24)]
export const windowBars = (along: 'x' | 'z', at: number, fixed: number): P[] => along === 'x' ? [plate(beam, at, 1.72, fixed, 0.06, 1.2, 0.09), plate(beam, at, 1.72, fixed, 1.24, 0.06, 0.09)] : [plate(beam, fixed, 1.72, at, 0.09, 1.2, 0.06), plate(beam, fixed, 1.72, at, 0.09, 0.06, 1.24)]
/** A board nailed over a window by somebody in a hurry. */
export const boards = (at: number, z: number, seed: number): P[] => range(3).map((i) => plate(['#8a6a4a', '#7a5d42', '#96764f'][i], at, 1.3 + i * 0.42, z, 1.62, 0.2, 0.05, [0, 0, (rand(seed + i) - 0.5) * 0.28]))
export const gardenWall = (long: number, seed = 0): P[] => {
  const n = Math.round(long / 0.62)
  return [...range(3).flatMap((r) => range(n).map((i) => plate(stone(seed + i * 5 + r * 31), (i + 0.5 + (r % 2 ? 0.25 : 0)) * long / n - long / 2 - (r % 2 ? 0.12 : 0), 0.16 + r * 0.31, 0, long / n - 0.02, 0.3, 0.36 + rand(i + r) * 0.05))), plate('#827b72', 0, 0.98, 0, long + 0.06, 0.1, 0.48)]
}
export const bed = (): P[] => [plate(beam, 0, 0.28, 0, 1.5, 0.22, 2.2), ...both((s) => [-1, 1].map((k) => bar(beam, [[s * 0.7, 0, k * 1.05, 0.06], [s * 0.7, k < 0 ? 1.15 : 0.62, k * 1.05, 0.05]], { sides: 10 }))), plate(beam, 0, 0.86, -1.06, 1.36, 0.42, 0.07), bar('#f1e7d2', [[-0.66, 0.5, 0, 0.13, 1.02], [0.66, 0.5, 0, 0.13, 1.02]], { sides: 16, square: 4, ends: 0.3 }), bar('#8e4f4a', [[-0.68, 0.55, 0.28, 0.14, 0.76], [0.68, 0.55, 0.28, 0.14, 0.76]], { sides: 16, square: 4, ends: 0.35 }), pebble('#fff8e8', 0, 0.68, -0.74, 0.86, 0.24, 0.46)]
export const mapTable = (): P[] => [plate('#7a5a3e', 0, 0.78, 0, 1.7, 0.09, 1.05), ...both((s) => [-1, 1].map((k) => bar(beam, [[s * 0.72, 0, k * 0.4, 0.05], [s * 0.72, 0.76, k * 0.4, 0.065]], { sides: 10 }))), plate('#e9d9b0', 0, 0.835, 0, 1.2, 0.012, 0.8, [0, 0.06, 0]), ...[[-0.3, 0.1, '#5f8f8a'], [0.12, -0.16, '#94a35a'], [0.36, 0.14, '#c9793e']].map(([x, z, hex]) => pebble(hex as string, x as number, 0.845, z as number, 0.3, 0.012, 0.22)), bar('#c33f36', [[-0.42, 0.855, -0.2, 0.01], [-0.1, 0.855, 0.02, 0.01], [0.3, 0.855, -0.02, 0.01]], { sides: 5 }), spun('#c99a3f', [[0, 0], [0.12, 0], [0.12, 0.03], [0.04, 0.06], [0.03, 0.2], [0.06, 0.22], [0, 0.22]], 0.66, 0.83, -0.32, 14)]
export const rug = (): P[] => [plate('#7d3f3f', 0, 0.012, 0, 2.6, 0.02, 1.9), plate('#c9a86a', 0, 0.018, 0, 2.3, 0.02, 1.6), plate('#8e4f4a', 0, 0.024, 0, 2.05, 0.02, 1.35)]

/** Boards of a floor, 12.8 by 10 metres, laid across x about the middle. */
export const floorBoards = (): P[] => range(26).flatMap((i) => [0, 1, 2].map((k) => {
  const ends = [-6.4, -2.4 + rand(i) * 1.6, 2 + rand(i + 9) * 1.8, 6.4]
  return plate(['#8a5f45', '#94694c', '#7d553d', '#875c42'][Math.floor(rand(i * 3 + k) * 4)], (ends[k] + ends[k + 1]) / 2, 0, -5 + (i + 0.5) * 10 / 26, ends[k + 1] - ends[k] - 0.02, 0.05, 10 / 26 - 0.018)
}))
/** The ceiling over both rooms, with its beams. */
export const ceiling = (): P[] => [plate('#e9d6ac', 0, 3.2, 0, 12.7, 0.08, 9.9), ...[-3, 0, 3].map((z) => plate('#8a6a50', 0, 3.12, z, 12.7, 0.12, 0.13))]
/** The porch's roof on two posts, and the rails beside its steps. */
export const porchRoof = (): P[] => [plate('#6e4a3c', 0, 2.95, 0, 8.6, 0.12, 3.1), ...[-3.8, 3.8].map((x) => bar('#5b4334', [[x, 0, -1.2, 0.09], [x, 2.92, -1.2, 0.08]])), ...both((s) => [plate('#5b4334', s * 2.7, 0.62, -1.25, 2.1, 0.08, 0.08)])]
export const bellHook = (): P[] => [bar('#2c2e34', [[0, 0.5, 0, 0.012], [0, 0.98, 0, 0.012]])]
/** The bulb of a lamp under the ceiling. */
export const bulb = (): P[] => [spun('#ffffff', [[0, 0], [0.13, 0.02], [0.16, 0.12], [0.1, 0.24], [0, 0.25]])]
/** A flat piece of ground with its top at y = 0. */
export const ground = (hex: string, x0: number, x1: number, z0: number, z1: number, thick = 0.4): P[] => [{ hex, shape: placed(slabData([[x0, z0], [x1, z0], [x1, z1], [x0, z1]], thick, 0.02), 0, -thick, 0) }]
/** A tuft of three dry blades. */
export const tuft = (i: number): P[] => [bar(['#66753f', '#52623c', '#7d8450'][i % 3], [[0, 0, 0, 0.03, 0.012], [0.05, 0.16, 0, 0.024, 0.01], [(rand(i) - 0.5) * 0.3, 0.26 + rand(i * 2) * 0.2, 0.1, 0.004, 0.004]])]
