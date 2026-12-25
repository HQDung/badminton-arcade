// The plaza, the fishing wharf and the village across the water: every stall, rail, lamp and house
// in its real shape. Everything stands on y = 0 round x = z = 0. Pure numbers.
import { bar as tube, pebble as egg, plate, spun as turned } from './itemShapes'
import { shade, type Piece } from './peopleShapes'
import { drumData, placed, ringData, type Ring } from './roundShapes'
import { sheetData } from './sceneryShapes'

const both = (make: (side: 1 | -1) => Piece[]) => [...make(-1), ...make(1)]
const count = (n: number, make: (i: number) => Piece[]) => Array.from({ length: n }, (_, i) => make(i)).flat()
const sheet = (hex: string, at: Parameters<typeof sheetData>[0], across: number, along: number, thick?: number): Piece => ({ hex, shape: sheetData(at, across, along, thick) })
const lift = (pieces: readonly Piece[], x: number, y: number, z: number, turn?: readonly [number, number, number]): Piece[] => pieces.map(({ hex, shape }) => ({ hex, shape: placed(shape, x, y, z, turn) }))
/** A board from a to b along x, `h` high and `d` deep, its edges rounded by hand. */
const board = (hex: string, w: number, h: number, d: number, x: number, y: number, z: number): Piece =>
  tube(hex, [[x - w / 2, y, z, d / 2, h / 2], [x + w / 2, y, z, d / 2, h / 2]], { sides: 12, square: 5, ends: 0.12 })
/** A round pole between two points. */
const pole = (hex: string, a: readonly [number, number, number], b: readonly [number, number, number], r: number, r2 = r, sides = 9): Piece => tube(hex, [[...a, r], [...b, r2]], { sides, ends: 0.3 })

/** A striped awning of cloth, `w` wide: it hangs from (y, z) down to (y - drop, z + deep) with a scalloped edge. */
export const awning = (w: number, y: number, z: number, deep: number, drop: number, stripes: readonly [string, string], n: number, edge = 0.2): Piece[] => count(n, (i) => {
  const hex = stripes[i % 2], from = -w / 2 + i * w / n, wide = w / n
  // The cloth sags a little between its bars, and each stripe ends in a round tongue.
  const at = (u: number, v: number) => {
    const x = from + u * wide, run = Math.min(1, v / 0.8), hang = Math.max(0, (v - 0.8) / 0.2)
    return [x, y - drop * run - Math.sin(run * Math.PI) * 0.05 - hang * edge * (0.45 + 0.55 * Math.sin(u * Math.PI)), z + deep * run + hang * 0.015] as const
  }
  return [sheet(hex, at, 6, 10, 0.022)]
})

const fruit = (kind: number, x: number, y: number, z: number): Piece[] => {
  const hex = ['#f28c38', '#d9483b', '#8bc34a', '#ffd166'][kind]
  return count(7, (i) => {
    const top = i === 6, a = i * Math.PI / 3 + kind, r = top ? 0 : 0.085, at = [x + Math.cos(a) * r, y + (top ? 0.13 : 0.06), z + Math.sin(a) * r] as const
    return [kind === 3 ? egg(hex, ...at, 0.075, 0.075, 0.14, [0, a, 0], 9) : egg(i % 3 ? hex : shade(hex, 1.1), ...at, 0.11, 0.1, 0.11, undefined, 9), ...(top ? [pole('#5d4029', [at[0], at[1] + 0.04, at[2]], [at[0] + 0.012, at[1] + 0.08, at[2]], 0.008, 0.006, 5)] : [])]
  })
}
/** A market cart with a planked counter, spoked wheels, crates of fruit and a striped awning. Customers stand at -z. */
export const marketCart = (canopy: string, wood = '#9a6440', top = '#b77a4c', dark = '#6b4a32', cream = '#f6efe2'): Piece[] => [
  ...count(4, (i) => [board(i % 2 ? wood : shade(wood, 1.07), 1.94, 0.18, 0.05, 0, 0.36 + i * 0.185, -0.46), board(i % 2 ? shade(wood, 0.94) : wood, 1.94, 0.18, 0.05, 0, 0.36 + i * 0.185, 0.46)]),
  ...both((s) => [plate(wood, s * 0.96, 0.63, 0, 0.05, 0.74, 0.92), ...both((t) => [pole(dark, [s * 1.05, 0, t * 0.5], [s * 1.05, t > 0 ? 2.46 : 2.18, t * 0.5], 0.045, 0.038), turned(dark, [[0, 0], [0.075, 0], [0.07, 0.06], [0, 0.07]], s * 1.05, 0, t * 0.5, 10)])]),
  tube(top, [[-1.2, 1.04, 0, 0.6, 0.042], [1.2, 1.04, 0, 0.6, 0.042]], { sides: 24, square: 9, ends: 0.15 }), tube(shade(top, 0.8), [[-1.12, 0.985, 0, 0.55, 0.02], [1.12, 0.985, 0, 0.55, 0.02]], { sides: 16, square: 8, ends: 0.1 }),
  // The front: two wheels and a carved rail.
  ...both((s) => [{ hex: dark, shape: placed(ringData(0.29, 0.03, 26), s * 0.52, 0.33, -0.53, [Math.PI / 2, 0, 0]) }, egg(canopy, s * 0.52, 0.33, -0.54, 0.13, 0.13, 0.08, undefined, 12),
    ...count(8, (i) => { const a = i * Math.PI / 4; return [pole(shade(top, 1.1), [s * 0.52, 0.33, -0.53], [s * 0.52 + Math.cos(a) * 0.28, 0.33 + Math.sin(a) * 0.28, -0.53], 0.016, 0.013, 6)] })]),
  pole(dark, [-1.05, 2.18, -0.5], [1.05, 2.18, -0.5], 0.03), pole(dark, [-1.05, 2.44, 0.5], [1.05, 2.44, 0.5], 0.03),
  ...lift(awning(2.6, 2.52, -0.62, 1.55, 0.36, [canopy, cream], 7, 0.24), 0, 0, 0, [0, Math.PI, 0]),
  // Four slatted trays of fruit, a paper bag, and scales hanging from the bar.
  ...[-0.76, -0.27, 0.22, 0.71].flatMap((x, i) => [plate(shade(top, 1.12), x, 1.1, -0.2, 0.42, 0.03, 0.38), ...both((s) => [board(shade(top, 1.18), 0.42, 0.07, 0.025, x, 1.13, -0.2 + s * 0.19), plate(shade(top, 1.05), x + s * 0.205, 1.13, -0.2, 0.025, 0.07, 0.38)]), ...fruit(i, x, 1.11, -0.2)]),
  ...[[0.62, 0.3], [0.8, 0.32], [-0.8, 0.3]].flatMap(([x, z], i) => [tube(i === 1 ? '#d8b98a' : cream, [[x, 1.08, z, 0.07, 0.05], [x, 1.22, z, 0.075, 0.055], [x, 1.32, z, 0.08, 0.04]], { sides: 14, square: 4, ends: 0.05 }), tube(shade(cream, 0.88), [[x, 1.315, z, 0.066, 0.028], [x, 1.325, z, 0.066, 0.028]], { sides: 12, square: 4, ends: 0 })]),
  pole('#3d322c', [0.55, 2.18, -0.5], [0.55, 1.86, -0.5], 0.008, 0.008, 5), { hex: '#e8b23f', shape: placed(drumData(0.17, 0.05, 0.17, 20), 0.55, 1.8, -0.5, [Math.PI / 2, 0, 0]) }, { hex: cream, shape: placed(drumData(0.135, 0.055, 0.135, 20), 0.55, 1.8, -0.505, [Math.PI / 2, 0, 0]) },
  ...count(3, (i) => { const a = i * Math.PI * 2 / 3; return [pole('#3d322c', [0.55, 1.72, -0.5], [0.55 + Math.cos(a) * 0.12, 1.55, -0.5 + Math.sin(a) * 0.12], 0.005, 0.005, 4)] }), turned('#b9c2c4', [[0, 0], [0.09, 0.005], [0.135, 0.04], [0.125, 0.045], [0.08, 0.015], [0, 0.012]], 0.55, 1.51, -0.5, 20),
]

