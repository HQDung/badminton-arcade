// What stands on the other side of the gate, ported from the approved sample
// (docs/superpowers/specs/2026-12-26-zombie-house-sample/kit.ts): the house, its
// furniture, the garden wall and the dead trees. The gate itself is in gateShapes.ts.
import { both, oldStone as stone, rand, range } from './gateShapes'
import { bar, pebble, plate, spun } from './itemShapes'
import type { Piece } from './peopleShapes'
import type { Opening, Wall } from './otherSide'
import type { Shape } from './roundShapes'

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

const plaster = '#d9c8a4', beam = '#5b4334', plinth = '#7b6a57'
type Corner = readonly [x: number, y: number, z: number]
/** Flat faces joined into one shape, each given by its corners in turn and the way it looks. */
function faces(list: readonly (readonly [corners: readonly [Corner, Corner, Corner, Corner], out: Corner])[]): Shape {
  const shape: Shape = { positions: [], normals: [], uvs: [], indices: [] }
  for (const [[a, b, c, d], out] of list) {
    const at = shape.positions.length / 3, u = [0, 1, 2].map((k) => b[k] - a[k]), v = [0, 1, 2].map((k) => c[k] - a[k])
    // Wound clockwise as seen from the side it looks to.
    const turned = (u[1] * v[2] - u[2] * v[1]) * out[0] + (u[2] * v[0] - u[0] * v[2]) * out[1] + (u[0] * v[1] - u[1] * v[0]) * out[2] > 0
    for (const corner of [a, b, c, d]) { shape.positions.push(...corner); shape.normals.push(...out); shape.uvs.push(0, 0) }
    shape.indices.push(...(turned ? [at, at + 2, at + 1, at, at + 3, at + 2] : [at, at + 1, at + 2, at, at + 2, at + 3]))
  }
  return shape
}
/** A wall 0.28 thick in one smooth sheet, its doors and windows framed in wood, on a foot of stone. */
export function wall({ along, from, to, fixed, high, doors, windows }: Wall, hex = plaster): P[] {
  const out: P[] = [], half = 0.14
  const put = (h: string, u0: number, u1: number, y0: number, y1: number, thick: number) => {
    if (u1 - u0 < 0.01 || y1 - y0 < 0.01) return
    const m = (u0 + u1) / 2, y = (y0 + y1) / 2
    out.push(along === 'x' ? plate(h, m, y, fixed, u1 - u0, y1 - y0, thick) : plate(h, fixed, y, m, thick, y1 - y0, u1 - u0))
  }
  const at = (u: number, y: number, side: number): Corner => along === 'x' ? [u, y, fixed + side] : [fixed + side, y, u]
  const way = (u: number, side: number): Corner => along === 'x' ? [u, 0, side] : [side, 0, u]
  const holes = [...doors, ...windows], cuts = [...new Set([from, to, ...holes.flatMap(({ at: m, wide }) => [m - wide / 2, m + wide / 2])])].sort((a, b) => a - b)
  const heights = [...new Set([0, high, ...holes.flatMap(({ y0, y1 }) => [y0, y1])])].sort((a, b) => a - b)
  const sheet: Parameters<typeof faces>[0][number][] = []
  const face = (u0: number, u1: number, y0: number, y1: number) => {
    if (y1 - y0 < 0.01) return
    for (const side of [-1, 1]) sheet.push([[at(u0, y0, side * half), at(u1, y0, side * half), at(u1, y1, side * half), at(u0, y1, side * half)], way(0, side)])
  }
  cuts.slice(1).forEach((right, i) => {
    const left = cuts[i], middle = (left + right) / 2
    // Every column is cut at the same heights, so that no hairline opens between two of them.
    heights.slice(1).forEach((top, k) => {
      const y = (heights[k] + top) / 2
      if (!holes.some(({ at: m, wide, y0, y1 }) => Math.abs(middle - m) < wide / 2 && y > y0 && y < y1)) face(left, right, heights[k], top)
    })
  })
  for (const [u, side] of [[from, -1], [to, 1]]) sheet.push([[at(u, 0, -half), at(u, 0, half), at(u, high, half), at(u, high, -half)], way(side, 0)])
  out.push({ hex, shape: faces(sheet) })
  for (const { at: m, wide, y0, y1 } of holes) {
    const l = m - wide / 2, r = m + wide / 2
    // The frame lines the opening, so no edge of the sheet is seen.
    put(beam, l - 0.12, l + 0.04, y0, y1 + 0.1, 0.38); put(beam, r - 0.04, r + 0.12, y0, y1 + 0.1, 0.38); put(beam, l - 0.2, r + 0.2, y1 - 0.02, y1 + 0.2, 0.44)
    if (y0 > 0.2) put(beam, l - 0.2, r + 0.2, y0 - 0.12, y0 + 0.02, 0.52)
  }
  let low = from
  for (const { at: m, wide } of [...doors].sort((a, b) => a.at - b.at)) { put(plinth, low, m - wide / 2 - 0.12, 0, 0.55, 0.36); low = m + wide / 2 + 0.12 }
  put(plinth, low, to, 0, 0.55, 0.36)
  put(beam, from, to, high - 0.2, high, 0.36)
  return out
}
const inWall = ({ along, fixed }: Wall, hex: string, at: number, y: number, long: number, tall: number, thick: number) => along === 'x' ? plate(hex, at, y, fixed, long, tall, thick) : plate(hex, fixed, y, at, thick, tall, long)
/** A pane as large as its opening; the lit one is a little thicker, so it covers the dark one. */
export const windowGlass = (w: Wall, { at, wide, y0, y1 }: Opening, hex = '#ffffff', thick = 0.06): P[] => [inWall(w, hex, at, (y0 + y1) / 2, wide, y1 - y0, thick)]
export const windowBars = (w: Wall, { at, wide, y0, y1 }: Opening): P[] => [inWall(w, beam, at, (y0 + y1) / 2, 0.07, y1 - y0, 0.11), ...[0.36, 0.7].map((k) => inWall(w, beam, at, y0 + (y1 - y0) * k, wide, 0.07, 0.11))]
/** Boards nailed over a window by somebody in a hurry. */
export const boards = ({ at, wide, y0, y1 }: Opening, z: number, seed: number): P[] => range(4).map((i) => plate(['#8a6a4a', '#7a5d42', '#96764f'][i % 3], at, y0 + 0.3 + i * (y1 - y0 - 0.5) / 3, z, wide + 0.44, 0.24, 0.06, [0, 0, (rand(seed + i) - 0.5) * 0.26]))
/** Bamboo canes side by side, tied to two rails: what shuts an alley. */
export const bambooFence = (long: number): P[] => {
  const n = Math.round(long / 0.3)
  return [...range(n).map((i) => bar(['#c2a45c', '#b39550', '#cdb26c'][i % 3], [[(i + 0.5) * long / n - long / 2, 0, 0, 0.075], [(i + 0.5) * long / n - long / 2, 1.55 + rand(i) * 0.25, 0, 0.065]], { sides: 8 })),
    ...[0.45, 1.25].map((y) => bar('#8a6a3c', [[-long / 2, y, 0.1, 0.055], [long / 2, y, 0.1, 0.055]], { sides: 8 }))]
}
export const gardenWall = (long: number, seed = 0): P[] => {
  const n = Math.round(long / 0.62)
  return [...range(3).flatMap((r) => range(n).map((i) => plate(stone(seed + i * 5 + r * 31), (i + 0.5 + (r % 2 ? 0.25 : 0)) * long / n - long / 2 - (r % 2 ? 0.12 : 0), 0.16 + r * 0.31, 0, long / n - 0.02, 0.3, 0.36 + rand(i + r) * 0.05))), plate('#827b72', 0, 0.98, 0, long + 0.06, 0.1, 0.48)]
}
export const bed = (): P[] => [plate(beam, 0, 0.28, 0, 1.5, 0.22, 2.2), ...both((s) => [-1, 1].map((k) => bar(beam, [[s * 0.7, 0, k * 1.05, 0.06], [s * 0.7, k < 0 ? 1.15 : 0.62, k * 1.05, 0.05]], { sides: 10 }))), plate(beam, 0, 0.86, -1.06, 1.36, 0.42, 0.07), bar('#f1e7d2', [[-0.66, 0.5, 0, 0.13, 1.02], [0.66, 0.5, 0, 0.13, 1.02]], { sides: 16, square: 4, ends: 0.3 }), bar('#8e4f4a', [[-0.68, 0.55, 0.28, 0.14, 0.76], [0.68, 0.55, 0.28, 0.14, 0.76]], { sides: 16, square: 4, ends: 0.35 }), pebble('#fff8e8', 0, 0.68, -0.74, 0.86, 0.24, 0.46)]
export const mapTable = (): P[] => [plate('#7a5a3e', 0, 0.78, 0, 1.7, 0.09, 1.05), ...both((s) => [-1, 1].map((k) => bar(beam, [[s * 0.72, 0, k * 0.4, 0.05], [s * 0.72, 0.76, k * 0.4, 0.065]], { sides: 10 }))), plate('#e9d9b0', 0, 0.835, 0, 1.2, 0.012, 0.8, [0, 0.06, 0]), ...[[-0.3, 0.1, '#5f8f8a'], [0.12, -0.16, '#94a35a'], [0.36, 0.14, '#c9793e']].map(([x, z, hex]) => pebble(hex as string, x as number, 0.845, z as number, 0.3, 0.012, 0.22)), bar('#c33f36', [[-0.42, 0.855, -0.2, 0.01], [-0.1, 0.855, 0.02, 0.01], [0.3, 0.855, -0.02, 0.01]], { sides: 5 }), spun('#c99a3f', [[0, 0], [0.12, 0], [0.12, 0.03], [0.04, 0.06], [0.03, 0.2], [0.06, 0.22], [0, 0.22]], 0.66, 0.83, -0.32, 14)]
export const rug = (): P[] => [plate('#7d3f3f', 0, 0.012, 0, 2.6, 0.02, 1.9), plate('#c9a86a', 0, 0.018, 0, 2.3, 0.02, 1.6), plate('#8e4f4a', 0, 0.024, 0, 2.05, 0.02, 1.35)]

