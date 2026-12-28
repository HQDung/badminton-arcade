// The city's street furniture and small buildings in their real shapes. Everything stands on
// y = 0 round x = z = 0 and faces +z unless it says otherwise. Pure numbers.
import { downpipe, shutters } from './buildingShapes'
import { bar as tube, pebble as egg, plate, spun as turned } from './itemShapes'
import { shade, type Piece } from './peopleShapes'
import { placed, ringData, type Ring } from './roundShapes'
import { flower, hipRoof, sheetData } from './sceneryShapes'

const both = (make: (side: 1 | -1) => Piece[]) => [...make(-1), ...make(1)]
const spin = (n: number, make: (angle: number, i: number) => Piece[]) => Array.from({ length: n }, (_, i) => make(i / n * Math.PI * 2, i)).flat()
const sheet = (hex: string, at: Parameters<typeof sheetData>[0], across: number, along: number, thick?: number): Piece => ({ hex, shape: sheetData(at, across, along, thick) })
/** A block with four rounded upright edges: a kerb stone, a basket, a trough. `flare` widens its top. */
const trough = (hex: string, w: number, h: number, d: number, flare = 1, y = 0): Piece => tube(hex, [[0, y, 0, w / 2 / flare, d / 2 / flare], [0, y + h, 0, w / 2, d / 2]], { sides: 24, square: 7, ends: 0 })

/** A park bench: slats on curved iron legs. Its back stands at +z. */
export const parkBench = (w: number, wood = '#a9704a', iron = '#5d4029'): Piece[] => [
  ...[-0.22, -0.075, 0.07, 0.215].map((z, i) => tube(wood, [[-w / 2, 0.45 - (i === 0 ? 0.015 : 0), z, 0.028, 0.062], [w / 2, 0.45 - (i === 0 ? 0.015 : 0), z, 0.028, 0.062]].map(([x, y, q, a, b]) => [x, y, q, b, a] as Ring), { sides: 10, square: 3.4, ends: 0.3 })),
  ...[0.62, 0.77, 0.92].map((y, i) => tube(wood, [[-w / 2, y, 0.29 + i * 0.025, 0.026, 0.06], [w / 2, y, 0.29 + i * 0.025, 0.026, 0.06]], { sides: 10, square: 3.4, ends: 0.3 })),
  ...both((s) => { const x = s * (w / 2 - 0.16); return [
    tube(iron, [[x, 0.0, 0.32, 0.03], [x, 0.22, 0.25, 0.028], [x, 0.42, 0.26, 0.03], [x, 0.7, 0.325, 0.026], [x, 0.98, 0.37, 0.022]], { sides: 8 }), tube(iron, [[x, 0.0, -0.3, 0.03], [x, 0.2, -0.22, 0.028], [x, 0.41, -0.25, 0.028]], { sides: 8 }),
    tube(iron, [[x, 0.4, -0.27, 0.026], [x, 0.4, 0.27, 0.026]], { sides: 8 }), tube(iron, [[x, 0.42, -0.24, 0.022], [x, 0.6, -0.26, 0.024], [x, 0.67, -0.12, 0.026], [x, 0.67, 0.3, 0.022]], { sides: 8 }),
  ] }),
]
/** A trough of shrubs and flowers. */
export const planter = (w: number, d: number, pot = '#b06a4a', dark = '#2f5a34', light = '#6f9c4b', petals = ['#f2a7c3', '#ffe08a', '#f4efe3']): Piece[] => {
  const n = Math.max(3, Math.round(w * 2.6)), rows = d > 0.9 ? 2 : 1
  return [
    trough(pot, w * 0.95, 0.4, d * 0.95, 1.08), trough(shade(pot, 1.12), w, 0.1, d, 1, 0.38), trough('#4a3a2c', w * 0.9, 0.03, d * 0.88, 1, 0.47),
    ...Array.from({ length: n * rows }, (_, k) => {
      const i = k % n, x = ((i + 0.5) / n - 0.5) * w * 0.82, z = rows > 1 ? (Math.floor(k / n) - 0.5) * d * 0.42 : 0, r = 0.2 + (k * 7 % 3) * 0.03, q = Math.min(r, d * 0.4)
      return [egg(dark, x, 0.56, z, r * 2.1, 0.34, q * 2, undefined, 10), ...[0, 1, 2].map((j) => { const a = j * 2.1 + k; return egg(j ? shade(light, 0.88) : light, x + Math.cos(a) * r * 0.5, 0.64 + j * 0.035, z + Math.sin(a) * q * 0.45, r * 1.15, 0.24, q * 1.1, undefined, 8) }), ...flower(petals[k % petals.length], 0.8, '#e5a341', x + 0.05, z + q * 0.3, 0.95).slice(3), ...(k % 2 ? flower(petals[(k + 1) % petals.length], 0.76, '#e5a341', x - 0.11, z - q * 0.25, 0.85).slice(3) : [])]
    }).flat(),
  ]
}
/** A street lamp with a curved arm; its light hangs at (0, 2.9, 0.44). */
export const streetLamp = (iron: string, foot = '#8c6b51'): Piece[] => [
  turned(foot, [[0, 0], [0.19, 0], [0.19, 0.07], [0.13, 0.13], [0, 0.14]], 0, 0, 0, 16), turned(iron, [[0, 0.1], [0.1, 0.1], [0.105, 0.3], [0.07, 0.42], [0.058, 0.5], [0.048, 2.7], [0.06, 2.74], [0.045, 2.8], [0, 2.8]], 0, 0, 0, 12),
  tube(iron, [[0, 2.72, 0, 0.045], [0, 3.06, 0.05, 0.04], [0, 3.22, 0.24, 0.036], [0, 3.16, 0.42, 0.034], [0, 3.08, 0.44, 0.034]], { sides: 8, smooth: 3 }), tube(iron, [[0, 2.5, 0.04, 0.02], [0, 2.86, 0.1, 0.02], [0, 3.12, 0.24, 0.018]], { sides: 6 }),
  turned(iron, [[0.05, 3.1], [0.09, 3.06], [0.23, 2.95], [0.24, 2.92], [0.15, 2.94], [0, 2.94]], 0, 0, 0.44, 16),
]
export const lampGlobe = (hex: string): Piece[] => [turned(hex, [[0, 2.68], [0.08, 2.69], [0.145, 2.76], [0.155, 2.85], [0.12, 2.93], [0, 2.94]], 0, 0, 0.44, 14)]