/** A racket standing on its butt, 1.16 high: a strung oval head, a shaft and a wrapped grip. */
export const racketOnEnd = (hex: string, strings = '#f4e7c8', grip = '#f4e7c8'): Piece[] => {
  const cy = 0.96, a = 0.135, b = 0.185
  const across = (v: number) => a * Math.sqrt(Math.max(0, 1 - (v / b) ** 2)), up = (v: number) => b * Math.sqrt(Math.max(0, 1 - (v / a) ** 2))
  return [
    tube(hex, Array.from({ length: 25 }, (_, i): Ring => { const t = i / 24 * Math.PI * 2 - Math.PI / 2; return [Math.cos(t) * a, cy + Math.sin(t) * b, 0, 0.013, 0.017] }), { sides: 8, smooth: 1, ends: 0 }),
    ...[-4, -3, -2, -1, 0, 1, 2, 3, 4].map((i) => pole(strings, [i * 0.027, cy - up(i * 0.027), 0], [i * 0.027, cy + up(i * 0.027), 0], 0.0028, 0.0028, 4)), ...[-5, -4, -3, -2, -1, 0, 1, 2, 3, 4, 5].map((i) => pole(strings, [-across(i * 0.03), cy + i * 0.03, 0.003], [across(i * 0.03), cy + i * 0.03, 0.003], 0.0028, 0.0028, 4)),
    pole(hex, [0, 0.3, 0], [0, cy - b, 0], 0.01, 0.009, 8), tube(hex, [[0, cy - b - 0.05, 0, 0.01], [0, cy - b, 0, 0.03, 0.012], [0, cy - b + 0.012, 0, 0.045, 0.012]], { sides: 10, smooth: 3 }),
    turned(grip, [[0, 0], [0.026, 0], [0.028, 0.012], [0.021, 0.035], [0.0195, 0.27], [0.014, 0.3], [0, 0.31]], 0, 0, 0, 12), ...count(6, (i) => [tube(shade(grip, 0.84), [[-0.02, 0.05 + i * 0.038, 0.004, 0.003], [0, 0.057 + i * 0.038, 0.021, 0.003], [0.02, 0.064 + i * 0.038, 0.004, 0.003]], { sides: 4, smooth: 3 })]),
  ]
}
/** An A-frame chalk board with a shuttle drawn on it, facing -z. */
export const chalkBoard = (wood = '#6b4a32', slate = '#24453a', chalk = '#f6efe2'): Piece[] => {
  const face = [
    plate(slate, 0, 0.47, 0, 0.48, 0.54, 0.02), ...both((s) => [tube(wood, [[s * 0.25, 0, 0, 0.026, 0.02], [s * 0.25, 0.8, 0, 0.026, 0.02]], { sides: 10, square: 4, ends: 0.3 })]), ...[0.19, 0.76].map((y) => board(wood, 0.5, 0.05, 0.04, 0, y, 0)),
    // The drawing: a cork and five feathers, and a chalk ledge below.
    egg(chalk, 0, 0.31, -0.014, 0.1, 0.085, 0.016, undefined, 12), ...[-2, -1, 0, 1, 2].map((i) => tube(chalk, [[i * 0.018, 0.36, -0.016, 0.009, 0.005], [i * 0.046, 0.48, -0.016, 0.02, 0.005], [i * 0.062, 0.58 - Math.abs(i) * 0.015, -0.016, 0.013, 0.005]], { sides: 8, smooth: 3 })), tube(chalk, [[-0.05, 0.43, -0.018, 0.005], [0, 0.42, -0.02, 0.005], [0.05, 0.43, -0.018, 0.005]], { sides: 5, smooth: 3 }),
    board(wood, 0.42, 0.018, 0.05, 0, 0.225, -0.03), pole('#ffe08a', [-0.13, 0.243, -0.035], [-0.07, 0.243, -0.03], 0.008, 0.008, 6), pole('#f2a7c3', [0.02, 0.243, -0.03], [0.08, 0.243, -0.037], 0.008, 0.008, 6),
  ]
  return [...lift(face, 0, 0, -0.16, [0.2, 0, 0]), ...lift([...both((s) => [tube(wood, [[s * 0.25, 0, 0, 0.024, 0.018], [s * 0.25, 0.8, 0, 0.024, 0.018]], { sides: 10, square: 4, ends: 0.3 })]), board(wood, 0.5, 0.045, 0.035, 0, 0.3, 0)], 0, 0, 0.16, [-0.2, 0, 0]), pole('#a99a80', [-0.22, 0.24, -0.1], [-0.22, 0.22, 0.12], 0.006, 0.006, 5)]
}
/** The sign of the juice cart: a round board on a post with a glass of orange juice, facing -z. */
export const juiceSign = (wood = '#6b4a32', cream = '#f6efe2'): Piece[] => [
  turned(wood, [[0, 0], [0.14, 0], [0.13, 0.05], [0.05, 0.09], [0.036, 0.16], [0.034, 1.06], [0, 1.06]], 0, 0, 0, 14), { hex: wood, shape: placed(drumData(0.58, 0.06, 0.58, 36), 0, 1.31, 0, [Math.PI / 2, 0, 0]) }, { hex: cream, shape: placed(drumData(0.5, 0.075, 0.5, 34), 0, 1.31, 0, [Math.PI / 2, 0, 0]) },
  ...lift([turned('#ff9a3c', [[0, 0], [0.064, 0], [0.082, 0.17], [0, 0.17]], 0, 0, 0, 18), turned('#e8f4f2', [[0.068, -0.012], [0.072, 0], [0.094, 0.21], [0.086, 0.212], [0.082, 0.175]], 0, 0, 0, 18), pole('#d9483b', [0.01, 0.1, 0], [0.075, 0.33, -0.01], 0.009, 0.009, 7), { hex: '#f28c38', shape: placed(ringData(0.045, 0.012, 16, 6), -0.085, 0.2, -0.02, [Math.PI / 2, 0, 0]) }, egg('#ffd98a', -0.085, 0.2, -0.02, 0.075, 0.075, 0.015, undefined, 12)], 0, 1.18, -0.05),
]
/** A trimmed hedge: a long rounded body with leaves breaking its outline. */
export const hedge = (w: number, h: number, d: number, dark = '#2d522a', mid = '#4c7a38', light = '#78a349'): Piece[] => {
  const n = Math.max(2, Math.round(w / 0.17)), rows = Math.max(2, Math.round(d / 0.16))
  return [
    tube(dark, [[-w / 2, h * 0.47, 0, d / 2, h * 0.46], [-w / 6, h * 0.48, 0, d * 0.52, h * 0.47], [w / 6, h * 0.47, 0, d * 0.5, h * 0.46], [w / 2, h * 0.47, 0, d / 2, h * 0.46]], { sides: 18, square: 4, smooth: 2, ends: 0.35 }),
    ...count(n, (i) => count(rows, (k) => {
      const seed = i * 7 + k * 13, x = ((i + 0.5 + Math.sin(seed) * 0.22) / n - 0.5) * w * 0.98, z = ((k + 0.5) / rows - 0.5) * d * 0.86, r = 0.19 + (seed % 5) * 0.012
      return [egg((i + k) % 3 ? mid : light, x, h * 0.92 + Math.cos(seed) * 0.014, z, r * 1.15, 0.09, r, [Math.sin(seed) * 0.25, seed, Math.cos(seed * 2) * 0.2], 7)]
    })), ...both((s) => count(n, (i) => { const seed = i * 5 + (s > 0 ? 3 : 0); return [egg(i % 2 ? mid : shade(dark, 1.16), ((i + 0.5) / n - 0.5) * w, h * (0.42 + (seed % 4) * 0.09), s * d * 0.49, 0.2, 0.19, 0.075, [0, 0, seed], 7)] })),
  ]
}
/** A cafe chair with a round cushion on one turned foot and a curved back at +z. */
export const cafeChair = (cushion = '#6aa6b0', iron = '#192c3a'): Piece[] => [
  turned(iron, [[0, 0], [0.19, 0], [0.18, 0.025], [0.05, 0.05], [0.032, 0.1], [0.03, 0.36], [0.09, 0.4], [0, 0.4]], 0, 0, 0, 18), turned(iron, [[0, 0.385], [0.23, 0.385], [0.24, 0.405], [0, 0.41]], 0, 0, 0, 22), turned(cushion, [[0, 0.4], [0.225, 0.4], [0.25, 0.425], [0.24, 0.455], [0.17, 0.475], [0, 0.468]], 0, 0, 0, 22), { hex: shade(cushion, 0.82), shape: placed(ringData(0.244, 0.008, 24, 5), 0, 0.43, 0) },
  ...both((s) => [tube(iron, [[s * 0.15, 0.4, 0.17, 0.014], [s * 0.17, 0.62, 0.235, 0.013], [s * 0.16, 0.8, 0.26, 0.012]], { sides: 7 })]), tube(cushion, [[-0.215, 0.76, 0.19, 0.022, 0.05], [-0.13, 0.77, 0.255, 0.024, 0.062], [0, 0.775, 0.275, 0.024, 0.066], [0.13, 0.77, 0.255, 0.024, 0.062], [0.215, 0.76, 0.19, 0.022, 0.05]], { sides: 12, smooth: 3 }),
]
/** A sea telescope on a pedestal, looking along +x. */
export const telescope = (iron = '#284c53', shellHex = '#e5ddcb', band = '#5eb0ad'): Piece[] => [
  turned(iron, [[0, 0], [0.16, 0], [0.15, 0.04], [0.07, 0.09], [0.05, 0.16], [0.045, 1.0], [0.07, 1.04], [0.06, 1.08], [0, 1.08]], 0, 0, 0, 16), ...both((s) => [tube(iron, [[0, 1.05, s * 0.03, 0.018], [0, 1.14, s * 0.115, 0.018], [0, 1.27, s * 0.12, 0.018]], { sides: 7, smooth: 3 }), { hex: band, shape: placed(drumData(0.06, 0.03, 0.06, 12), 0, 1.27, s * 0.135, [Math.PI / 2, 0, 0]) }]),
  ...lift([
    turned(shellHex, [[0, -0.27], [0.06, -0.27], [0.066, -0.2], [0.082, -0.12], [0.1, 0.18], [0.112, 0.2], [0.112, 0.27], [0.092, 0.275], [0.088, 0.22], [0, 0.22]], 0, 0, 0, 22), ...[-0.1, 0.16].map((y) => turned(band, [[0.08, y - 0.02], [0.106, y - 0.018], [0.108, y + 0.018], [0.09, y + 0.02]], 0, 0, 0, 22)),
    turned(iron, [[0, -0.34], [0.045, -0.34], [0.05, -0.32], [0.035, -0.27], [0, -0.26]], 0, 0, 0, 14), turned('#9ec6e0', [[0, 0.225], [0.086, 0.225], [0, 0.245]], 0, 0, 0, 18),
  ], 0, 1.27, 0, [0, 0, -Math.PI / 2 + 0.08]),
]