/** Boards of a floor about its middle, laid across x. */
export const floorBoards = (w: number, d: number, seed = 0): P[] => {
  const rows = Math.round(d / 0.46), n = Math.max(2, Math.round(w / 3.6))
  return range(rows).flatMap((i) => {
    const ends = range(n + 1).map((k) => -w / 2 + k * w / n + (k && k < n ? (rand(seed + i * 5 + k) - 0.5) * 1.5 : 0))
    return range(n).map((k) => plate(['#8a5f45', '#94694c', '#7d553d', '#875c42'][Math.floor(rand(seed + i * 3 + k) * 4)], (ends[k] + ends[k + 1]) / 2, 0, -d / 2 + (i + 0.5) * d / rows, ends[k + 1] - ends[k] - 0.02, 0.05, d / rows - 0.02))
  })
}
/** A ceiling over a room, its underside at y = 0, with beams across it. */
export const ceiling = (w: number, d: number): P[] => [plate('#e9d6ac', 0, 0.1, 0, w, 0.12, d), ...range(Math.round(d / 3)).map((i) => plate('#8a6a50', 0, -0.03, (i + 0.5) * d / Math.round(d / 3) - d / 2, w, 0.22, 0.24))]
/** The great porch: a beam round its top that the columns carry, under a roof of its own. */
export const porchFrame = (w: number, d: number): P[] => [plate('#cdbb97', 0, 0.28, 0, w, 0.56, d), plate(beam, 0, 0.62, 0, w + 0.5, 0.14, d + 0.4), plate('#b8a585', 0, 0.02, 0, w + 0.16, 0.08, d + 0.12)]
/** Three wide steps up to the porch, from z = 0 towards -z. */
export const steps = (w: number): P[] => range(2).map((i) => plate(['#8d8578', '#9a9184'][i], 0, 0.02 + i * 0.03, -0.5 + i * 0.34, w - i * 0.7, 0.06 + i * 0.04, 0.8))
export const chimney = (h: number): P[] => [...range(Math.round(h / 0.5)).map((i) => plate(stone(i * 3 + 2), 0, i * 0.5 + 0.25, 0, 1.1 + (i % 2) * 0.04, 0.48, 1.0)), plate('#6f6a66', 0, h + 0.1, 0, 1.4, 0.2, 1.3), ...both((s) => [spun('#8a5a48', [[0, 0], [0.17, 0], [0.14, 0.42], [0.18, 0.46], [0.12, 0.5], [0, 0.4]], s * 0.28, h + 0.2, 0, 14)])]
/** An iron ring of candles on three chains, hanging `drop` under the ceiling; the ring is at y = 0. */
export const chandelier = (r: number, drop: number): P[] => [bar('#2c2e34', range(25).map((i) => { const a = i / 24 * Math.PI * 2; return [Math.cos(a) * r, 0, Math.sin(a) * r, 0.045] as const }), { sides: 7 }),
  ...range(3).map((i) => { const a = i * 2.1; return bar('#2c2e34', [[Math.cos(a) * r, 0, Math.sin(a) * r, 0.02], [0, drop * 0.6, 0, 0.02], [0, drop, 0, 0.025]], { sides: 5 }) }),
  ...range(8).map((i) => { const a = i / 8 * Math.PI * 2; return spun('#efe6cf', [[0, 0], [0.07, 0], [0.07, 0.24], [0, 0.25]], Math.cos(a) * r, 0.03, Math.sin(a) * r, 10) })]