/** The fountain of the round square: a moulded basin, a stem and an upper bowl. */
export const fountain = (stone = '#c6b79f', dark = '#a99a80', pale = '#d5c8b0', water = '#79c1cd') => ({
  stone: [
    turned(stone, [[0, 0], [1.62, 0], [1.66, 0.08], [1.56, 0.16], [1.5, 0.34], [1.6, 0.46], [1.62, 0.54], [1.56, 0.58], [1.36, 0.58], [1.32, 0.54], [1.3, 0.2], [0, 0.2]], 0, 0, 0, 44), turned(water, [[0, 0.44], [1.31, 0.44], [0, 0.45]], 0, 0, 0, 36),
    turned(dark, [[0, 0.3], [0.46, 0.3], [0.44, 0.42], [0.27, 0.54], [0.2, 0.74], [0.25, 0.94], [0.22, 1.02], [0.34, 1.12], [0, 1.12]], 0, 0, 0, 24), ...spin(8, (a) => [egg(shade(stone, 1.07), Math.cos(a) * 1.55, 0.36, Math.sin(a) * 1.55, 0.2, 0.22, 0.2, [0, -a, 0], 9)]),
    turned(pale, [[0, 1.06], [0.3, 1.08], [0.62, 1.2], [0.76, 1.32], [0.75, 1.36], [0.68, 1.35], [0.62, 1.28], [0, 1.28]], 0, 0, 0, 30), turned(water, [[0, 1.31], [0.66, 1.31], [0, 1.32]], 0, 0, 0, 26), turned(pale, [[0, 1.28], [0.1, 1.3], [0.07, 1.4], [0.11, 1.5], [0, 1.52]], 0, 0, 0, 14),
  ] as Piece[],
  // The jet, and the threads that fall from the upper bowl.
  water: [
    turned('#bfe9ef', [[0, 1.48], [0.045, 1.5], [0.035, 1.85], [0.06, 2.0], [0.05, 2.07], [0, 2.1]], 0, 0, 0, 10), ...spin(6, (a) => [tube('#bfe9ef', [[Math.cos(a) * 0.03, 2.02, Math.sin(a) * 0.03, 0.022], [Math.cos(a) * 0.2, 2.06, Math.sin(a) * 0.2, 0.022], [Math.cos(a) * 0.36, 1.8, Math.sin(a) * 0.36, 0.02], [Math.cos(a) * 0.42, 1.33, Math.sin(a) * 0.42, 0.012]], { sides: 6 })]),
    ...spin(9, (a) => [tube('#a9dfe8', [[Math.cos(a) * 0.74, 1.36, Math.sin(a) * 0.74, 0.018, 0.03], [Math.cos(a) * 0.88, 1.24, Math.sin(a) * 0.88, 0.02, 0.028], [Math.cos(a) * 0.95, 0.85, Math.sin(a) * 0.95, 0.018], [Math.cos(a) * 0.97, 0.46, Math.sin(a) * 0.97, 0.012]], { sides: 6 })]),
  ] as Piece[],
})
/** A cloth flag that stirs: it hangs from x = 0 toward +x, its top at y = 0. `tail` cuts a swallow tail. */
export const wavingFlag = (hex: string, w: number, h: number, tail = 0, seed = 0): Piece[] => [sheet(hex, (u, v) => { const out = u * (1 - tail * (1 - Math.abs(v - 0.5) * 2)); return [out * w, -v * h - Math.sin(u * 4) * h * 0.04, Math.sin(u * 6 + seed) * w * 0.07 * u] }, 10, tail ? 6 : 3, 0.018)]
export const flagPole = (h: number, hex = '#ded6c6'): Piece[] => [turned('#b9ad9d', [[0, 0], [0.16, 0], [0.16, 0.05], [0.09, 0.1], [0, 0.1]], 0, 0, 0, 14), turned(hex, [[0, 0.08], [0.052, 0.08], [0.034, h - 0.05], [0, h - 0.05]], 0, 0, 0, 10), egg('#e8b23f', 0, h, 0, 0.12, 0.12, 0.12)]
/** A pitched roof over a board, its ridge along x at y = 0.2. */
export const boardRoof = (w: number, d: number, hex: string): Piece[] => [
  ...both((s) => [sheet(hex, (u, v) => { const x = (u - 0.5) * w; return [s > 0 ? x : -x, 0.2 * (1 - v ** 0.8) - 0.02 + 0.02 * v * v, s * v * d / 2] }, 6, 4, 0.045)]), tube(shade(hex, 1.15), [[-w / 2 - 0.02, 0.21, 0, 0.04], [w / 2 + 0.02, 0.21, 0, 0.04]], { sides: 9 }),
]
export const post = (hex: string, h: number, r: number): Piece[] => [turned(hex, [[0, 0], [r * 1.25, 0], [r * 1.15, 0.08], [r, 0.12], [r, h - 0.04], [r * 1.2, h - 0.02], [r * 0.9, h + 0.05], [0, h + 0.08]], 0, 0, 0, 10)]
/** A checked cloth on the grass with a wicker basket, apples and cups. */
export const picnic = (red = '#d34b3f', wicker = '#a9704a'): Piece[] => [
  sheet(red, (u, v) => { const x = (u - 0.5) * 2, z = (v - 0.5) * 1.6; return [-x, 0.02 + Math.max(0, Math.sin(x * 5 + z * 3)) * 0.014, z] }, 14, 10, 0.012),
  ...[-3, -1, 1, 3].map((i) => sheet('#f4efe3', (u, v) => { const x = i * 0.25 + (u - 0.5) * 0.12, z = (v - 0.5) * 1.6; return [-(-x), 0.028 + Math.max(0, Math.sin(x * 5 + z * 3)) * 0.014, -z] }, 1, 10, 0.01)), ...[-1, 0, 1].map((i) => sheet('#f4efe3', (u, v) => { const x = (u - 0.5) * 2, z = i * 0.5 + (v - 0.5) * 0.12; return [-x, 0.031 + Math.max(0, Math.sin(x * 5 + z * 3)) * 0.014, z] }, 14, 1, 0.01)),
  ...[{ y: 0.03, r: 1 }, { y: 0.09, r: 1.04 }, { y: 0.15, r: 1.07 }, { y: 0.21, r: 1.1 }].map(({ y, r }, i) => tube(i % 2 ? wicker : shade(wicker, 0.88), [[0.5, y, 0.45, 0.24 * r, 0.17 * r], [0.5, y + 0.065, 0.45, 0.245 * r, 0.175 * r]], { sides: 20, square: 3, ends: 0.12 })),
  tube(shade(wicker, 0.8), [[0.28, 0.26, 0.45, 0.02], [0.32, 0.45, 0.45, 0.02], [0.5, 0.54, 0.45, 0.02], [0.68, 0.45, 0.45, 0.02], [0.72, 0.26, 0.45, 0.02]], { sides: 7, smooth: 3 }), ...[[0.42, 0.42], [0.55, 0.5], [0.57, 0.38]].map(([x, z], i) => egg(i ? '#c63f33' : '#7fae4a', x, 0.3, z, 0.12, 0.115, 0.12, undefined, 9)),
  turned('#f4efe3', [[0, 0], [0.13, 0], [0.18, 0.02], [0.18, 0.03], [0, 0.015]], -0.35, 0.045, 0.1, 18), egg('#e8b23f', -0.38, 0.1, 0.08, 0.11, 0.07, 0.15, undefined, 9), egg('#e8b23f', -0.3, 0.1, 0.14, 0.11, 0.07, 0.15, [0, 0.6, 0], 9), ...[[0.05, -0.35], [-0.2, -0.45]].map(([x, z]) => turned('#8fd0c0', [[0, 0], [0.045, 0], [0.055, 0.11], [0.045, 0.1], [0, 0.03]], x, 0.045, z, 12)),
]
/** A small tiled house, w by d, its door in the -z side. */
export const cottage = (w: number, d: number, wall: string, roof = '#b05a45', dark = '#5d3829', door = '#6b4b32', glass = '#9ec6e0'): Piece[] => {
  const f = -d / 2, trim = '#f4efe3'
  const window = (x: number, y: number) => [plate(trim, x, y, f - 0.03, 1.06, 1.06, 0.1), plate(glass, x, y, f - 0.07, 0.88, 0.88, 0.05), plate(trim, x, y, f - 0.09, 0.05, 0.88, 0.05), plate(trim, x, y, f - 0.09, 0.88, 0.05, 0.05), plate(trim, x, y - 0.58, f - 0.1, 1.2, 0.08, 0.24), trough('#b06a4a', 0.95, 0.17, 0.2, 1.1, 0)].map((piece, i) => i === 5 ? { ...piece, shape: placed(piece.shape, x, y - 0.55, f - 0.15) } : piece)
  return [
    plate(wall, 0, 1.5, 0, w, 3, d), plate(shade(wall, 0.82), 0, 0.16, 0, w + 0.1, 0.32, d + 0.1), plate(trim, 0, 2.96, 0, w + 0.24, 0.12, d + 0.24), ...hipRoof(w + 0.6, d + 0.6, 1.15, roof).map(({ hex, shape }) => ({ hex, shape: placed(shape, 0, 3.05, 0) })),
    plate(dark, 1.4, 3.85, 0.9, 0.42, 1.0, 0.42), plate(shade(dark, 1.3), 1.4, 4.36, 0.9, 0.54, 0.1, 0.54), turned(dark, [[0, 0], [0.1, 0], [0.12, 0.16], [0, 0.16]], 1.4, 4.4, 0.9, 12),
    plate(trim, 0, 0.98, f - 0.03, 1.2, 1.94, 0.1), plate(door, 0, 0.94, f - 0.08, 1.0, 1.84, 0.08), ...[1.32, 0.52].flatMap((y) => both((s) => [plate(shade(door, 1.18), s * 0.22, y, f - 0.12, 0.32, 0.6, 0.05)])), egg('#e8b23f', 0.4, 0.92, f - 0.15, 0.08, 0.08, 0.08, undefined, 8), plate('#b9ad9d', 0, 0.06, f - 0.35, 1.4, 0.12, 0.6),
    ...window(-1.55, 1.75), ...window(1.55, 1.75),
    // Shuttered windows on the other three sides, and a rain pipe at a back corner.
    ...([[-w / 2, -0.95, -1], [-w / 2, 0.95, -1], [w / 2, -0.95, 1], [w / 2, 0.95, 1]] as const).flatMap(([x, z, s]) => shutters(trim, shade(door, 1.25), dark, 0.95, 1.1).map(({ hex, shape }) => ({ hex, shape: placed(shape, x + s * 0.02, 1.7, z, [0, s * Math.PI / 2, 0]) }))),
    ...[-1.3, 1.3].flatMap((x) => shutters(trim, shade(door, 1.25), dark, 0.95, 1.1).map(({ hex, shape }) => ({ hex, shape: placed(shape, x, 1.7, d / 2 + 0.02) }))), ...downpipe(2.9, '#cdbfa8').map(({ hex, shape }) => ({ hex, shape: placed(shape, w / 2 - 0.3, 0, d / 2) })), ...both((s) => Array.from({ length: 5 }, (_, i) => [egg('#4b7f45', s * 1.55 + (i - 2) * 0.17, 1.4, f - 0.17, 0.22, 0.18, 0.2, undefined, 7), egg(['#f2a7c3', '#ffe08a', '#e8513a'][i % 3], s * 1.55 + (i - 2) * 0.17, 1.5, f - 0.22, 0.09, 0.08, 0.09, undefined, 6)]).flat()),
  ]
}
/** A letter box on its post. */
export const mailbox = (hex = '#d34b3f', iron = '#8d9aa8'): Piece[] => [tube(iron, [[0, 0, 0, 0.05], [0, 0.62, 0, 0.045]], { sides: 9, ends: 0 }), sheet(hex, (u, v) => { const a = u * Math.PI; return [Math.cos(a) * 0.14, 0.72 + Math.sin(a) * 0.14, (v - 0.5) * 0.42] }, 12, 2, 0.02), plate(hex, 0, 0.67, 0, 0.29, 0.12, 0.42), ...both((s) => [turned(shade(hex, 0.85), [[0, 0], [0.14, 0], [0, 0.012]], 0, 0, 0, 16)].map(({ hex: tone, shape }) => ({ hex: tone, shape: placed(shape, 0, 0.72, s * 0.21, [Math.PI / 2, 0, 0]) }))), tube('#e8b23f', [[0.16, 0.74, 0.08, 0.012], [0.16, 0.95, 0.08, 0.012]], { sides: 5 }), egg('#e8b23f', 0.16, 0.92, 0.11, 0.02, 0.08, 0.1, undefined, 6)]
/** The bus shelter: a curved roof on two posts, a glass back and a slatted seat. Its open side is -z. */
export const busShelter = (iron: string, glass = '#dfe8e4', wood = '#a9704a'): Piece[] => [
  ...both((s) => [tube(iron, [[s * 1.2, 0, 0.32, 0.055], [s * 1.2, 1.9, 0.32, 0.05], [s * 1.2, 2.28, 0.2, 0.045], [s * 1.2, 2.42, -0.2, 0.04], [s * 1.2, 2.36, -0.62, 0.028]], { sides: 9, smooth: 3 }), turned(iron, [[0, 0], [0.12, 0], [0.12, 0.04], [0.06, 0.09], [0, 0.09]], s * 1.2, 0, 0.32, 12)]),
  sheet(iron, (u, v) => { const z = 0.42 - v * 1.14; return [(u - 0.5) * 2.75, 2.42 - (z + 0.2) ** 2 * 0.42, -(-z)] }, 4, 10, 0.05), tube(iron, [[-1.2, 0.36, 0.32, 0.03], [1.2, 0.36, 0.32, 0.03]], { sides: 8 }), tube(iron, [[-1.2, 1.78, 0.32, 0.03], [1.2, 1.78, 0.32, 0.03]], { sides: 8 }), plate(glass, 0, 1.07, 0.32, 2.3, 1.36, 0.03),
  ...[-0.13, 0, 0.13].map((z) => tube(wood, [[-0.95, 0.48, z, 0.055, 0.024], [0.95, 0.48, z, 0.055, 0.024]], { sides: 10, square: 3.4, ends: 0.3 })), ...both((s) => [tube(iron, [[s * 0.7, 0, 0, 0.03], [s * 0.7, 0.45, 0, 0.03]], { sides: 8 }), tube(iron, [[s * 0.7, 0.44, -0.17, 0.022], [s * 0.7, 0.44, 0.17, 0.022]], { sides: 7 })]),
  tube(iron, [[1.55, 0, -0.1, 0.035], [1.55, 2.2, -0.1, 0.03]], { sides: 8 }), { hex: '#ffcb56', shape: placed(turned('', [[0, -0.02], [0.2, -0.02], [0.2, 0.02], [0, 0.02]], 0, 0, 0, 20).shape, 1.55, 2.3, -0.1, [Math.PI / 2, 0, 0]) }, { hex: iron, shape: placed(ringData(0.2, 0.02, 20), 1.55, 2.3, -0.1, [Math.PI / 2, 0, 0]) },
]
/** The sweet-soup cart: a box on spoked wheels under a scalloped canopy, with its pots. Pushed along +z. */
export const cheCart = (wood = '#c98a4b', cloth = '#e46f6f', pot = '#d9d2c2'): Piece[] => [
  plate(wood, 0, 0.56, 0.7, 0.84, 0.46, 1.24), plate(shade(wood, 0.8), 0, 0.8, 0.7, 0.94, 0.06, 1.34), ...both((s) => [
    ...[0.32, 0.7, 1.08].map((z) => plate(shade(wood, 1.14), s * 0.425, 0.56, z, 0.02, 0.3, 0.3)), { hex: '#403b42', shape: placed(ringData(0.26, 0.03, 24), s * 0.49, 0.29, 0.78, [0, 0, Math.PI / 2]) }, ...spin(8, (a) => [tube(shade(wood, 0.8), [[s * 0.49, 0.29, 0.78, 0.014], [s * 0.49, 0.29 + Math.cos(a) * 0.25, 0.78 + Math.sin(a) * 0.25, 0.012]], { sides: 5 })]), egg('#403b42', s * 0.5, 0.29, 0.78, 0.09, 0.1, 0.1, undefined, 9),
    tube('#8a5a3b', [[s * 0.36, 0.72, 0.1, 0.024], [s * 0.36, 0.9, -0.14, 0.024], [s * 0.36, 0.94, -0.28, 0.026]], { sides: 7 }), ...[0.14, 1.26].map((z) => tube('#f4efe3', [[s * 0.4, 0.8, z, 0.02], [s * 0.4, 1.62, z, 0.018]], { sides: 7 })), tube('#6b4b32', [[s * 0.3, 0.42, 1.18, 0.024], [s * 0.3, 0.02, 1.22, 0.02]], { sides: 6 }),
  ]),
  sheet(cloth, (u, v) => { const x = (u - 0.5) * 1.14, z = 0.7 + (v - 0.5) * 1.56; return [-x, 1.62 + 0.24 * Math.cos(x * 2.5) * Math.cos((z - 0.7) * 1.75), z] }, 12, 14, 0.035),
  ...both((s) => [sheet('#fff8e8', (u, v) => [s * 0.572, 1.655 - v * (0.1 + 0.05 * Math.abs(Math.sin(u * Math.PI * 7))), 0.7 + s * (0.5 - u) * 1.54], 28, 1, 0.02)]),
  ...[[-0.17, 0.42], [0.2, 0.42], [-0.17, 0.82], [0.2, 0.82]].flatMap(([x, z], i) => [turned(pot, [[0, 0.82], [0.13, 0.82], [0.15, 0.86], [0.15, 1.02], [0.165, 1.04], [0.14, 1.05], [0.13, 0.99], [0, 0.99]], x, 0, z, 16), turned(['#7fae4a', '#a34b5c', '#f4efe3', '#e8a13f'][i], [[0, 0.99], [0.13, 0.99], [0, 1.03]], x, 0, z, 14)]), ...[0, 1, 2].map((i) => turned('#f4efe3', [[0, 0], [0.04, 0], [0.085, 0.05], [0.08, 0.055], [0, 0.02]], -0.2 + i * 0.2, 0.83 + (i === 1 ? 0.03 : 0), 1.14, 12)),
]
/** A walking frame, open toward -z. */
export const walkingFrame = (metal = '#cfe2f3', rubber = '#5a5f66'): Piece[] => [
  ...both((s) => [tube(metal, [[s * 0.32, 0.03, 0.44, 0.017], [s * 0.31, 0.9, 0.4, 0.017], [s * 0.31, 0.98, 0.33, 0.017], [s * 0.31, 0.98, 0.1, 0.017], [s * 0.31, 0.9, 0.05, 0.017], [s * 0.33, 0.03, 0.0, 0.017]], { sides: 7, smooth: 3 }), tube(rubber, [[s * 0.31, 0.985, 0.31, 0.025], [s * 0.31, 0.985, 0.13, 0.025]], { sides: 8 }), tube(metal, [[s * 0.315, 0.45, 0.42, 0.012], [s * 0.32, 0.45, 0.02, 0.012]], { sides: 6 }), ...[0.44, 0].map((z) => turned(rubber, [[0, 0], [0.03, 0], [0.024, 0.06], [0, 0.06]], s * 0.325, 0, z, 9))]),
  tube(metal, [[-0.31, 0.72, 0.405, 0.014], [0.31, 0.72, 0.405, 0.014]], { sides: 7 }), tube(metal, [[-0.31, 0.38, 0.42, 0.014], [0.31, 0.38, 0.42, 0.014]], { sides: 7 }),
]
/** A crate of slats, open at the top. */
export const crate = (w: number, h: number, hex = '#a9704a'): Piece[] => [
  ...[0, 1, 2].flatMap((i) => { const y = h * (0.17 + i * 0.32); return [...both((s) => [plate(i % 2 ? hex : shade(hex, 1.08), 0, y, s * w / 2, w, h * 0.24, 0.035)]), ...both((s) => [plate(i % 2 ? shade(hex, 0.94) : hex, s * w / 2, y, 0, 0.035, h * 0.24, w)])] }), ...both((s) => both((t) => [plate(shade(hex, 0.8), s * w * 0.45, h * 0.5, t * w * 0.45, 0.05, h, 0.05)])), plate(shade(hex, 0.7), 0, 0.03, 0, w * 0.96, 0.04, w * 0.96),
]
/** A portable stereo, 0.78 wide, its speakers to -z. */
export const stereo = (body: string, screen: string, metal = '#cfe2f3'): Piece[] => [
  tube(body, [[-0.3, 0.21, 0, 0.13, 0.2], [0.3, 0.21, 0, 0.13, 0.2]], { sides: 20, square: 5, ends: 0.6 }), plate(screen, 0, 0.29, -0.13, 0.2, 0.1, 0.03), tube(metal, [[-0.27, 0.38, 0, 0.016], [-0.24, 0.52, 0, 0.016], [0.24, 0.52, 0, 0.016], [0.27, 0.38, 0, 0.016]], { sides: 7 }), tube(metal, [[0.26, 0.4, 0.06, 0.007], [0.42, 0.78, 0.06, 0.005]], { sides: 5 }),
  ...both((s) => [{ hex: metal, shape: placed(ringData(0.12, 0.014, 20), s * 0.25, 0.21, -0.13, [Math.PI / 2, 0, 0]) }, egg('#6d675e', s * 0.25, 0.21, -0.12, 0.2, 0.2, 0.07), egg(metal, s * 0.25, 0.21, -0.15, 0.06, 0.06, 0.03, undefined, 8)]), ...[-0.06, 0, 0.06].map((x) => egg(metal, x, 0.14, -0.13, 0.04, 0.04, 0.03, undefined, 7)),
]
/** A star that shines as a small round spark. */
export const spark = (size: number): Piece[] => [egg('#ffffff', 0, 0, 0, size, size, size, undefined, 7)]