/** A pile of timber going down into the sea from y = 0, with a rope round its head. */
export const pile = (hex: string, deep: number, r: number, rope = '#d8c29a'): Piece[] => [
  tube(hex, [[0, -deep, 0, r * 1.06], [0.01, -deep * 0.5, -0.01, r * 0.97], [0, 0, 0, r]], { sides: 12, ends: 0.1 }), ...count(3, (i) => [{ hex: rope, shape: placed(ringData(r * 1.03, 0.022, 16, 6), 0, -0.16 - i * 0.042, 0) }]), turned(shade(hex, 0.6), [[r * 0.9, -deep * 0.62], [r * 1.05, -deep * 0.6], [r * 1.07, -deep * 0.5], [r * 0.9, -deep * 0.48]], 0, 0, 0, 12),
]
/** A railing `long` metres along x, standing on y = 0: round rails through turned posts with ball caps. */
export const railing = (long: number, hex: string, high = 1.04, every = 1.35): Piece[] => {
  const n = Math.max(1, Math.round(long / every))
  return [
    pole(hex, [-long / 2, high - 0.02, 0], [long / 2, high - 0.02, 0], 0.046, 0.046, 10), pole(hex, [-long / 2, high * 0.62, 0], [long / 2, high * 0.62, 0], 0.024, 0.024, 7), pole(hex, [-long / 2, high * 0.32, 0], [long / 2, high * 0.32, 0], 0.024, 0.024, 7),
    ...count(n + 1, (i) => [turned(hex, [[0, 0], [0.09, 0], [0.085, 0.03], [0.045, 0.06], [0.036, 0.12], [0.034, high - 0.12], [0.055, high - 0.07], [0.055, high + 0.025], [0.032, high + 0.05], [0.04, high + 0.085], [0, high + 0.115]], -long / 2 + i * long / n, 0, 0, 10)]),
  ]
}
/** The red gate over the bridge, `half` metres to each post: turned posts and a beam that sweeps up at its ends. */
export const seaGate = (half: number, red = '#c8452f', dark = '#403b42'): Piece[] => {
  const sweep = (w: number, y: number, up: number, wide: number, tall: number): Ring[] => Array.from({ length: 9 }, (_, i) => { const t = i / 4 - 1; return [t * w, y + up * t ** 4, 0, wide, tall] })
  return [
    ...both((s) => [turned(dark, [[0, 0], [0.27, 0], [0.26, 0.08], [0.21, 0.16], [0.2, 0.36], [0, 0.4]], s * half, 0, 0, 18), tube(red, [[s * half, 0.3, 0, 0.165], [s * (half - 0.02), 1.8, 0, 0.155], [s * (half - 0.05), 3.3, 0, 0.145]], { sides: 18, ends: 0 }), turned(dark, [[0.14, 3.1], [0.19, 3.12], [0.19, 3.18], [0.14, 3.2]], s * (half - 0.05), 0, 0, 16)]),
    tube(red, sweep(half + 0.62, 3.32, 0.2, 0.17, 0.13), { sides: 14, square: 4, ends: 0.1 }), tube('#a93522', sweep(half + 0.86, 3.52, 0.27, 0.25, 0.07), { sides: 14, square: 3, ends: 0.2 }), tube(red, [[-half - 0.12, 2.8, 0, 0.085], [half + 0.12, 2.8, 0, 0.085]], { sides: 12, square: 4, ends: 0.1 }), tube(red, [[0, 2.86, 0, 0.09], [0, 3.22, 0, 0.09]], { sides: 12, square: 4, ends: 0 }),
  ]
}
/** The bait hut, w by d, open at the front (+z) over a counter: boarded walls, a tiled gable roof and a striped awning. */
export const baitHutPieces = (w: number, d: number, wall = '#5f8f8a', red = '#c8452f', cream = '#fff0d2'): Piece[] => {
  const boards = (n: number, make: (i: number, hex: string) => Piece[]) => count(n, (i) => make(i, [wall, shade(wall, 0.93), shade(wall, 1.06)][i % 3])), rise = 0.85, run = d / 2 + 0.35, trim = shade(wall, 0.72)
  const upright = (hex: string, x: number, z: number, y0: number, y1: number, wide: number, deep: number): Piece => tube(hex, [[x, y0, z, wide / 2, deep / 2], [x, y1, z, wide / 2, deep / 2]], { sides: 10, square: 6, ends: 0.05 })
  const nx = Math.round(w / 0.31), nz = Math.round(d / 0.31)
  return [
    ...boards(nx, (i, hex) => { const x = (i + 0.5) * w / nx - w / 2; return [upright(hex, x, -d / 2 + 0.08, 0.05, 2.76, w / nx - 0.012, 0.13), upright(hex, x, d / 2 - 0.08, 0.05, 1.05, w / nx - 0.012, 0.13), upright(hex, x, d / 2 - 0.08, 2.36, 2.76, w / nx - 0.012, 0.13)] }),
    ...both((s) => boards(nz, (i, hex) => { const z = (i + 0.5) * d / nz - d / 2, gable = 2.78 + rise * (1 - Math.abs(z) / run) * 0.96; return [upright(hex, s * (w / 2 - 0.07), z, 0.05, gable, 0.12, d / nz - 0.012)] })),
    ...both((s) => both((t) => [upright(trim, s * (w / 2 - 0.05), t * (d / 2 - 0.05), 0, 2.78, 0.2, 0.2)])), board(trim, w + 0.1, 0.12, 0.22, 0, 2.76, d / 2 - 0.05), board(trim, w + 0.12, 0.16, 0.2, 0, 0.1, d / 2),
    tube('#e2b27c', [[-w / 2 - 0.06, 1.1, d / 2 + 0.05, 0.3, 0.05], [w / 2 + 0.06, 1.1, d / 2 + 0.05, 0.3, 0.05]], { sides: 18, square: 6, ends: 0.15 }), ...both((s) => [tube(trim, [[s * (w / 2 - 0.5), 0.72, d / 2, 0.035], [s * (w / 2 - 0.5), 0.86, d / 2 + 0.2, 0.035], [s * (w / 2 - 0.5), 1.05, d / 2 + 0.28, 0.035]], { sides: 8, smooth: 3 })]),
    plate('#3a4a4c', 0, 1.75, -d / 2 + 0.2, w - 0.5, 1.2, 0.06),
    // Rods on the back wall, each with its reel, line guides and a red tip; a net and a ring beside them.
    ...count(5, (i) => { const x = -1.5 + i * 0.62, hex = ['#d9a05a', '#c8452f', '#f0d9a0', '#5fa8a0', '#d9a05a'][i], z = -d / 2 + 0.3; return [tube(hex, [[x, 1.22, z, 0.026], [x + 0.03, 1.6, z, 0.018], [x + 0.05, 2.32, z, 0.008]], { sides: 7 }), tube('#3d322c', [[x - 0.006, 1.16, z, 0.032], [x + 0.008, 1.42, z, 0.03]], { sides: 9, ends: 0.4 }), { hex: '#b9c2c4', shape: placed(drumData(0.12, 0.06, 0.12, 14), x + 0.065, 1.46, z + 0.03, [Math.PI / 2, 0, 0]) }, ...[1.75, 1.95, 2.15].map((y): Piece => ({ hex: '#b9c2c4', shape: placed(ringData(0.018, 0.005, 8, 4), x + 0.055, y, z + 0.02, [Math.PI / 2, 0, 0]) }))] }),
    { hex: '#e2b27c', shape: placed(ringData(0.24, 0.02, 22), 1.72, 1.95, -d / 2 + 0.28, [Math.PI / 2, 0, 0]) }, ...[-3, -2, -1, 0, 1, 2, 3].flatMap((i) => { const v = i * 0.062, half = Math.sqrt(0.055 - v * v); return [pole(cream, [1.72 + v, 1.95 - half, -d / 2 + 0.29], [1.72 + v, 1.95 + half, -d / 2 + 0.29], 0.006, 0.006, 4), pole(cream, [1.72 - half, 1.95 + v, -d / 2 + 0.29], [1.72 + half, 1.95 + v, -d / 2 + 0.29], 0.006, 0.006, 4)] }), pole('#a77b4e', [1.72, 1.7, -d / 2 + 0.28], [1.72, 1.25, -d / 2 + 0.28], 0.022, 0.026),
    // The roof: courses of round tiles down both sides, a ridge and barge boards.
    ...both((s) => count(6, (r) => [sheet(r % 2 ? '#b93f2b' : red, (u, v) => { const t = 1 - (r + v * 1.12) / 6, x = (u - 0.5) * (w + 0.8); return [s > 0 ? x : -x, 2.82 + rise * t + (1 - v) * 0.0 + v * 0.05 + Math.abs(Math.sin(u * 15 * Math.PI)) * 0.035, s * run * (1 - t)] }, 60, 1, 0.045)])),
    pole('#a93522', [-w / 2 - 0.42, 2.82 + rise + 0.06, 0], [w / 2 + 0.42, 2.82 + rise + 0.06, 0], 0.09, 0.09, 12), ...both((s) => both((t) => [tube(cream, [[s * (w / 2 + 0.37), 2.8, t * run, 0.03, 0.07], [s * (w / 2 + 0.37), 2.84 + rise, 0, 0.03, 0.07]], { sides: 8, square: 4, ends: 0.1 })])),
    ...awning(w, 2.5, d / 2, 0.95, 0.26, [red, cream], 9, 0.22), ...both((s) => [pole('#403b42', [s * (w / 2 - 0.15), 1.95, d / 2], [s * (w / 2 - 0.15), 2.2, d / 2 + 0.9], 0.02, 0.018, 7)]),
  ]
}
/** An ice chest with a rounded lid and a handle. */
export const iceChest = (hex = '#7fb6c4', lid = '#fff0d2'): Piece[] => [
  tube(hex, [[0, 0, 0, 0.25, 0.19], [0, 0.32, 0, 0.27, 0.21]], { sides: 24, square: 6, ends: 0.05 }), tube(lid, [[0, 0.32, 0, 0.285, 0.225], [0, 0.39, 0, 0.285, 0.225]], { sides: 24, square: 6, ends: 0.35 }), tube('#8b8f94', [[-0.29, 0.24, 0, 0.014], [-0.33, 0.44, 0, 0.014], [0, 0.52, 0, 0.018], [0.33, 0.44, 0, 0.014], [0.29, 0.24, 0, 0.014]], { sides: 7, smooth: 3 }), plate('#8b8f94', 0, 0.31, 0.215, 0.07, 0.07, 0.02),
]
/** A long table of three planks on crossed legs, a bench on either side (along z). */
export const longTable = (w: number, top = '#d9a56c', bench = '#b5814f', dark = '#8d6240'): Piece[] => [
  ...[-0.4, 0, 0.4].map((z, i) => tube(i === 1 ? shade(top, 1.05) : top, [[-w / 2, 0.88, z, 0.192, 0.042], [w / 2, 0.88, z, 0.192, 0.042]], { sides: 16, square: 6, ends: 0.2 })),
  ...both((s) => { const x = s * (w / 2 - 0.42); return [...both((t) => [tube(dark, [[x, 0, t * 0.5, 0.05, 0.06], [x, 0.84, -t * 0.32, 0.05, 0.06]], { sides: 10, square: 4, ends: 0.1 })]), tube(dark, [[x, 0.8, -0.52, 0.045, 0.05], [x, 0.8, 0.52, 0.045, 0.05]], { sides: 10, square: 4, ends: 0.2 })] }), pole(dark, [-w / 2 + 0.42, 0.44, 0], [w / 2 - 0.42, 0.44, 0], 0.04),
  ...both((t) => [...both((q) => [tube(q > 0 ? bench : shade(bench, 1.06), [[-w / 2 + 0.08, 0.5, t * 1.3 + q * 0.108, 0.1, 0.034], [w / 2 - 0.08, 0.5, t * 1.3 + q * 0.108, 0.1, 0.034]], { sides: 14, square: 5, ends: 0.2 })]), ...both((s) => both((q) => [pole(dark, [s * (w / 2 - 0.5), 0, t * 1.3 + q * 0.17], [s * (w / 2 - 0.5), 0.47, t * 1.3 + q * 0.09], 0.036, 0.04)]))]),
]
/** A harbour lamp on a tapering post; its light sits between y = 2.12 and 2.46. */
export const harbourLamp = (iron = '#403b42'): Piece[] => [
  turned(iron, [[0, 0], [0.17, 0], [0.16, 0.06], [0.09, 0.12], [0.075, 0.3], [0.05, 0.36], [0.042, 1.95], [0.07, 2.0], [0.06, 2.05], [0.17, 2.08], [0.18, 2.12], [0, 2.12]], 0, 0, 0, 14), turned(iron, [[0, 2.45], [0.25, 2.45], [0.26, 2.48], [0.15, 2.56], [0.05, 2.62], [0.055, 2.67], [0, 2.71]], 0, 0, 0, 16),
  ...count(4, (i) => { const a = Math.PI / 4 + i * Math.PI / 2; return [pole(iron, [Math.cos(a) * 0.165, 2.1, Math.sin(a) * 0.165], [Math.cos(a) * 0.2, 2.47, Math.sin(a) * 0.2], 0.014, 0.014, 6)] }),
]
/** The glass of such a lamp, `h` high round y = 0. */
export const lampGlass = (hex: string, r: number, h: number): Piece[] => [turned(hex, [[0, -h / 2], [r * 0.82, -h / 2], [r, -h * 0.1], [r * 0.95, h * 0.3], [r * 0.7, h / 2], [0, h / 2]], 0, 0, 0, 16)]
/** A plinth of cut stone for a lantern. */
export const plinth = (h: number, r: number, hex: string): Piece[] => [
  tube(hex, [[0, 0, 0, r], [0, h * 0.14, 0, r], [0, h * 0.2, 0, r * 0.84], [0, h * 0.8, 0, r * 0.76], [0, h * 0.86, 0, r * 0.94], [0, h, 0, r * 0.94]], { sides: 20, square: 5, smooth: 1, ends: 0.05 }), tube(shade(hex, 0.86), [[0, h * 0.3, 0, r * 0.83], [0, h * 0.34, 0, r * 0.83]], { sides: 20, square: 5, smooth: 1, ends: 0 }),
]
/** The cage of a walkway lantern round a light of 0.24 x 0.28 at y = 0. */
export const lanternFrame = (hex = '#27373d'): Piece[] => [
  turned(hex, [[0, -0.22], [0.12, -0.22], [0.19, -0.18], [0.18, -0.145], [0, -0.14]], 0, 0, 0, 16), turned(hex, [[0, 0.14], [0.2, 0.14], [0.22, 0.165], [0.12, 0.25], [0.04, 0.29], [0.045, 0.32], [0, 0.35]], 0, 0, 0, 16), ...count(4, (i) => { const a = Math.PI / 4 + i * Math.PI / 2; return [pole(hex, [Math.cos(a) * 0.165, -0.15, Math.sin(a) * 0.165], [Math.cos(a) * 0.175, 0.15, Math.sin(a) * 0.175], 0.012, 0.012, 6)] }),
]
/** A post for such a lantern, its top at y = 2.72. */
export const lanternPost = (hex = '#3d322c', cap = '#56453c'): Piece[] => [turned(hex, [[0, 0], [0.17, 0], [0.16, 0.07], [0.1, 0.13], [0.085, 0.4], [0.06, 0.46], [0.052, 2.56], [0.08, 2.6], [0, 2.62]], 0, 0, 0, 14), turned(cap, [[0, 2.58], [0.09, 2.58], [0.2, 2.67], [0.21, 2.71], [0, 2.72]], 0, 0, 0, 16)]
export const chain = (h: number, hex = '#3d322c'): Piece[] => count(Math.max(2, Math.round(h / 0.055)), (i) => [{ hex, shape: placed(ringData(0.024, 0.0075, 9, 4), 0, h / 2 - (i + 0.5) * h / Math.round(h / 0.055), 0, i % 2 ? [Math.PI / 2, 0, 0] : [0, 0, Math.PI / 2]) }])