export const candleFlames = (r: number): P[] => range(8).map((i) => { const a = i / 8 * Math.PI * 2; return spun('#ffffff', [[0, 0], [0.055, 0.06], [0.04, 0.14], [0, 0.24]], Math.cos(a) * r, 0.29, Math.sin(a) * r, 9) })
/** The tall lantern in the middle of a place worth holding: a stone foot, a turned post and a cage of iron. */
export const placeLamp = (): P[] => [
  spun('#7f786f', [[0, 0], [0.34, 0], [0.34, 0.1], [0.27, 0.16], [0.25, 0.42], [0.3, 0.5], [0, 0.5]], 0, 0, 0, 18), spun('#2c2e34', [[0, 0.5], [0.1, 0.5], [0.07, 0.66], [0.06, 1.5], [0.1, 1.56], [0.08, 1.62], [0.24, 1.7], [0.24, 1.75], [0, 1.75]], 0, 0, 0, 16),
  ...range(6).map((i) => { const a = i / 6 * Math.PI * 2; return bar('#2c2e34', [[Math.cos(a) * 0.23, 1.74, Math.sin(a) * 0.23, 0.02], [Math.cos(a) * 0.27, 2.05, Math.sin(a) * 0.27, 0.02], [Math.cos(a) * 0.2, 2.36, Math.sin(a) * 0.2, 0.02]], { sides: 5, smooth: 3 }) }),
  spun('#2c2e34', [[0, 2.36], [0.32, 2.36], [0.3, 2.42], [0.13, 2.58], [0.05, 2.66], [0.07, 2.72], [0, 2.8]], 0, 0, 0, 18), spun('#4a4440', [[0, 1.75], [0.12, 1.76], [0.14, 1.98], [0.08, 2.16], [0, 2.18]], 0, 0, 0, 14),
]
export const placeFlame = (): P[] => [spun('#ffffff', [[0, 1.75], [0.15, 1.78], [0.19, 1.96], [0.12, 2.16], [0.04, 2.3], [0, 2.33]], 0, 0, 0, 16)]
/** A long table laid for guests who never came, and a wardrobe. */
export const longTable = (w: number, d: number): P[] => [plate('#74523a', 0, 0.8, 0, w, 0.1, d), ...both((s) => [-1, 1].map((k) => spun(beam, [[0, 0], [0.06, 0], [0.09, 0.1], [0.05, 0.2], [0.09, 0.5], [0.06, 0.62], [0.1, 0.75], [0, 0.75]], s * (w / 2 - 0.3), 0, k * (d / 2 - 0.22), 12))), plate('#e8ddc4', 0, 0.86, 0, w * 0.86, 0.015, d * 0.42),
  ...range(4).flatMap((i) => [-1, 1].map((k) => spun('#cfc9bb', [[0, 0], [0.09, 0], [0.16, 0.025], [0.15, 0.03], [0, 0.015]], (i - 1.5) * w / 4.6, 0.86, k * d * 0.33, 14))), ...both((s) => [spun('#c99a3f', [[0, 0], [0.09, 0], [0.09, 0.02], [0.025, 0.05], [0.025, 0.2], [0.05, 0.23], [0, 0.23]], s * w * 0.22, 0.86, 0, 12), spun('#efe6cf', [[0, 0.22], [0.03, 0.22], [0.03, 0.42], [0, 0.43]], s * w * 0.22, 0.86, 0, 8)])]
