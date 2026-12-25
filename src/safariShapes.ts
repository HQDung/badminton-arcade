// The safari's plants, rocks, buildings and wheels in their real shapes. Everything stands on y = 0
// round x = z = 0. Plants are drawn by the hundred, so they keep to few corners. Pure numbers.
import { bar as tube, boulder, pebble as egg, plate, spun as turned } from './itemShapes'
import { shade, type Piece } from './peopleShapes'
import { placed, ringData, type Ring } from './roundShapes'
import type { FloraId } from './safariLand'
import type { Shape } from './safariParts'
import { sheetData } from './sceneryShapes'

const many = (n: number, make: (i: number) => Piece[]) => Array.from({ length: n }, (_, i) => make(i)).flat()
const both = (make: (side: 1 | -1) => Piece[]) => [...make(-1), ...make(1)]
const golden = 2.39996
const lift = (pieces: readonly Piece[], x: number, y: number, z: number, turn?: readonly [number, number, number]): Piece[] => pieces.map(({ hex, shape }) => ({ hex, shape: placed(shape, x, y, z, turn) }))

/** Pieces as one coloured shape of the stage. Pieces shorter than `least` metres are left out. */
export function toShape(pieces: readonly Piece[], least = 0): Shape {
  const out: Shape = { positions: [], normals: [], colors: [], indices: [] }
  const long = ({ shape: { positions: p } }: Piece) => Math.max(...[0, 1, 2].map((axis) => { let low = Infinity, high = -Infinity; for (let i = axis; i < p.length; i += 3) { low = Math.min(low, p[i]); high = Math.max(high, p[i]) } return high - low }))
  for (const { hex, shape } of least ? pieces.filter((piece) => long(piece) >= least) : pieces) {
    const base = out.positions.length / 3, [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    for (const v of shape.positions) out.positions.push(v)
    for (const v of shape.normals) out.normals.push(v)
    for (let i = 0; i < shape.positions.length; i += 3) out.colors.push(r, g, b, 1)
    for (const index of shape.indices) out.indices.push(base + index)
  }
  return out
}

// --- plants ----------------------------------------------------------------
/** Blades that bow outward from one root. */
const blades = (hexes: readonly string[], n: number, long: number, high: number, wide: number, y = 0, from = 0): Piece[] => many(n, (i) => {
  const a = from + i * golden, k = 0.75 + (i * 7 % 5) * 0.09, c = Math.cos(a), s = Math.sin(a), h = high * k, out = long * k
  return [tube(hexes[i % hexes.length], [[c * wide * 0.4, y - 0.04, s * wide * 0.4, wide * 0.5], [c * out * 0.42, y + h * 0.66, s * out * 0.42, wide * 0.42], [c * out, y + h, s * out, wide * 0.08]], { sides: 4, smooth: 1, ends: 0 })]
})
/** A leaf that arches and droops, folded along its rib. */
const frond = (hex: string, a: number, y: number, long: number, wide: number, rise: number, droop: number, steps = 4): Piece => ({ hex, shape: sheetData((u, v) => {
  const out = v * long, side = (u - 0.5) * wide * Math.sin(Math.min(1, 0.16 + v * 0.95) * Math.PI) ** 0.7, up = y + rise * Math.sin(v * Math.PI * 0.55) - droop * v * v - Math.abs(u - 0.5) * wide * 0.35
  return [Math.cos(a) * out - Math.sin(a) * side, up, Math.sin(a) * out + Math.cos(a) * side]
}, 2, steps, 0.015) })
/** A feathered palm leaf: a rib with leaflets hanging from both sides. */
const palmLeaf = (hex: string, a: number, y: number, long: number, wide: number, rise: number, droop: number): Piece[] => {
  const n = 6, at = (v: number) => [v * long, y + rise * Math.sin(v * 1.7) - droop * v * v] as const, c = Math.cos(a), s = Math.sin(a)
  return [tube(shade(hex, 0.8), [0, 0.35, 0.7, 1].map((v): Ring => { const [o, h] = at(v); return [c * o, h, s * o, 0.045 * (1.15 - v)] }), { sides: 4, smooth: 1, ends: 0 }),
    ...many(n, (i) => both((q) => { const v = 0.14 + i / n * 0.86, [o, h] = at(v), w = wide * Math.sin(Math.min(1, 0.25 + v * 0.8) * Math.PI) ** 0.6 * 0.5 + 0.1, tip = o + w * 0.75; return [tube(i % 2 ? hex : shade(hex, 1.1), [[c * o, h, s * o, 0.07, 0.018], [c * tip - s * q * w, h - w * 0.5, s * tip + c * q * w, 0.012, 0.008]], { sides: 4, smooth: 1, ends: 0 })] }))]
}
/** A tree crown: lobes round a core, the lower ones darker. */
const crown = (x: number, y: number, z: number, w: number, h: number, d: number, hexes: readonly string[], n: number, seed: number, sides = 10): Piece[] => [
  egg(hexes[0], x, y, z, w * 0.84, h * 0.9, d * 0.84, [0, seed, 0], sides + 1),
  ...many(n, (i) => { const a = i * golden + seed, t = (i + 0.5) / n, up = 0.42 - t * 0.6, r = Math.sqrt(1 - (1 - t) ** 2) * 0.36, k = 0.42 + (i * 3 % 4) * 0.035; return [egg(hexes[Math.min(hexes.length - 1, up > 0.12 ? 2 : up > -0.05 ? 1 : 0)], x + Math.cos(a) * r * w, y + up * h * 0.72, z + Math.sin(a) * r * d, w * k, h * (k + 0.12), d * k, [0, a, 0], sides)] }),
]
const trunk = (hex: string, points: readonly Ring[], sides = 7): Piece => tube(hex, points, { sides, smooth: 2, ends: 0.1 })
const roots = (hex: string, r: number, n = 4): Piece[] => many(n, (i) => { const a = i / n * Math.PI * 2 + 0.6; return [tube(hex, [[Math.cos(a) * r * 0.5, r * 1.1, Math.sin(a) * r * 0.5, r * 0.5], [Math.cos(a) * r * 2.1, -0.04, Math.sin(a) * r * 2.1, r * 0.22]], { sides: 5, smooth: 1, ends: 0 })] })
/** Rock in layers: each band is a rounded slab with a wandering outline. */
const layers = (bands: readonly (readonly [string, number, number, number, number, number])[], seed = 0): Piece[] => bands.map(([hex, y0, y1, w, d, x], i) => tube(hex, [[x, y0, 0, w * 0.46, d * 0.46], [x, y0 + (y1 - y0) * 0.25, 0, w * 0.5, d * 0.5], [x, y1 - (y1 - y0) * 0.2, 0, w * 0.5, d * 0.49], [x, y1, 0, w * 0.45, d * 0.45]].map(([a, b, c, e, f]) => [a + Math.sin(i * 2 + seed) * 0.03, b, c, e, f] as Ring), { sides: 16, square: 2.6 + i % 2 * 0.5, smooth: 1, ends: 0.12 }))
const spikes = (hex: string, x: number, z: number, y0: number, y1: number, r: number, n: number): Piece[] => many(n, (i) => { const a = i * golden, y = y0 + (y1 - y0) * (i + 0.5) / n; return [egg(hex, x + Math.cos(a) * r, y, z + Math.sin(a) * r, 0.05, 0.05, 0.05, undefined, 5)] })
const ribbed = (hex: string, points: readonly Ring[]): Piece[] => [tube(hex, points, { sides: 14, smooth: 2, ends: 0.9 }), ...many(5, (i) => { const a = i / 5 * Math.PI * 2; return [tube(shade(hex, 1.16), points.map(([x, y, z, r]): Ring => [x + Math.cos(a) * r * 0.97, y, z + Math.sin(a) * r * 0.97, 0.018]), { sides: 4, smooth: 2, ends: 0 })] })]
const blossom = (hex: string, x: number, y: number, z: number, r: number, heart = '#ffe9a0', stem = '#5fa83f'): Piece[] => [...(y ? [tube(stem, [[x * 0.6, 0, z * 0.6, 0.02], [x, y, z, 0.016]], { sides: 4, smooth: 1, ends: 0 })] : []), ...many(5, (i) => { const a = i / 5 * Math.PI * 2; return [egg(hex, x + Math.cos(a) * r * 0.62, y + 0.02, z + Math.sin(a) * r * 0.62, r * 0.95, 0.05, r * 0.62, [0, -a, 0.3], 6)] }), egg(heart, x, y + 0.045, z, r * 0.62, 0.07, r * 0.62, undefined, 6)]

export const floraPieces: Record<FloraId, () => Piece[]> = {
  acacia: () => [
    trunk('#6f4d31', [[0, -0.05, 0, 0.27], [0.04, 0.5, 0, 0.19], [-0.05, 1.7, 0.02, 0.15], [0.02, 2.5, 0, 0.13]]), ...roots('#6f4d31', 0.17),
    ...[[1.25, 3.72, 0.35], [-1.15, 3.8, 0.35], [0.25, 3.95, -0.85], [-0.2, 3.9, 0.95]].map(([x, y, z], i) => trunk('#6f4d31', [[0, 1.9 + i * 0.14, 0, 0.1], [x * 0.45, 2.9, z * 0.45, 0.075], [x, y, z, 0.045]], 5)),
    // A flat umbrella of foliage in two storeys.
    ...many(9, (i) => { const a = i * golden, r = i ? 0.55 + (i % 3) * 0.42 : 0; return [egg(['#7f9139', '#8f9f42', '#7f9139'][i % 3], Math.cos(a) * r * 1.15, 3.82 + (i % 2) * 0.1, Math.sin(a) * r, 1.75, 0.52, 1.5, [0, a, 0], 11)] }), ...many(5, (i) => { const a = i * golden + 1; return [egg(i % 2 ? '#9dac4c' : '#8f9f42', Math.cos(a) * 0.8 + 0.1, 4.14 + (i % 2) * 0.08, Math.sin(a) * 0.65, 1.4, 0.44, 1.2, [0, a, 0], 11)] }),
  ],
  co: () => blades(['#e8cb74', '#d2ab4e', '#c89d43'], 11, 0.4, 0.95, 0.055),
  ghe: () => [...boulder(1.55, 1.0, 1.25, '#8d8b86', 3), ...lift(boulder(0.85, 0.66, 0.76, '#a5a39d', 7), 0.74, 0, 0.42), ...lift(boulder(0.62, 0.46, 0.58, '#7b7974', 5), -0.72, 0, 0.42), ...lift(blades(['#c9a84a', '#b0963f'], 7, 0.3, 0.5, 0.05), 0.15, 0, 0.8)],
  lau: () => [...blades(['#5d8a3c', '#7ba34a'], 7, 0.42, 1.65, 0.06), ...[[0, 1.35, 0], [0.13, 1.18, 0.08], [-0.12, 1.5, 0.05]].flatMap(([x, y, z]) => [tube('#5d8a3c', [[x * 0.4, 0, z * 0.4, 0.02], [x, y + 0.35, z, 0.012]], { sides: 4, smooth: 1, ends: 0 }), egg('#7a4d2c', x, y, z, 0.1, 0.34, 0.1, undefined, 7)])],
  xrong: () => [
    ...ribbed('#4f8a4c', [[0, 0, 0, 0.23], [0, 0.5, 0, 0.27], [0, 1.7, 0, 0.26], [0, 2.4, 0, 0.19]]), ...ribbed('#5a9756', [[0.2, 1.2, 0, 0.14], [0.58, 1.2, 0, 0.16], [0.78, 1.42, 0, 0.165], [0.79, 2.12, 0, 0.13]]), ...ribbed('#5a9756', [[-0.2, 0.92, 0, 0.12], [-0.5, 0.93, 0, 0.14], [-0.65, 1.12, 0, 0.145], [-0.65, 1.64, 0, 0.11]]),
    ...spikes('#e8f0c8', 0, 0, 0.3, 2.3, 0.275, 14), ...lift(blossom('#f07f8f', 0, 0, 0, 0.17, '#ffe08a'), 0, 2.43, 0), ...lift(blossom('#f07f8f', 0, 0, 0, 0.11, '#ffe08a'), 0.79, 2.15, 0),
  ],
  da: () => [...layers([['#a8623a', -0.05, 0.72, 1.9, 1.5, 0], ['#e2b07c', 0.68, 1.03, 2.18, 1.78, 0], ['#bf7645', 1.0, 1.52, 2.0, 1.6, 0.05], ['#e8bd8b', 1.48, 1.8, 2.32, 1.86, 0], ['#b56c40', 1.77, 2.34, 1.62, 1.32, 0.15], ['#e2b07c', 2.31, 2.6, 1.82, 1.46, 0.1]]), ...lift(boulder(0.64, 0.42, 0.58, '#bf7645', 2), 1.35, 0, 0.7), ...lift(boulder(0.48, 0.34, 0.48, '#a8623a', 4), -1.2, 0, -0.75)],
  duoc: () => [
    trunk('#5c4633', [[0, 0.8, 0, 0.17], [0.04, 1.8, 0, 0.14], [0, 2.9, 0, 0.12]]), ...many(6, (i) => { const a = i / 6 * Math.PI * 2, r = 0.75 + (i % 2) * 0.2; return [tube('#5c4633', [[0, 1.25 - (i % 3) * 0.15, 0, 0.07], [Math.cos(a) * r * 0.7, 0.85, Math.sin(a) * r * 0.7, 0.055], [Math.cos(a) * r, -0.1, Math.sin(a) * r, 0.045]], { sides: 5, smooth: 2, ends: 0 })] }),
    ...crown(0, 3.35, 0, 2.6, 1.5, 2.4, ['#4c6e34', '#567a3a', '#5f8440'], 7, 0.3), ...crown(0.45, 4.05, 0.2, 1.5, 0.95, 1.5, ['#567a3a', '#5f8440', '#6d9448'], 4, 2),
  ],
  rung: () => [
    trunk('#5a3f2a', [[0, -0.05, 0, 0.42], [0, 0.7, 0, 0.28], [0.08, 3, 0, 0.23], [0, 5.4, 0, 0.18]], 8), ...roots('#5a3f2a', 0.28), trunk('#5a3f2a', [[0.04, 3.4, 0, 0.12], [1.2, 4.8, -0.6, 0.06]], 5), trunk('#5a3f2a', [[0.02, 3.8, 0, 0.12], [-1.1, 4.8, 0.7, 0.06]], 5),
    ...crown(0, 5.7, 0, 3.7, 2.1, 3.5, ['#2c662f', '#35722f', '#3b7d38'], 6, 1), ...crown(0.4, 7.05, 0.25, 2.5, 1.6, 2.4, ['#35722f', '#3b7d38', '#4c9245'], 5, 2.4), egg('#4c9245', -1.35, 5.05, 0.8, 1.7, 1.3, 1.6, undefined, 11), egg('#35722f', 1.45, 5.1, -0.8, 1.6, 1.2, 1.6, undefined, 11),
  ],
  duongxi: () => many(9, (i) => [frond(['#4f9a45', '#62ad52', '#74bb5e'][i % 3], i * golden, 0.03, 0.9 - (i > 5 ? 0.35 : 0), 0.3, 0.75 + (i > 5 ? 0.2 : 0), 0.5)]),
  tre: () => [
    ...[[0, 0, 6, 0, '#a4bd58'], [0.42, 0.3, 5.4, 0.3, '#8fae4a'], [-0.36, 0.38, 5, -0.4, '#a4bd58']].flatMap(([x, z, h, bend, hex]) => { const n = 7, hh = h as number, b = bend as number, at = (t: number) => (x as number) + b * t * t; return many(n, (i) => { const t0 = i / n, t1 = (i + 1) / n; return [tube(i % 2 ? hex as string : shade(hex as string, 0.92), [[at(t0), t0 * hh, z as number, 0.09 - t0 * 0.03], [at(t1), t1 * hh - 0.03, z as number, 0.082 - t1 * 0.03]], { sides: 6, smooth: 1, ends: 0.25 })] }) }),
    ...many(16, (i) => { const a = i * golden, y = 3.6 + (i % 8) * 0.31; return [frond(['#7fae4a', '#6d9c3d', '#8fbf55'][i % 3], a, y, 1.15 + (i % 3) * 0.15, 0.36, 0.25, 0.75, 3)] }),
  ],
  thong: () => [
    trunk('#5a4331', [[0, -0.05, 0, 0.26], [0, 0.4, 0, 0.18], [0, 1.6, 0, 0.13]]),
    ...([[1.05, 1.35, 1.5], [1.95, 1.02, 1.35], [2.85, 0.68, 1.3], [3.7, 0.38, 1.0]] as const).flatMap(([y, r, h], tier) => {
      const n = 12, cone = (hex: string, size: number, up: number, thick: number, reach: number): Piece => ({ hex, shape: sheetData((u, v) => { const a = -u * Math.PI * 2, wave = 1 + Math.cos(a * 6 + tier) * 0.09 * v, out = (0.075 + size * (v * reach) ** 0.9) * wave; return [Math.cos(a) * out, y + up + h * (1 - v * reach) ** 1.1 - Math.cos(a * 6 + tier) * 0.05 * v, Math.sin(a) * out] }, 20, 2, thick) })
      return [cone(shade('#3f6b58', 0.94 + tier * 0.05), r, 0, 0.06, 1), cone('#f7fafb', r * 1.02, 0.06, 0.08, 0.68)]
    }),
  ],
  bang: () => [[0, 0, 1.55, 0.62, 0.1], [0.52, 0.2, 2.3, 0.4, -0.16], [-0.5, 0.3, 1.0, 0.36, 0.22], [0.15, -0.45, 0.85, 0.34, 0]].flatMap(([x, z, h, r, tip], i) => [tube(i % 2 ? '#e4f6fa' : '#bfe6f0', [[x, -0.05, z, r], [x + tip * h * 0.4, h * 0.62, z, r * 0.8], [x + tip * h * 0.6, h, z, r * 0.12]], { sides: 6, smooth: 1, ends: 0 })]),
  tangda: () => [...boulder(2.05, 1.7, 1.75, '#867b6f', 6), ...lift(boulder(1.15, 1.0, 1.05, '#a1968a', 2), 0.4, 1.25, 0)],
  cau: () => [
    ...many(8, (i) => { const at = (t: number) => Math.sin(t * 1.5) * 0.25, t0 = i / 8, t1 = (i + 1) / 8; return [tube(i % 2 ? '#8a6a48' : '#94744f', [[at(t0), t0 * 5.1, 0, 0.19 - t0 * 0.07], [at(t1), t1 * 5.1, 0, 0.155 - t1 * 0.05]], { sides: 7, smooth: 1, ends: 0.1 })] }), egg('#a98a5e', 0.25, 5.15, 0, 0.36, 0.42, 0.36, undefined, 8), ...many(3, (i) => [egg('#b5803f', 0.25 + Math.cos(i * 2.1) * 0.2, 4.98, Math.sin(i * 2.1) * 0.2, 0.2, 0.23, 0.2, undefined, 7)]),
    ...lift(many(9, (i) => palmLeaf(['#5e9a3f', '#6dab49', '#7dbb57'][i % 3], i * golden, 5.22, 1.95 - (i > 6 ? 0.5 : 0), 0.75, 0.75 + (i > 6 ? 0.4 : 0), 1.5)), 0.25, 0, 0),
  ],
  mo: () => [
    trunk('#4a4336', [[0, -0.05, 0, 0.55], [0.03, 0.7, 0, 0.36], [-0.06, 2.6, 0, 0.3], [0.05, 4.9, 0, 0.2]], 8), ...roots('#4a4336', 0.36, 5), trunk('#4a4336', [[0, 2.9, 0, 0.17], [0.7, 3.8, 0.1, 0.12], [1.4, 4.6, 0.3, 0.07]], 6), ...[[0.32, 0.9, 0.12], [-0.3, 1.6, 0.14], [0.2, 2.1, -0.22], [-0.12, 1.1, -0.34]].map(([x, y, z]) => egg('#6f9a58', x, y, z, 0.42, 0.85, 0.4, undefined, 7)),
    ...crown(0, 5.15, 0, 3.5, 1.4, 3.1, ['#4f7f57', '#5a8a5f', '#649468'], 7, 0.8), egg('#649468', 1.45, 4.7, 0.3, 1.8, 1, 1.7, undefined, 11), ...crown(-0.5, 5.9, 0.2, 2, 1, 1.9, ['#649468', '#7fae7c', '#8fb587'], 4, 2),
    // Beards of moss.
    ...[[-1.3, 0.9, 4.75], [1.75, -0.35, 4.35], [0.5, 1.3, 4.6], [-1.0, -1.1, 4.7], [1.3, 0.9, 4.3]].map(([x, z, y]) => tube('#8fb587', [[x, y, z, 0.12, 0.05], [x + 0.03, y - 0.7, z, 0.08, 0.04], [x, y - 1.35, z, 0.015]], { sides: 5, smooth: 1, ends: 0 })),
  ],
  baobab: () => [
    trunk('#a5745a', [[0, -0.1, 0, 1.35, 1.3], [0, 0.5, 0, 1.12, 1.08], [0, 2.2, 0, 1.08, 1.02], [0, 3.8, 0, 0.74, 0.7], [0, 4.5, 0, 0.5, 0.48]], 14), ...many(6, (i) => { const a = i / 6 * Math.PI * 2; return [tube(shade('#a5745a', 0.94), [[Math.cos(a) * 1.35, -0.1, Math.sin(a) * 1.3, 0.3], [Math.cos(a) * 1.0, 0.9, Math.sin(a) * 0.95, 0.2], [Math.cos(a) * 0.8, 3, Math.sin(a) * 0.75, 0.08]], { sides: 6, smooth: 2, ends: 0 })] }),
    ...many(6, (i) => { const a = i / 6 * Math.PI * 2 + 0.3, r = 1.35 + (i % 2) * 0.35, y = 5.25 + (i % 3) * 0.22, x = Math.cos(a) * r, z = Math.sin(a) * r; return [tube('#a5745a', [[Math.cos(a) * 0.25, 4.1, Math.sin(a) * 0.25, 0.22], [x * 0.6, 4.7, z * 0.6, 0.14], [x, y, z, 0.05]], { sides: 6, smooth: 2, ends: 0 }), egg(['#7f9450', '#90a45a', '#869b54'][i % 3], x, y + 0.12, z, 1.3, 0.6, 1.2, [0, a, 0], 11), egg(['#90a45a', '#869b54', '#7f9450'][i % 3], x * 1.25, y + 0.28, z * 1.25, 0.8, 0.45, 0.8, undefined, 10)] }),
  ],
  hoa: () => [...blades(['#5fa83f', '#76bb4c'], 6, 0.34, 0.42, 0.06), ...blossom('#ff7fae', 0, 0.76, 0, 0.14), ...blossom('#ffffff', 0.34, 0.58, 0.18, 0.13, '#ffd34d'), ...blossom('#ffd34d', -0.3, 0.64, 0.24, 0.13, '#e8a13f'), ...blossom('#ff5d6c', 0.06, 0.54, -0.36, 0.13)],
  oaihuong: () => [...blades(['#7fa06a', '#6c935c'], 6, 0.3, 0.42, 0.045), ...[[0, 0.95, 0], [0.24, 0.8, 0.12], [-0.22, 0.84, 0.14], [0.05, 0.76, -0.26], [-0.18, 0.72, -0.2]].flatMap(([x, y, z], i) => [tube('#6c935c', [[x * 0.4, 0, z * 0.4, 0.016], [x, y, z, 0.012]], { sides: 4, smooth: 1, ends: 0 }), ...[0, 1, 2, 3].map((k) => egg((i + k) % 2 ? '#a77be6' : '#8a5fd3', x, y - 0.18 + k * 0.12, z, 0.14 - k * 0.022, 0.13, 0.14 - k * 0.022, undefined, 6))])],
  anhdao: () => [
    trunk('#6b4a3a', [[0, -0.05, 0, 0.26], [0.05, 0.5, 0, 0.18], [-0.05, 1.6, 0.02, 0.15], [0.02, 2.9, 0, 0.1]]), ...roots('#6b4a3a', 0.17), ...[[0.95, 3.1, 0.2], [-0.95, 3.2, -0.2], [0.1, 3.2, 0.9]].map(([x, y, z], i) => trunk('#6b4a3a', [[0, 1.6 + i * 0.2, 0, 0.09], [x * 0.5, 2.5, z * 0.5, 0.065], [x, y, z, 0.035]], 5)),
    ...crown(0, 3.5, 0, 3.1, 1.4, 2.8, ['#ff9dc0', '#ffb3cf', '#ffc9dd'], 8, 0.5), ...crown(0.4, 4.3, 0.2, 1.9, 1, 1.8, ['#ffb3cf', '#ffc9dd', '#ffdbe8'], 5, 2.2), ...many(5, (i) => { const a = i * golden; return [egg('#ffc9dd', Math.cos(a) * 1.2, 0.02, Math.sin(a) * 1.1, 0.13, 0.03, 0.09, [0, a, 0], 5)] }),
  ],
  bui: () => blades(['#c9b264', '#b39c50', '#d8c67c'], 12, 0.44, 0.58, 0.05),
  nam: () => [
    tube('#d9d2ee', [[0, -0.05, 0, 0.32], [0.03, 0.6, 0, 0.21], [-0.02, 1.7, 0, 0.18], [0, 2.5, 0, 0.24]], { sides: 10, smooth: 2, ends: 0 }), turned('#3fd8e6', [[0.22, 2.36], [0.95, 2.3], [1.03, 2.4], [0.94, 2.66], [0.6, 2.96], [0, 3.1]], 0, 0, 0, 16), turned('#d9d2ee', [[0, 2.42], [0.92, 2.33], [0.22, 2.36], [0, 2.36]], 0, 0, 0, 16), turned('#d9d2ee', [[0.18, 1.78], [0.34, 1.7], [0.36, 1.74], [0.18, 1.9]], 0, 0, 0, 12),
    ...many(7, (i) => { const a = i * golden, r = i ? 0.42 + (i % 3) * 0.13 : 0; return [egg('#8df3f2', Math.cos(a) * r, 3.09 - r * r * 0.46, Math.sin(a) * r, 0.26, 0.1, 0.26, [Math.sin(a) * r * 0.7, 0, -Math.cos(a) * r * 0.7], 7)] }),
    tube('#d9d2ee', [[0.9, -0.05, 0.4, 0.13], [0.9, 1.0, 0.4, 0.09]], { sides: 7, ends: 0 }), turned('#c069f0', [[0.09, 0.94], [0.44, 0.9], [0.47, 0.96], [0.36, 1.16], [0, 1.32]], 0.9, 0, 0.4, 12), ...many(4, (i) => [egg('#f2b7ff', 0.9 + Math.cos(i * 1.8) * 0.22 * (i ? 1 : 0), 1.3 - (i ? 0.1 : 0), 0.4 + Math.sin(i * 1.8) * 0.22 * (i ? 1 : 0), 0.14, 0.06, 0.14, undefined, 6)]),
  ],
  vo: () => [...many(5, (i) => { const a = i / 5 * Math.PI * 2; return [tube('#f39a7c', [[0, 0.08, 0, 0.09, 0.06], [Math.cos(a) * 0.17, 0.07, Math.sin(a) * 0.17, 0.065, 0.045], [Math.cos(a) * 0.33, 0.04, Math.sin(a) * 0.33, 0.02, 0.016]], { sides: 6, smooth: 1 })] }), ...many(4, (i) => { const a = 0.3 + (i - 1.5) * 0.42; return [tube(i % 2 ? '#fff1df' : '#f6dfc6', [[0.6, 0.03, 0.4, 0.02], [0.6 + Math.sin(a) * 0.1, 0.09, 0.4 + Math.cos(a) * 0.1, 0.034], [0.6 + Math.sin(a) * 0.2, 0.05, 0.4 + Math.cos(a) * 0.2, 0.024]], { sides: 5, smooth: 1 })] })],
  // Basalt stands in six-sided columns.
  bazan: () => [...[[0, 0, 2.2, 0.36], [0.55, 0.12, 1.6, 0.33], [-0.52, 0.22, 1.25, 0.33], [0.16, 0.6, 0.85, 0.3], [-0.2, -0.55, 1.75, 0.33], [0.9, -0.38, 0.95, 0.3], [-0.95, -0.2, 0.6, 0.28]].map(([x, z, h, r], i) => tube(['#3b3539', '#4a4247', '#322c30'][i % 3], [[x, -0.05, z, r], [x, h, z, r * 0.97]], { sides: 6, smooth: 1, ends: 0.12 })), tube('#ff7a3a', [[0.05, 0.05, 1.0, 0.06], [0.45, 0.07, 0.62, 0.09], [0.95, 0.05, 0.42, 0.05]], { sides: 6, smooth: 2 })],
  chay: () => [trunk('#2b2527', [[0, -0.05, 0, 0.26], [0.03, 0.6, 0, 0.16], [-0.05, 1.8, 0, 0.12], [0.06, 3.25, 0, 0.03]]), ...roots('#2b2527', 0.16), trunk('#2b2527', [[0, 1.9, 0, 0.09], [0.5, 2.5, 0, 0.06], [0.85, 3.05, 0.1, 0.015]], 5), trunk('#2b2527', [[0, 1.5, 0, 0.08], [-0.45, 2.05, 0.12, 0.05], [-0.7, 2.6, 0.2, 0.012]], 5), trunk('#2b2527', [[0.5, 2.5, 0, 0.04], [0.55, 2.95, -0.25, 0.012]], 4), egg('#ff8a45', 0.02, 0.4, 0.15, 0.13, 0.42, 0.09, undefined, 7), egg('#ff8a45', -0.09, 1.0, 0.08, 0.08, 0.26, 0.09, undefined, 6)],
}

// --- buildings ---------------------------------------------------------------
const wood = '#7a5233', straw = '#d9b25c', rope = '#d8c29a'
/** Thatch: courses of straw with ragged hems, wound rope and a tuft on top. `w` by `d` at the eaves. */
const thatch = (w: number, h: number, d: number, courses = 4): Piece[] => [
  ...many(courses, (i) => {
    const t0 = i / courses, t1 = Math.min(1, (i + 1.35) / courses), sides = 40
    return [{ hex: i % 2 ? straw : shade(straw, 0.93), shape: sheetData((u, v) => {
      const a = -u * Math.PI * 2, t = t0 + (t1 - t0) * (1 - v), c = Math.cos(a), s = Math.sin(a), k = (Math.abs(c) ** 4 + Math.abs(s) ** 4) ** (-0.25 + t * 0.25), rag = v === 1 ? Math.sin(a * 27) * 0.05 + Math.sin(a * 11) * 0.03 : 0, out = (1 - t) ** 0.9 + (1 - v) * 0.0 + v * 0.05
      return [c * k * out * w / 2, h * (t * 0.92 + 0.08 * t * t) + (v === 1 ? -0.06 : 0) + rag, s * k * out * d / 2]
    }, sides, 3, 0.09) }]
  }), turned(shade(straw, 0.86), [[0, h * 0.86], [w * 0.075, h * 0.87], [w * 0.05, h + 0.08], [w * 0.07, h + 0.24], [w * 0.03, h + 0.28], [0, h + 0.26]], 0, 0, 0, 12), { hex: rope, shape: placed(ringData(w * 0.056, 0.035, 14, 6), 0, h + 0.06, 0) },
]
/** A pole with its bark rings and a rope round it at `tie`. */
const log = (hex: string, a: readonly [number, number, number], b: readonly [number, number, number], r: number, r2 = r): Piece => tube(hex, [[...a, r], [(a[0] + b[0]) / 2 + r * 0.12, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, (r + r2) / 2 * 0.95], [...b, r2]], { sides: 10, ends: 0.25 })
const lash = (x: number, y: number, z: number, r: number, turn?: readonly [number, number, number]): Piece[] => [-1, 0, 1].map((i) => ({ hex: rope, shape: placed(ringData(r, 0.028, 14, 5), x + (turn?.[2] ? i * 0.05 : 0), y + (turn ? 0 : i * 0.05), z + (turn?.[0] ? i * 0.05 : 0), turn) }))
/** A look-out on stilts under a thatched roof; its ladder leans at -z. */
export const lookout = (): Piece[] => [
  ...both((x) => both((z) => [log(wood, [x * 1.78, -1.1, z * 1.78], [x * 1.66, 5.5, z * 1.66], 0.16, 0.12), ...lash(x * 1.7, 2.5, z * 1.7, 0.15), ...lash(x * 1.68, 3.5, z * 1.68, 0.14)])),
  ...many(11, (i) => [plate(['#a87447', '#b07c4e', '#9d6b40'][i % 3], (i - 5) * 0.382, 2.62, 0, 0.36, 0.09, 4.2)]), ...both((s) => [log(wood, [-2.1, 2.5, s * 1.6], [2.1, 2.5, s * 1.6], 0.09)]),
  ...[3.12, 3.5].flatMap((y) => [log('#c79358', [-1.75, y, 1.9], [1.75, y, 1.9], 0.065), ...both((s) => [log('#c79358', [s * 1.9, y, -1.75], [s * 1.9, y, 1.75], 0.065)])]), ...many(6, (i) => [log('#c79358', [(i - 2.5) * 0.6, 2.66, 1.9], [(i - 2.5) * 0.6, 3.5, 1.9], 0.035)]),
  ...both((s) => [log('#a87447', [s * 0.42, -0.1, -4.4], [s * 0.42, 3.1, -1.95], 0.07), log(wood, [s * 1.66, 4.9, -1.7], [s * 1.66, 4.9, 1.7], 0.09), log(wood, [-1.7, 4.95, s * 1.66], [1.7, 4.95, s * 1.66], 0.09)]), ...many(7, (i) => { const t = (i + 0.7) / 8; return [log('#c79358', [-0.42, t * 3.2 - 0.1, -4.4 + t * 2.45], [0.42, t * 3.2 - 0.1, -4.4 + t * 2.45], 0.045)] }),
  ...lift(thatch(6.4, 1.75, 6.4, 5), 0, 5.3, 0),
]
/** A paw: a pad and four toes, flat against +x, `s` metres wide. */
const paw = (hex: string, x: number, y: number, z: number, s: number): Piece[] => [
  egg(hex, x, y - s * 0.12, z, 0.08, s * 0.62, s * 0.8, undefined, 14), ...[-1, 1].map((q) => egg(hex, x, y - s * 0.28, z + q * s * 0.2, 0.08, s * 0.36, s * 0.4, undefined, 10)), ...[[-0.44, 0.24], [-0.16, 0.48], [0.16, 0.48], [0.44, 0.24]].map(([a, b]) => egg(hex, x, y + b * s, z + a * s, 0.08, s * 0.36, s * 0.25, [-a * 0.5, 0, 0], 10)),
]
/** The gate over the road, which runs along x: two tree trunks on rock, a carved beam and a paw on a shield, facing +x. */
export const safariGate = (): Piece[] => [
  ...both((s) => [
    ...lift(boulder(2.2, 1.5, 2.2, '#8d8378', s > 0 ? 3 : 8), 0, -0.1, s * 5.4), ...lift(boulder(0.9, 0.7, 0.9, '#9c9287', 5), 1.05, -0.05, s * 5.9), tube(wood, [[0, 0.6, s * 5.4, 0.56], [0.04, 2, s * 5.4, 0.45], [-0.03, 4.4, s * 5.4, 0.4], [0, 7.2, s * 5.4, 0.42]], { sides: 16, smooth: 3, ends: 0.1 }), ...many(5, (i) => { const a = i / 5 * Math.PI * 2; return [tube(shade(wood, 0.86), [[Math.cos(a) * 0.53, 1.1, s * 5.4 + Math.sin(a) * 0.53, 0.05], [Math.cos(a + 0.2) * 0.43, 3.6, s * 5.4 + Math.sin(a + 0.2) * 0.43, 0.045], [Math.cos(a) * 0.4, 5.6, s * 5.4 + Math.sin(a) * 0.4, 0.035]], { sides: 5, smooth: 2 })] }), ...lash(0, 5.75, s * 5.4, 0.45), ...lash(0, 6.75, s * 5.4, 0.45),
    // Tusks curving toward the road.
    tube('#f6efdc', [[0.12, 5.0, s * 5.0, 0.2], [0.24, 4.75, s * 4.3, 0.17], [0.3, 4.9, s * 3.5, 0.12], [0.3, 5.45, s * 2.95, 0.03]], { sides: 12, smooth: 3 }), ...lift(thatch(3.0, 1.2, 3.0, 4), 0, 7.0, s * 5.4),
  ]),
  tube(wood, [[0, 6.2, -6.4, 0.34, 0.38], [0.02, 6.24, 0, 0.36, 0.4], [0, 6.2, 6.4, 0.34, 0.38]], { sides: 14, smooth: 2, ends: 0.3 }), ...both((s) => [{ hex: '#c08a55', shape: placed(ringData(0.2, 0.03, 18), 0, 6.2, s * 6.5, [Math.PI / 2, 0, 0]) }]),
  // The shield: two rounded boards and the paw.
  tube('#c4512d', [[0.4, 6.2, -3.85, 0.09, 0.62], [0.4, 6.2, -3.3, 0.09, 0.78], [0.4, 6.2, 3.3, 0.09, 0.78], [0.4, 6.2, 3.85, 0.09, 0.62]], { sides: 16, square: 4, smooth: 2, ends: 0.4 }), tube('#ffe9bf', [[0.48, 6.2, -3.6, 0.07, 0.46], [0.48, 6.2, -3.1, 0.07, 0.6], [0.48, 6.2, 3.1, 0.07, 0.6], [0.48, 6.2, 3.6, 0.07, 0.46]], { sides: 16, square: 4, smooth: 2, ends: 0.4 }), ...paw('#c4512d', 0.57, 6.14, 0, 0.84), ...both((s) => paw('#e0a552', 0.57, 6.18 - s * 0.08, s * 2.1, 0.42)),
]
/** The ticket booth of round logs, its counter at +z, a thatched roof and a paw over it. */
export const ticketBooth = (): Piece[] => {
  const red = '#c4512d', cream = '#ffe9bf'
  return [
    ...many(7, (i) => { const y = 0.16 + i * 0.3, hex = i % 2 ? red : shade(red, 0.93); return both((s) => [tube(hex, [[-2.12, y, s * 1.42, 0.16], [2.12, y, s * 1.42, 0.16]], { sides: 10, ends: 0.3 }), tube(hex, [[s * 1.92, y, -1.6, 0.16], [s * 1.92, y, 1.6, 0.16]], { sides: 10, ends: 0.3 })]) }), plate(red, 0, 1.1, 0, 3.8, 2.1, 2.8), plate(cream, 0, 2.7, 0, 3.76, 1.1, 2.76), plate('#2b2117', -0.3, 2.72, 1.36, 2.4, 0.86, 0.08),
    ...both((s) => [log(wood, [-0.3 + s * 1.27, 2.2, 1.42], [-0.3 + s * 1.27, 3.25, 1.42], 0.07), ...both((t) => [log(wood, [s * 1.88, 2.1, t * 1.4], [s * 1.88, 3.5, t * 1.4], 0.12)])]), log(wood, [-1.65, 3.2, 1.42], [1.05, 3.2, 1.42], 0.07), tube(cream, [[-1.75, 2.13, 1.7, 0.36, 0.055], [1.75, 2.13, 1.7, 0.36, 0.055]], { sides: 18, square: 6, ends: 0.2 }), ...both((s) => [tube(wood, [[s * 1.3, 1.55, 1.56, 0.05], [s * 1.3, 1.8, 1.8, 0.05], [s * 1.3, 2.08, 1.92, 0.05]], { sides: 7, smooth: 3 })]),
    // A brass bell and a pile of tickets on the counter, somebody's hat behind it.
    turned('#e8b23f', [[0, 2.19], [0.1, 2.19], [0.09, 2.24], [0.05, 2.3], [0, 2.32]], -1.2, 0, 1.8, 14), ...[0, 1, 2].map((i) => plate(['#fff6ea', '#e0a552', '#fff6ea'][i], 0.75, 2.2 + i * 0.022, 1.8, 0.34, 0.02, 0.18, [0, i * 0.15, 0])), turned('#e0a552', [[0, 2.42], [0.34, 2.4], [0.35, 2.43], [0.18, 2.47], [0.16, 2.62], [0, 2.67]], 0.4, 0, 1.15, 18),
    ...lift(thatch(6.0, 1.6, 5.2, 5), 0, 3.3, 0), ...both((s) => [log(wood, [s * 0.9, 3.6, 1.75], [s * 0.9, 5.0, 1.55], 0.06)]),
    ...lift([tube(cream, [[0, 0, -1.25, 0.09, 0.32], [0, 0, -0.95, 0.09, 0.44], [0, 0, 0.95, 0.09, 0.44], [0, 0, 1.25, 0.09, 0.32]], { sides: 16, square: 4, smooth: 2, ends: 0.4 }), ...paw(red, 0.1, -0.05, 0, 0.56)], 0, 5.2, 1.6, [0, -Math.PI / 2, 0]),
  ]
}
/** The lions' rock: worn slabs, the top one jutting out over the plain toward +x. */
export const lionRockPieces = (): Piece[] => [
  tube('#a08a70', [[0, -0.6, 0, 4.3, 3.3], [0.1, 0.9, 0.1, 4.1, 3.1], [-0.1, 2.2, 0, 3.7, 2.8], [-0.3, 2.95, 0, 3.0, 2.2]], { sides: 26, square: 2.5, smooth: 2, ends: 0.2 }), tube('#b39c80', [[-1, 2.5, 0.4, 2.7, 2.2], [-0.9, 3.4, 0.35, 2.55, 2.0], [-0.8, 4.25, 0.3, 2.1, 1.6]], { sides: 22, square: 2.6, smooth: 2, ends: 0.2 }),
  tube('#c4ad90', [[-1.7, 4.35, 0, 0.9, 0.3], [-0.6, 4.55, 0, 1.5, 0.42], [2, 4.68, 0, 1.45, 0.36], [4.2, 4.9, 0, 1.0, 0.24], [5.1, 5.02, 0, 0.4, 0.12]], { sides: 22, square: 2.6, smooth: 3, ends: 0.4 }), ...lift(boulder(2.6, 1.7, 2.2, '#a08a70', 4), 3.6, -0.3, 2.4), ...lift(boulder(2.0, 1.3, 1.8, '#b39c80', 9), -3.7, -0.3, 2.3), ...lift(boulder(1.5, 1.0, 1.4, '#c4ad90', 2), 3.9, -0.3, -2.1),
]
/** A length of the landing's rail along x, its post at the -x end. */
export const logRail = (long: number): Piece[] => [
  log('#c79358', [-long / 2 - 0.06, 1.05, 0], [long / 2 + 0.06, 1.05, 0], 0.085), log('#c79358', [-long / 2 - 0.06, 0.6, 0], [long / 2 + 0.06, 0.6, 0], 0.06), log(wood, [-long / 2 + 0.16, -0.15, 0], [-long / 2 + 0.16, 1.22, 0], 0.15, 0.13), ...lash(-long / 2 + 0.16, 1.02, 0, 0.145),
]
/** The barrier, lying along +z from its hinge. */
export const boomPieces = (): Piece[] => [
  ...many(7, (i) => [tube(i % 2 ? '#fff3dc' : '#c4512d', [[0, 0, i * 0.84, 0.09 - i * 0.004], [0, 0, (i + 1) * 0.84, 0.086 - i * 0.004]], { sides: 12, ends: 0 })]), egg('#c4512d', 0, 0, 5.9, 0.16, 0.16, 0.12), tube('#6f4c32', [[0, 0, -0.78, 0.2, 0.24], [0, 0, -0.2, 0.2, 0.24]], { sides: 14, square: 4, ends: 0.25 }), { hex: '#8d9aa8', shape: placed(ringData(0.1, 0.03, 14), 0, 0, 0, [0, 0, Math.PI / 2]) },
]
export const boomPost = (): Piece[] => [turned('#6f4c32', [[0, -0.15], [0.24, -0.15], [0.22, 0.1], [0.17, 0.18], [0.16, 1.12], [0.2, 1.17], [0.19, 1.25], [0.08, 1.33], [0, 1.34]], 0, 0, 0, 14)]
export const cloudPieces = (x: number, y: number, z: number, w: number, h: number, d: number, seed: number): Piece[] => many(6, (i) => { const t = (i - 2.5) / 3, k = 1 - t * t * 0.55; return [egg('#ffffff', x + t * w * 0.42, y + (i % 2 ? 0.25 : -0.1) * h + Math.sin(seed + i) * h * 0.1, z + Math.sin(i * 2.3 + seed) * d * 0.2, w * 0.4 * k, h * 1.5 * k, d * 0.62 * k, undefined, 12)] })

/** A wheel with a treaded tyre, a rim and spokes, turning round x; `r` to the tread. */
export const wheelPieces = (r: number, wide = 0.34): Piece[] => {
  const h = wide / 2, flat = (pieces: Piece[]) => lift(pieces, 0, 0, 0, [0, 0, Math.PI / 2])
  return flat([
    turned('#2b2624', [[r * 0.58, -h * 0.9], [r * 0.76, -h], [r * 0.92, -h * 0.86], [r * 0.97, -h * 0.5], [r * 0.97, h * 0.5], [r * 0.92, h * 0.86], [r * 0.76, h], [r * 0.58, h * 0.9], [r * 0.56, 0], [r * 0.58, -h * 0.9]], 0, 0, 0, 24),
    ...many(16, (i) => { const a = i / 16 * Math.PI * 2; return both((s) => [plate('#38312e', Math.cos(a + s * 0.09) * r * 0.955, s * h * 0.42, Math.sin(a + s * 0.09) * r * 0.955, r * 0.09, h * 0.78, r * 0.17, [0, -(a + s * 0.09), 0])]) }),
    ...both((s) => [{ hex: '#cfc4b2', shape: placed(ringData(r * 0.55, r * 0.05, 24, 6), 0, s * h * 0.72, 0) }, ...many(6, (i) => { const a = i / 6 * Math.PI * 2; return [tube('#cfc4b2', [[Math.cos(a) * r * 0.12, s * h * 0.62, Math.sin(a) * r * 0.12, r * 0.075, r * 0.05], [Math.cos(a) * r * 0.54, s * h * 0.66, Math.sin(a) * r * 0.54, r * 0.055, r * 0.045]], { sides: 6, ends: 0 })] }), egg('#cfc4b2', 0, s * h * 0.62, 0, r * 0.38, h * 0.5, r * 0.38, undefined, 12), egg('#8d8378', 0, s * h * 0.84, 0, r * 0.16, h * 0.18, r * 0.16, undefined, 8)]), turned('#5a534d', [[0, -h * 0.4], [r * 0.56, -h * 0.4], [r * 0.56, h * 0.4], [0, h * 0.4]], 0, 0, 0, 18),
  ])
}