/** A step of the headland: a rocky side that bulges and dips, with a grassy top that laps over it. */
export const headland = (w: number, h: number, d: number, rock: string, grass: string, seed = 0): Piece[] => {
  const around = 44, edge = (a: number, grow: number) => { const c = Math.cos(a), s = Math.sin(a), k = (Math.abs(c) ** 6 + Math.abs(s) ** 6) ** (-1 / 6), wave = 1 + (Math.sin(a * 5 + seed) + Math.sin(a * 11 + seed * 2) * 0.5) * 0.012; return [c * k * (w / 2) * wave + c * grow, s * k * (d / 2) * wave + s * grow] as const }
  return [
    ...count(3, (r) => [sheet(shade(rock, 1 - r * 0.09), (u, v) => { const t = (r + v) / 3, a = -u * Math.PI * 2, bulge = Math.sin(a * 9 + r * 2 + seed) * 0.14 + r * 0.22 + (v > 0.5 ? 0 : 0.06), [x, z] = edge(a, bulge); return [x, h * (1 - t), z] }, around * 2, 2, 0.05)]),
    sheet(grass, (u, v) => { const a = -u * Math.PI * 2, t = 1 - v, [x, z] = edge(a, 0.14), k = Math.min(1, t * 1.02); return [x * k, h + 0.07 - (t > 0.99 ? 0.24 + Math.sin(a * 17) * 0.08 : t > 0.9 ? 0.05 : 0), z * k] }, around * 2, 12, 0.05),
    ...count(Math.round(w / 1.6), (i) => { const a = i * 2.4 + seed, [x, z] = edge(a, 0.2); return [egg(shade(rock, i % 2 ? 0.92 : 1.08), x, h * 0.12, z, 1.0, 0.7, 0.9, [i, i * 2, 0], 9)] }),
  ]
}
/** A village house w by d and h high without its roof: a door in the -z side, framed windows with shutters and flower boxes in front and to the west. */
export const villageHouse = (w: number, h: number, d: number, wall: string, accent: string, dark = '#5c3d32', box = '#af6141', green = '#719343'): Piece[] => {
  const front = -d / 2, frame = '#fff0d3'
  const window = (wide: number, high: number, i: number): Piece[] => [
    ...[-1, 1].flatMap((s) => [board(dark, wide + 0.14, 0.07, 0.09, 0, s * high / 2, -0.03), tube(dark, [[s * wide / 2, -high / 2, -0.03, 0.035, 0.045], [s * wide / 2, high / 2, -0.03, 0.035, 0.045]], { sides: 8, square: 4, ends: 0.1 }),
      // A louvred shutter folded back on either side.
      plate(accent, s * (wide * 0.75 + 0.08), 0, -0.03, wide * 0.46, high, 0.04), ...count(5, (k) => [board(shade(accent, 1.16), wide * 0.36, 0.035, 0.03, s * (wide * 0.75 + 0.08), (k - 2) * high * 0.17, -0.06)])]),
    pole(dark, [0, -high / 2, -0.055], [0, high / 2, -0.055], 0.018, 0.018, 6), pole(dark, [-wide / 2, high * 0.1, -0.055], [wide / 2, high * 0.1, -0.055], 0.018, 0.018, 6), board(frame, wide + 0.3, 0.07, 0.2, 0, -high / 2 - 0.06, -0.08),
    tube(box, [[0, -high / 2 - 0.25, -0.17, wide * 0.44, 0.08], [0, -high / 2 - 0.08, -0.17, wide * 0.5, 0.11]], { sides: 18, square: 6, ends: 0 }), ...count(6, (k) => { const x = (k - 2.5) * wide * 0.17; return [egg(k % 2 ? green : shade(green, 0.82), x, -high / 2 - 0.02, -0.18, 0.2, 0.17, 0.2, undefined, 8), egg(['#ff9672', '#ffcf75', '#f2a7c3'][(k + i) % 3], x + 0.03, -high / 2 + 0.07, -0.23, 0.085, 0.075, 0.085, undefined, 7)] }),
  ]
  return [
    plate(wall, 0, h / 2, 0, w, h, d), plate(shade(wall, 0.8), 0, 0.17, 0, w + 0.1, 0.34, d + 0.1), board('#764638', w + 0.5, 0.13, d + 0.5, 0, h, 0),
    ...both((s) => count(3, (i) => [plate(shade(wall, 1.07), s * (w / 2 - 0.13), 0.55 + i * 0.72, front - 0.01, i % 2 ? 0.26 : 0.36, 0.32, 0.05)])), ...count(Math.round(w / 0.55), (i) => [tube('#764638', [[(i + 0.5) * 0.55 - Math.round(w / 0.55) * 0.275, h - 0.13, front - 0.2, 0.05, 0.05], [(i + 0.5) * 0.55 - Math.round(w / 0.55) * 0.275, h - 0.13, front + 0.1, 0.05, 0.05]], { sides: 8, square: 4, ends: 0.1 })]),
    // The door: an arched frame, panels, a knob, a lamp shelf and two steps.
    tube(frame, [[-0.56, 0, front - 0.03, 0.07, 0.06], [-0.56, 1.35, front - 0.03, 0.07, 0.06], [-0.4, 1.68, front - 0.03, 0.07, 0.06], [0, 1.82, front - 0.03, 0.07, 0.06], [0.4, 1.68, front - 0.03, 0.07, 0.06], [0.56, 1.35, front - 0.03, 0.07, 0.06], [0.56, 0, front - 0.03, 0.07, 0.06]], { sides: 8, smooth: 3 }),
    sheet(accent, (u, v) => { const x = (0.5 - u) * 1.02, top = 1.35 + 0.42 * Math.sqrt(Math.max(0, 1 - (x / 0.54) ** 2)); return [-x, top * (1 - v), front - 0.05] }, 14, 2, 0.07), ...both((s) => [plate(shade(accent, 1.18), s * 0.23, 0.42, front - 0.095, 0.34, 0.5, 0.03), plate(shade(accent, 1.18), s * 0.23, 1.04, front - 0.095, 0.34, 0.56, 0.03)]), egg('#ffcf75', 0.4, 0.78, front - 0.13, 0.09, 0.09, 0.09, undefined, 9),
    tube('#b9a58c', [[0, 0, front - 0.35, 0.72, 0.36], [0, 0.1, front - 0.35, 0.72, 0.36]], { sides: 20, square: 5, ends: 0.15 }),
    ...[-1.45, 1.38].flatMap((x, i) => lift(window(0.7, 0.72, i), x, h - 0.85, front - 0.02)), ...[-0.87, 0.87].flatMap((z, i) => lift(window(0.76, 1, i + 1), -w / 2 - 0.09, 1.55, z, [0, Math.PI / 2, 0])),
    // A chimney with a corbelled head and two pots.
    ...lift([tube('#9d5540', [[0, 0, 0, 0.24, 0.26], [0, 1.02, 0, 0.23, 0.25]], { sides: 16, square: 6, ends: 0 }), tube('#6b4740', [[0, 0.96, 0, 0.29, 0.31], [0, 1.1, 0, 0.3, 0.32]], { sides: 16, square: 5, ends: 0.2 }), ...both((s) => [turned('#c96b52', [[0, 1.08], [0.085, 1.08], [0.07, 1.3], [0.085, 1.33], [0.055, 1.33], [0, 1.25]], s * 0.12, 0, 0, 12)])], 1.14, h + 0.36, 0.53),
  ]
}
/** A gangway balustrade `long` metres along x, leaning `lean` radians: a hand rope through turned posts. */
export const ropeRail = (points: readonly (readonly [number, number])[], wood = '#68422d', rope = '#d8c29a', high = 0.88): Piece[] => [
  ...points.flatMap(([x, y]) => [turned(wood, [[0, 0], [0.085, 0], [0.08, 0.05], [0.055, 0.1], [0.05, high - 0.12], [0.07, high - 0.08], [0.07, high - 0.02], [0.04, high + 0.03], [0.055, high + 0.09], [0, high + 0.14]], x, y, 0, 12)]),
  ...points.slice(1).flatMap(([x, y], i) => { const [ax, ay] = points[i], line = (k: number, sag: number) => tube(rope, [0, 0.25, 0.5, 0.75, 1].map((t): Ring => [ax + (x - ax) * t, ay + (y - ay) * t + high * k - Math.sin(t * Math.PI) * sag, 0, 0.026]), { sides: 7, smooth: 2, ends: 0 }); return [line(0.94, 0.07), line(0.5, 0.06)] }),
]
/** A fishing rod standing in a holder and leaning seaward, its line and float hanging from the tip. */
export const waitingRod = (wood = '#aa6b44', red = '#ee513f', ivory = '#ffe6af', iron = '#403b42'): Piece[] => [
  tube(wood, [[0, 0.05, 0, 0.032], [0.09, 0.8, 0, 0.022], [0.2, 1.5, 0, 0.013], [0.36, 1.98, 0, 0.006]], { sides: 9, smooth: 3 }), tube(iron, [[-0.004, 0.02, 0, 0.042], [0.045, 0.44, 0, 0.038]], { sides: 12, ends: 0.4 }), turned(iron, [[0, 0], [0.12, 0], [0.115, 0.03], [0.055, 0.06], [0.05, 0.16], [0, 0.16]], 0, 0, 0, 16),
  { hex: '#b9c2c4', shape: placed(drumData(0.13, 0.07, 0.13, 18), 0.1, 0.6, 0.05, [Math.PI / 2, 0, 0]) }, pole('#b9c2c4', [0.1, 0.6, 0.09], [0.15, 0.65, 0.09], 0.009, 0.009, 6), egg(red, 0.16, 0.66, 0.1, 0.035, 0.035, 0.05, undefined, 8), ...([[0.13, 1.05], [0.18, 1.4], [0.28, 1.76]] as const).map(([x, y]): Piece => ({ hex: '#b9c2c4', shape: placed(ringData(0.024, 0.005, 10, 4), x, y, 0.02, [Math.PI / 2, 0, 0]) })),
  pole(ivory, [0.36, 1.98, 0], [0.37, 1.18, 0], 0.004, 0.004, 4), turned(red, [[0, 1.09], [0.08, 1.09], [0.07, 1.14], [0.02, 1.18], [0.012, 1.24], [0, 1.24]], 0.37, 0, 0, 16), turned(ivory, [[0, 0.99], [0.04, 1.0], [0.082, 1.06], [0.082, 1.092], [0, 1.092]], 0.37, 0, 0, 16),
]
/** A cup of orange juice with a domed lid and a bent straw, 0.2 high round y = 0. */
export const juiceCup = (juice = '#ff9b2e', lid = '#fff5dc', straw = '#c9fa56'): Piece[] => [
  turned(juice, [[0, -0.1], [0.06, -0.1], [0.064, -0.09], [0.083, 0.09], [0, 0.09]], 0, 0, 0, 20), turned(lid, [[0.08, 0.075], [0.093, 0.08], [0.093, 0.1], [0.08, 0.108], [0.062, 0.135], [0, 0.145]], 0, 0, 0, 20), ...[-0.02, 0.01].map((y) => turned(lid, [[0.07, y - 0.016], [0.0775, y - 0.016], [0.081, y + 0.014], [0.07, y + 0.014]], 0, 0, 0, 20)),
  tube(straw, [[0.01, 0.1, 0, 0.011], [0.02, 0.21, 0, 0.011], [0.05, 0.245, 0, 0.011], [0.085, 0.255, 0, 0.011]], { sides: 8, smooth: 3 }),
]
/** A slatted bench `w` long and `d` deep whose back stands at +z. */
export const slatBench = (w: number, d: number, seat: string, iron = '#192c3a'): Piece[] => [
  ...count(4, (i) => [board(i % 2 ? shade(seat, 1.05) : seat, w, 0.05, d / 4 - 0.02, 0, 0.45 + (i === 3 ? -0.008 : 0), -d / 2 + (i + 0.5) * d / 4)]), ...[0.64, 0.79].map((y) => tube(seat, [[-w / 2, y, d / 2 - 0.05 + (y - 0.45) * 0.12, 0.024, 0.058], [w / 2, y, d / 2 - 0.05 + (y - 0.45) * 0.12, 0.024, 0.058]], { sides: 12, square: 4, ends: 0.12 })),
  ...both((s) => { const x = s * (w / 2 - 0.15); return [
    tube(iron, [[x, 0, -d / 2 + 0.03, 0.03, 0.03], [x, 0.22, -d / 2 + 0.1, 0.026, 0.026], [x, 0.4, -d / 2 + 0.05, 0.026, 0.026], [x, 0.415, 0, 0.026, 0.02], [x, 0.43, d / 2 - 0.1, 0.026, 0.026], [x, 0.62, d / 2 - 0.0, 0.026, 0.02], [x, 0.87, d / 2 + 0.03, 0.022, 0.018]], { sides: 9, smooth: 3 }),
    tube(iron, [[x, 0, d / 2 + 0.02, 0.03, 0.03], [x, 0.2, d / 2 - 0.06, 0.026, 0.026], [x, 0.43, d / 2 - 0.09, 0.026, 0.026]], { sides: 9, smooth: 3 }),
    tube(iron, [[x, 0.43, -d / 2 + 0.06, 0.02, 0.02], [x, 0.6, -d / 2 + 0.04, 0.02, 0.02], [x, 0.65, -d / 2 + 0.12, 0.028, 0.018], [x, 0.65, d / 2 - 0.04, 0.028, 0.018]], { sides: 9, smooth: 3 }),
  ] }),
]
/** A small flag flying toward -x from its pole at x = 0.31, a band along its foot. */
export const smallFlag = (hex: string, band: string): Piece[] => {
  const wave = (u: number, v: number): [number, number, number] => { const x = 0.31 - u * 0.68; return [x, 0.16 - v * 0.32 * (1 - u * 0.12) - u * 0.03, Math.sin(u * 7 - v) * 0.045 * u] }
  return [sheet(hex, (u, v) => wave(u, v * 0.72), 14, 4, 0.012), sheet(band, (u, v) => wave(u, 0.72 + v * 0.28), 14, 2, 0.012)]
}
/** A shuttle seen from the front, 0.8 high round y = 0, its cork down: for crests and signs. */
export const shuttleBadge = (feather = '#fff1cc', band = '#f48154', cork = feather): Piece[] => [
  ...[-2, -1, 0, 1, 2].map((i) => tube(feather, [[i * 0.05, -0.2, 0, 0.05, 0.03], [i * 0.13, 0.2, 0, 0.085, 0.03], [i * 0.17, 0.44 - Math.abs(i) * 0.03, 0, 0.06, 0.02]], { sides: 8 })),
  tube(band, [[-0.19, -0.2, 0, 0.05], [0.19, -0.2, 0, 0.05]], { sides: 8 }), egg(cork, 0, -0.33, 0, 0.4, 0.32, 0.22),
]
/** A trough of flowers `long` metres along x and `deep` metres deep, its foot at y = 0, spilling over the +z side. */
export const flowerTrough = (long: number, deep: number, wood = '#65433a', leaves: readonly string[] = ['#4d7749', '#8eaf54'], blooms: readonly string[] = ['#ff9672', '#ffcf75']): Piece[] => {
  const n = Math.max(3, Math.round(long / 0.3))
  return [
    tube(wood, [[0, 0, 0, long / 2 - 0.05, deep / 2 - 0.05], [0, 0.18, 0, long / 2, deep / 2]], { sides: 24, square: 7, ends: 0.06 }), tube(shade(wood, 1.2), [[0, 0.17, 0, long / 2 + 0.03, deep / 2 + 0.03], [0, 0.23, 0, long / 2 + 0.03, deep / 2 + 0.03]], { sides: 24, square: 7, ends: 0.1 }),
    ...count(n, (i) => {
      const x = ((i + 0.5) / n - 0.5) * (long - 0.1), k = i * 7 % 3
      return [egg(leaves[0], x, 0.3, -0.05, 0.4, 0.3 + k * 0.04, deep * 0.8, [0, i, 0], 9), egg(leaves[1], x + 0.07, 0.35 + k * 0.03, deep * 0.2, 0.28, 0.22, deep * 0.55, [0.3, i * 2, 0], 9), tube(leaves[i % 2], [[x, 0.27, deep * 0.42, 0.05], [x + 0.02, 0.16, deep * 0.6, 0.045], [x - 0.02, -0.02 - k * 0.06, deep * 0.6, 0.015]], { sides: 7, smooth: 2 }),
        ...count(2, (j) => { const a = i * 2.4 + j * 3, fx = x + Math.cos(a) * 0.1, fy = 0.46 + (i + j) % 3 * 0.035, fz = deep * (0.12 + j * 0.28), hex = blooms[(i + j) % blooms.length]; return [...count(5, (q) => { const b = q * Math.PI * 0.4 + a; return [egg(hex, fx + Math.cos(b) * 0.042, fy + Math.sin(b) * 0.034, fz + 0.03, 0.065, 0.055, 0.03, undefined, 7)] }), egg('#fff1cc', fx, fy, fz + 0.045, 0.045, 0.045, 0.03, undefined, 7)] })]
    }),
  ]
}
/** A clog: a foot-shaped sole, a rounded vamp and a strap round the heel; its toe points to -z. */
export const clog = (hex: string): Piece[] => [
  tube(shade(hex, 0.8), [[0, -0.03, 0.17, 0.05, 0.018], [0, -0.03, 0.1, 0.075, 0.02], [0, -0.03, -0.02, 0.078, 0.02], [0, -0.03, -0.12, 0.09, 0.02], [0, -0.03, -0.19, 0.055, 0.018]], { sides: 14, square: 3, smooth: 3 }),
  tube(hex, [[0, 0.0, 0.0, 0.082, 0.045], [0, 0.0, -0.09, 0.092, 0.042], [0, -0.006, -0.17, 0.066, 0.03], [0, -0.012, -0.2, 0.03, 0.016]], { sides: 14, smooth: 3, ends: 0.2 }),
  tube(hex, [[-0.08, 0.0, 0.0, 0.012, 0.016], [-0.072, 0.03, 0.11, 0.01, 0.015], [0, 0.04, 0.175, 0.01, 0.015], [0.072, 0.03, 0.11, 0.01, 0.015], [0.08, 0.0, 0.0, 0.012, 0.016]], { sides: 8, smooth: 3 }),
  ...[[-0.035, -0.09], [0.035, -0.09], [0, -0.13], [0, -0.06]].map(([x, z]) => egg(shade(hex, 0.7), x, 0.036 - Math.abs(x) * 0.15, z, 0.018, 0.012, 0.018, undefined, 6)),
]