export const wardrobe = (w: number, h: number, d: number): P[] => [plate('#6a4a36', 0, h / 2, 0, w, h, d), plate('#54392a', 0, h + 0.05, 0, w + 0.14, 0.12, d + 0.12), plate('#54392a', 0, 0.08, 0, w + 0.06, 0.16, d + 0.06),
  ...both((s) => [plate('#7d5a42', s * w * 0.25, h * 0.52, d / 2 + 0.01, w * 0.42, h * 0.74, 0.04), pebble('#c99a3f', s * 0.06, h * 0.5, d / 2 + 0.05, 0.06, 0.06, 0.06)])]
/** A hedge nobody has trimmed for years, along x. */
export const wildHedge = (long: number, seed = 0): P[] => [bar('#38482f', range(5).map((i) => [(i / 4 - 0.5) * long, 0.38 + rand(seed + i) * 0.06, 0, 0.34 + rand(seed + i * 3) * 0.05, 0.36] as const), { sides: 12, square: 3, smooth: 2, ends: 0.4 }),
  ...range(Math.round(long * 4.4)).map((i) => pebble(['#4b5f38', '#5b6d3f', '#3f5233', '#6d7446'][i % 4], (rand(seed + i * 7) - 0.5) * long * 0.98, 0.5 + rand(seed + i * 5) * 0.3, (rand(seed + i * 11) - 0.5) * 0.66, 0.42, 0.28, 0.36))]
/** A bed edged with stones, its flowers gone wild, along x. */
export const flowerBed = (long: number, seed = 0): P[] => [pebble('#4a3a2e', 0, 0.06, 0, long * 0.98, 0.28, 0.98),
  ...range(Math.round(long * 2)).flatMap((i) => both((s) => [pebble(stone(seed + i), (i + 0.5) / Math.round(long * 2) * long - long / 2, 0.09, s * 0.5, 0.48, 0.24, 0.24)])), ...both((s) => [pebble(stone(seed), s * long / 2, 0.09, 0, 0.24, 0.24, 0.9)]),
  ...range(Math.round(long * 3)).flatMap((i) => { const x = (rand(seed + i * 3) - 0.5) * long * 0.9, z = (rand(seed + i * 7) - 0.5) * 0.7, h = 0.4 + rand(seed + i) * 0.3; return [bar('#5f7a42', [[x, 0.1, z, 0.016], [x + 0.03, h, z, 0.01]], { sides: 5 }), pebble(['#a5586a', '#c9a24e', '#8d7fa3', '#cdbf9f'][i % 4], x + 0.03, h + 0.03, z, 0.15, 0.1, 0.15), pebble('#55703c', x, h * 0.45, z, 0.26, 0.08, 0.12)] })]
/** The bulb of a lamp under the ceiling. */
export const bulb = (): P[] => [spun('#ffffff', [[0, 0], [0.13, 0.02], [0.16, 0.12], [0.1, 0.24], [0, 0.25]])]
/** Flat ground with its top at y = 0, in squares: the mist is wrong on a face that reaches far behind the eye. */
export const ground = (hex: string, x0: number, x1: number, z0: number, z1: number): P[] => {
  const nx = Math.ceil((x1 - x0) / 10), nz = Math.ceil((z1 - z0) / 10), x = (i: number) => x0 + (x1 - x0) * i / nx, z = (k: number) => z0 + (z1 - z0) * k / nz
  return [{ hex, shape: faces(range(nx).flatMap((i) => range(nz).map((k) => [[[x(i), 0, z(k)], [x(i + 1), 0, z(k)], [x(i + 1), 0, z(k + 1)], [x(i), 0, z(k + 1)]], [0, 1, 0]] as const))) }]
}
/** A tuft of three dry blades. */
export const tuft = (i: number): P[] => [bar(['#66753f', '#52623c', '#7d8450'][i % 3], [[0, 0, 0, 0.03, 0.012], [0.05, 0.16, 0, 0.024, 0.01], [(rand(i) - 0.5) * 0.3, 0.26 + rand(i * 2) * 0.2, 0.1, 0.004, 0.004]])]
