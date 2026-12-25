// The small things of the world, each in its own real shape: crockery, food, plants, sea life,
// vehicles. Every item stands on y = 0 round x = z = 0 and faces +z unless it says otherwise.
import { armPieces, headHeight, headPieces, legPieces, shade, shoulder, torsoPieces, type PersonLook, type Piece } from './peopleShapes'
import { drumData, eggData, loftData, placed, ringData, turnedData, type Ring, type Shape } from './roundShapes'
import { block as square, cuts, solid } from './blockShapes'
import { bar as strap, spun as worn } from './squareShapes'
import { easedBoxData } from './boxShapes'

type Turn = readonly [number, number, number]
const at = (hex: string, shape: Shape, x = 0, y = 0, z = 0, turn?: Turn): Piece => ({ hex, shape: placed(shape, x, y, z, turn) })
const egg = (hex: string, x: number, y: number, z: number, w: number, h: number, d: number, turn?: Turn, sides?: number) => at(hex, eggData(w, h, d, sides), x, y, z, turn)
const tube = (hex: string, rings: readonly Ring[], look?: Parameters<typeof loftData>[1]): Piece => ({ hex, shape: loftData(rings, look) })
const turned = (hex: string, profile: readonly (readonly [number, number])[], x = 0, y = 0, z = 0, sides?: number) => at(hex, turnedData(profile, sides), x, y, z)
const box = (hex: string, x: number, y: number, z: number, w: number, h: number, d: number, turn?: Turn) => at(hex, easedBoxData(w, h, d), x, y, z, turn)
const sides = [-1, 1] as const
const both = (make: (side: 1 | -1) => Piece[]) => sides.flatMap(make)

export const move = (pieces: readonly Piece[], x: number, y: number, z: number, yaw = 0, size = 1): Piece[] => pieces.map(({ hex, shape }) => ({
  hex, shape: placed(size === 1 ? shape : { ...shape, positions: shape.positions.map((v) => v * size) }, x, y, z, [0, yaw, 0]),
}))

/** The same pieces on the other side of x = 0. */
export const mirrored = (pieces: readonly Piece[]): Piece[] => pieces.map(({ hex, shape }) => {
  const flip = (list: number[]) => list.map((v, i) => i % 3 ? v : -v)
  const indices = shape.indices.slice()
  for (let i = 0; i < indices.length; i += 3) [indices[i + 1], indices[i + 2]] = [indices[i + 2], indices[i + 1]]
  return { hex, shape: { positions: flip(shape.positions), normals: flip(shape.normals), uvs: shape.uvs, indices } }
})

// --- Crockery and food ---
export const bowl = (r: number, hex = '#f4efe3', inside?: string): Piece[] => [
  turned(hex, [[0, 0], [r * 0.45, 0], [r * 0.48, r * 0.12], [r * 0.82, r * 0.42], [r, r * 0.82], [r * 0.93, r * 0.84], [r * 0.8, r * 0.62], [0, r * 0.6]]),
  ...(inside ? [turned(inside, [[r * 0.84, r * 0.68], [0, r * 0.72]])] : []),
]
/** Broth, noodles, slices of beef and green onion. */
export const phoBowl = (r: number): Piece[] => [
  ...bowl(r, '#f4efe3', '#d9a066'),
  ...[0, 1, 2, 3].map((i) => tube('#f7ecd0', [[-r * 0.5 + i * r * 0.1, r * 0.73, -r * 0.3 + i * r * 0.16, r * 0.05], [-r * 0.1, r * 0.8, i * r * 0.1, r * 0.055], [r * 0.45 - i * r * 0.12, r * 0.73, r * 0.3 - i * r * 0.1, r * 0.05]], { sides: 5 })),
  ...[0, 1, 2].map((i) => egg('#a8604a', r * (0.22 - i * 0.2), r * 0.79, r * (-0.28 + i * 0.12), r * 0.42, r * 0.1, r * 0.3, [0.1, i, 0.12], 8)),
  ...[0, 1, 2, 3, 4].map((i) => egg('#6f9c4b', Math.cos(i * 2.3) * r * 0.42, r * 0.81, Math.sin(i * 2.3) * r * 0.42, r * 0.13, r * 0.06, r * 0.13, undefined, 6)),
]
export const cup = (r: number, hex = '#f4efe3', drink = '#b98a4a'): Piece[] => [
  turned(hex, [[0, 0], [r * 0.7, 0], [r * 0.95, r * 0.5], [r, r * 1.6], [r * 0.86, r * 1.6], [r * 0.82, r * 1.3], [0, r * 1.3]]),
  turned(drink, [[r * 0.84, r * 1.36], [0, r * 1.37]]),
]
export const teapot = (r: number, hex = '#f2e6cf', trim = '#d9a27c'): Piece[] => [
  turned(hex, [[0, 0], [r * 0.6, 0], [r * 0.95, r * 0.4], [r, r * 0.75], [r * 0.8, r * 1.2], [r * 0.45, r * 1.4], [0, r * 1.4]]),
  turned(trim, [[r * 0.5, r * 1.36], [r * 0.4, r * 1.5], [r * 0.1, r * 1.56], [r * 0.16, r * 1.72], [0, r * 1.78]]),
  tube(hex, [[r * 0.8, r * 0.6, 0, r * 0.2], [r * 1.25, r * 0.85, 0, r * 0.14], [r * 1.5, r * 1.3, 0, r * 0.09]]),
  tube(trim, [[-r * 0.8, r * 1.1, 0, r * 0.08], [-r * 1.35, r * 1.15, 0, r * 0.08], [-r * 1.4, r * 0.6, 0, r * 0.08], [-r * 0.9, r * 0.4, 0, r * 0.08]]),
]
/** A cooking pot with a lid and two ears. */
export const pot = (r: number, h: number, hex = '#9aa3a0', open = false): Piece[] => [
  turned(hex, [[0, 0], [r * 0.9, 0], [r, h * 0.12], [r, h * 0.94], [r * 1.05, h], [r * 0.93, h], [r * 0.9, h * 0.84], [0, h * 0.84]]),
  ...(open ? [turned('#d9a066', [[r * 0.92, h * 0.86], [0, h * 0.88]])]
    : [turned(shade(hex, 1.16), [[r * 1.04, h], [r * 0.95, h * 1.06], [r * 0.4, h * 1.2], [0, h * 1.22]]), turned('#3c4148', [[r * 0.07, h * 1.2], [r * 0.14, h * 1.32], [0, h * 1.36]])]),
  ...both((s) => [tube(shade(hex, 0.75), [[s * r * 0.98, h * 0.7, -r * 0.3, r * 0.07], [s * r * 1.28, h * 0.74, 0, r * 0.07], [s * r * 0.98, h * 0.7, r * 0.3, r * 0.07]])]),
]
/** Curls of steam, for a glowing batch. */
export const steam = (hex: string, h: number): Piece[] => [0, 1, 2].map((i) => {
  const x = (i - 1) * h * 0.24, r = h * (0.055 + (i % 2) * 0.02)
  return tube(hex, [[x, 0, 0, r * 0.5], [x + h * 0.08, h * 0.3, 0, r], [x - h * 0.06, h * 0.62, 0, r * 0.8], [x + h * 0.05, h * (0.86 + (i % 2) * 0.16), 0, r * 0.2]], { sides: 7 })
})
export const bottle = (r: number, h: number, hex: string, label = '#fff0cb', cap = '#3c4148'): Piece[] => [
  turned(hex, [[0, 0], [r * 0.9, 0], [r, h * 0.05], [r, h * 0.6], [r * 0.8, h * 0.72], [r * 0.38, h * 0.82], [r * 0.38, h * 0.93], [0, h * 0.93]]),
  turned(label, [[r * 1.02, h * 0.2], [r * 1.02, h * 0.5]]),
  turned(cap, [[r * 0.44, h * 0.92], [r * 0.44, h], [0, h]]),
]
/** The goods on a shop shelf: a tin, a jar, a carton or a bottle by turns. */
export const goods = (i: number, hex: string): Piece[] => i % 4 === 0 ? [
  turned(hex, [[0, 0], [0.105, 0], [0.105, 0.26], [0.095, 0.275], [0, 0.275]]), turned('#fff6e0', [[0.107, 0.08], [0.107, 0.19]]),
] : i % 4 === 1 ? [
  turned(hex, [[0, 0], [0.1, 0], [0.118, 0.03], [0.118, 0.17], [0.085, 0.225], [0, 0.225]]), turned('#b8503f', [[0.092, 0.222], [0.092, 0.268], [0.08, 0.28], [0, 0.28]]),
] : i % 4 === 2 ? [box(hex, 0, 0.155, 0, 0.2, 0.31, 0.13), box('#fff6e0', 0, 0.16, 0.063, 0.13, 0.13, 0.012)]
  : bottle(0.07, 0.32, hex)
/** A fish on a plate. */
export const platter = (r: number, hex = '#f6efdc'): Piece[] => [
  turned(hex, [[0, 0], [r * 0.6, 0], [r, r * 0.14], [r * 0.96, r * 0.17], [r * 0.62, r * 0.07], [0, r * 0.07]]),
  ...move(fish('#e8876a', '#d9685a'), 0, r * 0.2, 0, 0.5, r * 1.35),
]
export const stool = (r: number, h: number, hex = '#5d4029', seat = hex): Piece[] => [
  turned(seat, [[0, h * 0.86], [r * 0.9, h * 0.86], [r, h * 0.92], [r * 0.94, h * 0.99], [0, h]]),
  ...[0, 1, 2, 3].map((i) => { const a = Math.PI / 4 + i * Math.PI / 2; return tube(shade(hex, 0.9), [[Math.cos(a) * r * 0.62, h * 0.88, Math.sin(a) * r * 0.62, r * 0.12], [Math.cos(a) * r * 0.9, 0, Math.sin(a) * r * 0.9, r * 0.09]], { sides: 6, ends: 0.2 }) }),
  at(shade(hex, 0.9), ringData(r * 0.74, r * 0.06), 0, h * 0.4, 0),
]
export const dumbbell = (hex = '#3c4148', weight = '#6d675e'): Piece[] => [
  tube(hex, [[-0.13, 0.055, 0, 0.018], [0.13, 0.055, 0, 0.018]]),
  ...both((s) => [at(weight, drumData(0.11, 0.05, 0.11), s * 0.11, 0.055, 0, [0, 0, Math.PI / 2]), at(shade(weight, 0.8), drumData(0.08, 0.035, 0.08), s * 0.15, 0.055, 0, [0, 0, Math.PI / 2])]),
]
/** A terracotta pot with arching leaves. */
export const pottedPlant = (r: number, h: number, hex = '#b06a4a', dark = '#2f5a34', light = '#6f9c4b', count = 13): Piece[] => [
  turned(hex, [[0, 0], [r * 0.68, 0], [r * 0.9, h * 0.8], [r, h * 0.8], [r, h], [r * 0.86, h], [r * 0.82, h * 0.88], [0, h * 0.88]]),
  turned('#5d4029', [[r * 0.84, h * 0.9], [0, h * 0.94]]),
  ...Array.from({ length: count }, (_, i) => {
    const a = i * 2.4, reach = r * (0.75 + (i % 4) * 0.24), top = h + r * (2 - (i % 4) * 0.34), c = Math.cos(a), s = Math.sin(a)
    return leaf(i % 3 ? dark : light, [[c * r * 0.12, h * 0.9, s * r * 0.12], [c * reach * 0.55, top, s * reach * 0.55], [c * reach * 1.25, top - r * 0.45, s * reach * 1.25]], r * 0.27)
  }),
]
/** One leaf bent through three points: pointed at both ends, thin through. */
function leaf(hex: string, [a, b, c]: readonly (readonly [number, number, number])[], wide: number): Piece {
  const mid = (p: readonly number[], q: readonly number[], t: number) => p.map((v, k) => v + (q[k] - v) * t) as [number, number, number]
  return tube(hex, [[...a, wide * 0.16, wide * 0.1], [...mid(a, b, 0.7), wide * 0.85, wide * 0.14], [...b, wide, wide * 0.14], [...mid(b, c, 0.6), wide * 0.6, wide * 0.1], [...c, wide * 0.05]], { sides: 6, smooth: 1, ends: 0.2 })
}

// --- Out in the street ---
export const hydrant = (hex = '#c6533f', trim = '#e07a5f'): Piece[] => [
  turned(hex, [[0, 0], [0.17, 0], [0.17, 0.05], [0.12, 0.07], [0.12, 0.44], [0.15, 0.46], [0.15, 0.5], [0.12, 0.52], [0.1, 0.6], [0.05, 0.655], [0, 0.665]]),
  turned(trim, [[0.045, 0.65], [0.045, 0.7], [0, 0.71]]),
  ...both((s) => [at(trim, drumData(0.12, 0.09, 0.12), s * 0.145, 0.37, 0, [0, 0, Math.PI / 2])]),
  at(trim, drumData(0.15, 0.1, 0.15), 0, 0.35, 0.14, [Math.PI / 2, 0, 0]),
]
/** A step-through scooter, 1.7 m long, its front towards -x. */
export const scooter = (paint = '#5c9a92', seat = '#40484c'): Piece[] => [
  ...both((s) => [
    at('#2b2f33', ringData(0.205, 0.068, 18, 8), s * 0.62, 0.273, 0, [Math.PI / 2, 0, 0]),
    at('#c9cdd0', drumData(0.28, 0.07, 0.28), s * 0.62, 0.273, 0, [Math.PI / 2, 0, 0]),
  ]),
  // The rear body swells over the wheel, the floor runs low, the shield rises to the bars.
  tube(paint, [[0.86, 0.6, 0, 0.05, 0.07], [0.7, 0.62, 0, 0.13, 0.13], [0.42, 0.56, 0, 0.17, 0.17], [0.16, 0.42, 0, 0.13, 0.12]], { sides: 14 }),
  tube(paint, [[0.2, 0.31, 0, 0.16, 0.055], [-0.32, 0.29, 0, 0.17, 0.05]], { sides: 12, square: 3 }),
  tube(paint, [[-0.36, 0.3, 0, 0.17, 0.05], [-0.46, 0.55, 0, 0.21, 0.045], [-0.5, 0.86, 0, 0.17, 0.05], [-0.5, 1.02, 0, 0.09, 0.06]], { sides: 14 }),
  tube(paint, [[-0.86, 0.5, 0, 0.07, 0.03], [-0.66, 0.58, 0, 0.1, 0.045], [-0.46, 0.5, 0, 0.08, 0.05]], { sides: 10 }),
  tube('#c9cdd0', [[-0.62, 0.28, 0.09, 0.024], [-0.5, 0.95, 0.02, 0.028]], { sides: 8 }),
  tube(seat, [[0.78, 0.76, 0, 0.1, 0.05], [0.5, 0.75, 0, 0.14, 0.065], [0.2, 0.73, 0, 0.1, 0.05]], { sides: 12 }),
  tube(seat, [[-0.4, 1.06, -0.32, 0.024], [-0.47, 1.05, -0.14, 0.022], [-0.5, 1.02, 0, 0.026], [-0.47, 1.05, 0.14, 0.022], [-0.4, 1.06, 0.32, 0.024]], { sides: 8 }),
  egg('#fff3c8', -0.575, 0.98, 0, 0.08, 0.14, 0.15), egg('#d8432f', 0.88, 0.6, 0, 0.06, 0.08, 0.14),
  ...both((s) => [tube('#8e9499', [[-0.48, 1.05, s * 0.18, 0.008], [-0.52, 1.24, s * 0.26, 0.008]], { sides: 5 }), egg('#40484c', -0.52, 1.27, s * 0.28, 0.03, 0.09, 0.13)]),
  tube('#8e9499', [[0.3, 0.24, 0.14, 0.03], [0.82, 0.3, 0.17, 0.042]], { sides: 8 }),
]
/** An open rowing boat, long in z, with its rim at y = `h`. */
export const rowBoat = (wide: number, long: number, h: number, hull = '#fff0d2', rim = '#2f6fa8', wood = '#c08a55'): Piece[] => {
  const half = long / 2, w = wide / 2
  const line = [[-1, 0.12, 0.34], [-0.86, 0.5, 0.16], [-0.6, 0.86, 0.05], [-0.2, 1, 0], [0.25, 0.99, 0], [0.62, 0.8, 0.06], [0.88, 0.42, 0.2], [1, 0.08, 0.42]] as const
  // A strake is a ribbon that follows the plan of the hull at one height.
  const strake = (hex: string, inset: number, low: number, high: number, thick: number) => both((s) => [
    tube(hex, line.map(([t, plan, rise]): Ring => [s * w * plan * inset, h * (rise * 0.6 + (low + high) / 2), t * half * (0.9 + inset * 0.1), thick, h * (high - low) / 2]), { sides: 8, smooth: 1, ends: 0.5 }),
  ])
  return [
    tube(shade(hull, 0.9), [[0, h * 0.35, -half * 0.94, w * 0.1, h * 0.2], [0, h * 0.18, -half * 0.6, w * 0.66, h * 0.18], [0, h * 0.14, 0, w * 0.8, h * 0.17], [0, h * 0.18, half * 0.62, w * 0.6, h * 0.18], [0, h * 0.4, half * 0.94, w * 0.08, h * 0.2]], { sides: 12 }),
    ...strake(hull, 0.88, 0.08, 0.5, 0.045), ...strake(shade(hull, 0.95), 0.96, 0.4, 0.8, 0.045), ...strake(rim, 1, 0.76, 1, 0.055),
    ...[-0.42, 0.02, 0.45].map((t) => tube(wood, [[-w * 0.86, h * 0.72, t * half, 0.14, 0.035], [w * 0.86, h * 0.72, t * half, 0.14, 0.035]], { sides: 10, square: 4, ends: 0.2 })),
  ]
}
/** An oar lying along z. */
export const oar = (long: number, hex = '#d9a56c'): Piece[] => [
  tube(hex, [[0, 0, -long / 2, 0.022], [0, 0, long * 0.28, 0.024]], { sides: 8 }),
  tube(shade(hex, 1.08), [[0, 0, long * 0.26, 0.025, 0.018], [0, 0, long * 0.36, 0.08, 0.016], [0, 0, long * 0.5, 0.075, 0.012]], { sides: 10, ends: 0.4 }),
]
/** A sun shade on a pole: eight curved panels in turn. */
export const parasol = (r: number, h: number, hex: string, other = '#fff8e8'): Piece[] => [
  tube('#f4efe3', [[0, 0, 0, 0.04], [0, h, 0, 0.034]], { sides: 8 }),
  turned(hex, [[r, h - r * 0.42], [r * 0.97, h - r * 0.4], [r * 0.7, h - r * 0.17], [r * 0.36, h - r * 0.03], [0, h + r * 0.02]], 0, 0, 0, 16),
  turned(other, [[r * 0.5, h - r * 0.082], [r * 0.3, h - r * 0.012], [0, h + r * 0.035]], 0, 0.012, 0, 16),
  turned(shade(hex, 0.8), [[0, h - r * 0.02], [r * 0.36, h - r * 0.07], [r * 0.7, h - r * 0.21], [r, h - r * 0.43]], 0, 0, 0, 16),
  egg(other, 0, h + r * 0.05, 0, 0.11, 0.14, 0.11),
]
/** A folding sun bed with a raised back, long in z. */
export const sunBed = (hex = '#fff8e8', frame = '#a9704a'): Piece[] => [
  tube(hex, [[0, 0.3, -0.75, 0.33, 0.04], [0, 0.3, 0.3, 0.33, 0.045], [0, 0.5, 0.72, 0.33, 0.04], [0, 0.72, 0.98, 0.32, 0.035]], { sides: 14, square: 4 }),
  ...both((s) => [tube(frame, [[s * 0.3, 0.25, -0.78, 0.03], [s * 0.3, 0.25, 0.5, 0.03]], { sides: 7 }), ...[-0.6, 0.4].map((z) => tube(frame, [[s * 0.3, 0.26, z, 0.026], [s * 0.32, 0, z, 0.026]], { sides: 7 }))]),
]
/** A folded-wing gull. */
export const gull = (): Piece[] => [
  tube('#fff5dd', [[0, 0.13, -0.2, 0.03, 0.02], [0, 0.15, -0.08, 0.085, 0.075], [0, 0.17, 0.06, 0.1, 0.095], [0, 0.23, 0.14, 0.062, 0.066], [0, 0.31, 0.16, 0.058, 0.056]], { sides: 12 }),
  ...both((s) => [
    tube('#a4b4c5', [[s * 0.085, 0.2, 0.08, 0.02, 0.055], [s * 0.1, 0.185, -0.06, 0.022, 0.07], [s * 0.05, 0.15, -0.27, 0.012, 0.022]], { sides: 8 }),
    egg('#373443', s * 0.05, 0.325, 0.185, 0.02, 0.026, 0.022, undefined, 6),
    tube('#f9aa49', [[s * 0.035, 0.09, 0, 0.011], [s * 0.038, 0.01, 0.01, 0.01], [s * 0.04, 0.008, 0.06, 0.016, 0.007]], { sides: 5 }),
  ]),
  tube('#fda52f', [[0, 0.305, 0.2, 0.022, 0.022], [0, 0.298, 0.28, 0.009, 0.01]], { sides: 7 }),
]
/** A white swan-like lake duck, sat on the water at y = 0: square and in one piece, like every animal. */
export const lakeDuck = (hex = '#f4efe3', bill = '#e8b23f'): Piece[] => [
  solid(hex, cuts.block, [[-0.03, 0.25, 0.42], [0.05, 0.33, 0.54, 0, -0.03], [0.15, 0.32, 0.52, 0, -0.03], [0.2, 0.25, 0.4, 0, -0.03]], 0.035, [0.02, 0.03]),
  square(hex, cuts.block, [0, 0.19, -0.29], [0.15, 0.09, 0.13], 0.02, [0.45, 0, 0]),
  solid(hex, cuts.block, [[0.1, 0.15, 0.15, 0, 0.15], [0.26, 0.105, 0.105, 0, 0.19], [0.285, 0.15, 0.17, 0, 0.215], [0.4, 0.145, 0.16, 0, 0.215]], 0.022, [0.01, 0.025]),
  square(bill, cuts.block, [0, 0.325, 0.335], [0.082, 0.04, 0.11], 0.011),
  ...both((s) => [
    square('#2b2e33', cuts.block, [s * 0.0745, 0.363, 0.25], [0.008, 0.045, 0.03], 0.003), square('#ffffff', cuts.block, [s * 0.0785, 0.373, 0.256], [0.004, 0.015, 0.011], 0.0015),
    square(shade(hex, 0.93), cuts.block, [s * 0.16, 0.13, -0.05], [0.035, 0.11, 0.33], 0.014, [0.1, 0, 0]),
  ]),
]

// --- In the sea ---
/** A reef fish one unit long, its nose at +z, its middle at the origin. The tail is apart, so it can beat. */
export function fishBody(hex: string, fin = shade(hex, 0.8), belly = shade(hex, 1.2)): Piece[] {
  return [
    tube(hex, [[0, 0, -0.36, 0.03, 0.05], [0, 0.01, -0.18, 0.07, 0.13], [0, 0.015, 0.08, 0.105, 0.195], [0, 0, 0.3, 0.085, 0.14], [0, -0.015, 0.44, 0.045, 0.06]], { sides: 12 }),
    tube(belly, [[0, -0.055, -0.14, 0.05, 0.09], [0, -0.06, 0.1, 0.085, 0.142], [0, -0.05, 0.32, 0.06, 0.085]], { sides: 10 }),
    tube(fin, [[0, 0.14, 0.2, 0.012, 0.03], [0, 0.25, 0.02, 0.014, 0.075], [0, 0.17, -0.22, 0.01, 0.03]], { sides: 7 }),
    tube(fin, [[0, -0.15, 0, 0.011, 0.03], [0, -0.23, -0.1, 0.012, 0.045], [0, -0.13, -0.24, 0.01, 0.02]], { sides: 7 }),
    ...both((s) => [
      egg('#fffdf4', s * 0.073, 0.045, 0.3, 0.035, 0.085, 0.085, undefined, 8), egg('#1f2430', s * 0.087, 0.045, 0.31, 0.02, 0.05, 0.05, undefined, 7),
      tube(fin, [[s * 0.09, -0.03, 0.14, 0.01, 0.03], [s * 0.16, -0.08, 0.0, 0.01, 0.055], [s * 0.17, -0.1, -0.08, 0.006, 0.02]], { sides: 6 }),
    ]),
  ]
}
/** The fish's forked tail, from its root at the origin back to -z. */
export const fishTail = (hex: string): Piece[] => both((s) => [tube(hex, [[0, 0, 0.03, 0.018, 0.03], [0, s * 0.08, -0.09, 0.016, 0.055], [0, s * 0.2, -0.24, 0.008, 0.03]], { sides: 7 })])
export const fish = (hex: string, fin?: string, belly?: string): Piece[] => [...fishBody(hex, fin, belly), ...move(fishTail(fin ?? shade(hex, 0.8)), 0, 0, -0.34)]

export const starfish = (r: number, hex = '#ff8c42', spots = '#ffd09a'): Piece[] => [0, 1, 2, 3, 4].flatMap((i) => {
  const a = i * Math.PI * 0.4, c = Math.cos(a), s = Math.sin(a)
  return [
    tube(hex, [[0, r * 0.1, 0, r * 0.26, r * 0.2], [c * r * 0.5, r * 0.1, s * r * 0.5, r * 0.2, r * 0.14], [c * r, r * 0.06, s * r, r * 0.07, r * 0.06]], { sides: 8 }),
    ...[0.3, 0.55, 0.78].map((t) => egg(spots, c * r * t, r * (0.29 - t * 0.16), s * r * t, r * 0.1, r * 0.06, r * 0.1, undefined, 5)),
  ]
})
/** A ribbed fan shell, lying on the sand. */
export const shell = (r: number, hex: string): Piece[] => Array.from({ length: 7 }, (_, i) => {
  const a = (i - 3) * 0.3, long = r * (1 - Math.abs(i - 3) * 0.07)
  return tube(i % 2 ? shade(hex, 0.9) : hex, [[0, r * 0.12, -r * 0.4, r * 0.05], [Math.sin(a) * long * 0.7, r * 0.3, Math.cos(a) * long * 0.7 - r * 0.4, r * 0.13], [Math.sin(a) * long * 1.3, r * 0.05, Math.cos(a) * long * 1.3 - r * 0.4, r * 0.15, r * 0.07]], { sides: 6 })
})
/** A smooth, uneven boulder standing on the sand. */
export const boulder = (w: number, h: number, d: number, hex: string, seed = 1): Piece[] => {
  const shape = eggData(w * 1.12, h * 1.35, d * 1.12, w > 1.4 ? 20 : 12), p = shape.positions, n = shape.normals
  for (let i = 0; i < p.length; i += 3) {
    const swell = 1 + 0.09 * Math.sin(n[i] * 3.1 + seed) + 0.08 * Math.sin(n[i + 2] * 3.7 + n[i + 1] * 2 + seed * 2.3)
    p[i] *= swell; p[i + 1] = Math.max(-h * 0.4, p[i + 1] * swell); p[i + 2] *= swell
  }
  return [at(hex, shape, 0, h * 0.38, 0)]
}
/** Branching coral, about 1.3 high. */
export const branchCoral = (hex: string, seed = 0): Piece[] => {
  const pieces: Piece[] = [], tip = shade(hex, 1.25)
  const grow = (x: number, y: number, z: number, a: number, lean: number, long: number, r: number, depth: number) => {
    const c = Math.cos(a), s = Math.sin(a), top: Ring = [x + c * lean * long, y + long, z + s * lean * long, r * 0.66]
    pieces.push(tube(depth ? hex : tip, [[x, y, z, r], [x + c * lean * long * 0.35, y + long * 0.55, z + s * lean * long * 0.35, r * 0.82], top], { sides: 7 }))
    if (depth) for (let i = 0; i < 2 + (depth > 1 ? 1 : 0); i++) grow(top[0], top[1] - r * 0.2, top[2], a + i * 2.2 + seed + depth, 0.65 + i * 0.12, long * 0.72, r * 0.62, depth - 1)
  }
  grow(0, 0, 0, seed, 0.12, 0.34, 0.11, 2)
  return pieces
}
/** Rounded brain coral with a paler crown. */
export const domeCoral = (r: number, hex: string): Piece[] => [
  egg(hex, 0, r * 0.45, 0, r * 2, r * 1.7, r * 1.9, undefined, 14),
  ...Array.from({ length: 14 }, (_, i) => { const v = 0.35 + (i % 4) * 0.27, a = i * 2.4; return egg(shade(hex, 1.16), Math.sin(v) * Math.cos(a) * r * 0.97, r * 0.45 + Math.cos(v) * r * 0.83, Math.sin(v) * Math.sin(a) * r * 0.93, r * 0.3, r * 0.2, r * 0.3, undefined, 6) }),
]
/** Tube sponges in a cluster. */
export const tubeSponge = (h: number, hex: string, lip = '#ffd6b4'): Piece[] => [[0, 0, 1], [0.3, 0.1, 0.72], [-0.24, 0.2, 0.6], [0.05, -0.28, 0.5]].flatMap(([x, z, t]) => [
  turned(hex, [[0.1, 0], [0.12, h * t * 0.5], [0.17, h * t * 0.94], [0.16, h * t], [0.12, h * t], [0.09, h * t * 0.8], [0, h * t * 0.78]], x, 0, z),
  at(lip, ringData(0.145, 0.026, 14), x, h * t, z),
])
/** A ribbon of kelp bending as it rises. */
export const kelp = (h: number, hex: string, seed = 0): Piece[] => {
  const x = (t: number) => Math.sin(t * 4.4 + seed) * h * 0.07, z = (t: number) => Math.cos(t * 3.1 + seed) * h * 0.05
  return [
    tube(shade(hex, 0.85), [0, 0.25, 0.5, 0.75, 1].map((t): Ring => [x(t), t * h, z(t), 0.026 - t * 0.014]), { sides: 6 }),
    ...Array.from({ length: 7 }, (_, i) => {
      const t = 0.12 + i * 0.13, a = i * 2.5 + seed, c = Math.cos(a), s = Math.sin(a), long = h * 0.17 + 0.08
      return leaf(i % 2 ? hex : '#5c9a62', [[x(t), t * h, z(t)], [x(t) + c * long * 0.6, t * h + long * 0.7, z(t) + s * long * 0.6], [x(t) + c * long * 0.9, t * h + long * 1.4, z(t) + s * long * 0.9]], 0.05 + h * 0.016)
    }),
  ]
}
export const anemone = (hex: string, tips = '#f4efe3'): Piece[] => [
  turned(hex, [[0, 0], [0.26, 0], [0.21, 0.14], [0.23, 0.28], [0.18, 0.33], [0, 0.31]]),
  ...Array.from({ length: 13 }, (_, i) => {
    const a = i * 2.4, r = i < 4 ? 0.07 : 0.17, c = Math.cos(a), s = Math.sin(a), out = i < 4 ? 0.05 : 0.15
    return [tube(shade(hex, 1.15), [[c * r, 0.28, s * r, 0.034], [c * (r + out * 0.6), 0.45, s * (r + out * 0.6), 0.03], [c * (r + out), 0.56, s * (r + out), 0.024]], { sides: 6 }), egg(tips, c * (r + out), 0.585, s * (r + out), 0.07, 0.07, 0.07, undefined, 6)]
  }).flat(),
]
/** The ray's body; its wings hang on their own nodes, to beat. */
export const rayBody = (hex = '#7d8fa3'): Piece[] => [
  tube(hex, [[0, 0, -0.85, 0.05, 0.04], [0, 0.03, -0.4, 0.34, 0.12], [0, 0.05, 0.15, 0.5, 0.15], [0, 0.02, 0.62, 0.34, 0.1], [0, 0, 0.86, 0.14, 0.05]], { sides: 14 }),
  tube(shade(hex, 0.85), [[0, 0, -0.8, 0.045], [0, 0.03, -1.7, 0.025], [0, 0.08, -2.6, 0.008]], { sides: 6 }),
  ...both((s) => [egg(hex, s * 0.22, 0.13, 0.55, 0.13, 0.1, 0.15), egg('#1f2430', s * 0.26, 0.15, 0.6, 0.05, 0.055, 0.06, undefined, 6), tube(hex, [[s * 0.16, 0, 0.78, 0.05, 0.03], [s * 0.15, -0.02, 1, 0.02, 0.02]], { sides: 7 })]),
]
/** One wing, its root at the origin, reaching out along +x by 1.4. */
export const rayWing = (hex = '#8fa5ba'): Piece[] => [tube(hex, [[-0.3, 0.02, 0.05, 0.72, 0.08], [0.2, 0.01, 0, 0.6, 0.06], [0.75, 0, -0.14, 0.36, 0.035], [1.25, -0.01, -0.36, 0.1, 0.014]], { sides: 12, ends: 0.3 })]
export const turtle = (hex = '#5c7a45', skin = '#7a9a5c'): Piece[] => [
  egg(hex, 0, 0.24, 0, 0.98, 0.52, 1.22, undefined, 16), egg('#d8c890', 0, 0.14, 0, 0.9, 0.24, 1.12, undefined, 14),
  ...[[0, 0], [0, 0.3], [0, -0.3], [0.24, 0.15], [-0.24, 0.15], [0.24, -0.16], [-0.24, -0.16]].map(([x, z]) => egg(shade(hex, 1.28), x, 0.47 - (x * x + z * z) * 0.95, z, 0.23, 0.05, 0.25, [z * 1.1, 0, -x * 1.5], 6)),
  tube(skin, [[0, 0.2, 0.5, 0.1], [0, 0.26, 0.72, 0.1], [0, 0.29, 0.9, 0.125, 0.115], [0, 0.26, 1.02, 0.08, 0.07]], { sides: 12 }),
  tube(skin, [[0, 0.17, -0.55, 0.05, 0.04], [0, 0.15, -0.76, 0.012]], { sides: 6 }),
  ...both((s) => [
    egg('#1f2430', s * 0.11, 0.32, 0.93, 0.03, 0.055, 0.05, undefined, 6),
    tube(skin, [[s * 0.34, 0.16, 0.38, 0.12, 0.05], [s * 0.72, 0.12, 0.34, 0.15, 0.035], [s * 1.02, 0.1, 0.02, 0.05, 0.02]], { sides: 9 }),
    tube(skin, [[s * 0.32, 0.14, -0.42, 0.1, 0.045], [s * 0.56, 0.1, -0.62, 0.1, 0.03], [s * 0.6, 0.08, -0.78, 0.04, 0.02]], { sides: 8 }),
  ]),
]
export const jellyfish = (hex = '#f2a7d8', arms = '#e88bc4'): Piece[] => [
  turned(hex, [[0.24, 0.02], [0.36, 0.0], [0.37, 0.08], [0.33, 0.25], [0.2, 0.41], [0, 0.46]], 0, 0, 0, 18),
  turned(arms, [[0, 0.16], [0.24, 0.06], [0.34, 0.01]], 0, 0, 0, 18),
  ...Array.from({ length: 8 }, (_, i) => {
    const a = i * Math.PI / 4, c = Math.cos(a), s = Math.sin(a), r = i % 2 ? 0.28 : 0.11, long = i % 2 ? 0.62 : 0.85, w = 0.05
    return tube(i % 2 ? arms : shade(hex, 1.08), [[c * r, 0.06, s * r, i % 2 ? 0.016 : 0.035], [c * r + s * w, -long * 0.35, s * r - c * w, i % 2 ? 0.015 : 0.04], [c * r - s * w, -long * 0.7, s * r + c * w, 0.014], [c * r, -long, s * r, 0.005]], { sides: 6 })
  }),
]
export const crab = (hex = '#e07a4a', claw = '#c65f33'): Piece[] => [
  egg(hex, 0, 0.17, 0, 0.54, 0.24, 0.4, undefined, 14), egg(shade(hex, 1.25), 0, 0.12, 0.03, 0.44, 0.17, 0.35, undefined, 12),
  ...both((s) => [
    tube(hex, [[s * 0.08, 0.24, 0.13, 0.016], [s * 0.09, 0.34, 0.16, 0.013]], { sides: 5 }), egg('#fffdf4', s * 0.09, 0.355, 0.16, 0.062, 0.066, 0.062, undefined, 8), egg('#1f2430', s * 0.092, 0.36, 0.184, 0.034, 0.04, 0.026, undefined, 6),
    tube(claw, [[s * 0.2, 0.16, 0.12, 0.035], [s * 0.36, 0.17, 0.19, 0.036], [s * 0.35, 0.2, 0.31, 0.05]], { sides: 7 }),
    tube(claw, [[s * 0.36, 0.2, 0.3, 0.05], [s * 0.39, 0.22, 0.42, 0.058, 0.05], [s * 0.31, 0.23, 0.53, 0.018]], { sides: 8 }), tube(claw, [[s * 0.33, 0.19, 0.33, 0.03], [s * 0.27, 0.2, 0.42, 0.026], [s * 0.28, 0.21, 0.49, 0.01]], { sides: 6 }),
    ...[-0.02, -0.09, -0.16].map((z) => tube(claw, [[s * 0.2, 0.14, z, 0.022], [s * 0.36, 0.17, z * 1.5, 0.02], [s * 0.45, 0.005, z * 2, 0.009]], { sides: 5 })),
  ]),
]
/** An admiralty anchor, 2.3 high, its shank up. */
export const anchor = (hex = '#4a4f57'): Piece[] => [
  tube(hex, [[0, 0.1, 0, 0.13], [0, 2.1, 0, 0.09]]), at(hex, ringData(0.17, 0.045), 0, 2.33, 0, [Math.PI / 2, 0, 0]),
  tube(shade(hex, 1.15), [[-0.72, 1.85, 0, 0.055], [0.72, 1.85, 0, 0.055]], { sides: 8 }), ...both((s) => [egg(shade(hex, 1.15), s * 0.75, 1.85, 0, 0.17, 0.17, 0.17)]),
  tube(hex, [[-1.1, 0.86, 0, 0.05], [-0.85, 0.36, 0, 0.09], [-0.4, 0.08, 0, 0.12], [0, 0, 0, 0.14], [0.4, 0.08, 0, 0.12], [0.85, 0.36, 0, 0.09], [1.1, 0.86, 0, 0.05]], { sides: 10 }),
  ...both((s) => [tube(hex, [[s * 0.72, 0.56, 0, 0.03, 0.03], [s * 0.88, 0.62, 0, 0.2, 0.04], [s * 1.16, 1.02, 0, 0.02, 0.02]], { sides: 9 })]),
]
/** A stone drum with rounded rims, for columns. */
export const columnDrum = (r: number, h: number, hex: string): Piece[] => [turned(hex, [[0, 0], [r * 0.94, 0], [r, h * 0.08], [r * 0.97, h * 0.5], [r, h * 0.92], [r * 0.94, h], [0, h]])]
/** A barbecue: an oval fire box on legs, bars, embers and skewers. */
export const barbecue = (): Piece[] => [
  tube('#b85842', [[-0.62, 0.86, 0, 0.36, 0.2], [0.62, 0.86, 0, 0.36, 0.2]], { sides: 20, square: 3, ends: 0.7 }),
  box('#37383d', 0, 1.09, 0, 1.6, 0.09, 0.9), box('#ff9a4a', 0, 1.13, 0, 1.4, 0.03, 0.72),
  ...Array.from({ length: 9 }, (_, i) => tube('#8b8f94', [[-0.64 + i * 0.16, 1.17, -0.4, 0.012], [-0.64 + i * 0.16, 1.17, 0.4, 0.012]], { sides: 5 })),
  ...both((s) => [-0.26, 0.26].map((z) => tube('#37383d', [[s * 0.5, 0.75, z, 0.04], [s * 0.62, 0, z * 1.25, 0.03]], { sides: 7 }))),
  ...[0, 1, 2, 3].flatMap((i) => { const x = -0.5 + i * 0.27; return [tube('#e8d2a0', [[x, 1.21, -0.4, 0.009], [x, 1.21, 0.42, 0.009]], { sides: 5 }), ...[-0.24, -0.1, 0.04, 0.18].map((z, k) => egg(['#c9683c', '#7fa862', '#e39a61', '#d8432f'][(k + i) % 4], x, 1.225, z, 0.1, 0.085, 0.12, undefined, 8))] }),
  ...move(fish('#e8876a', '#c65f33'), 0.5, 1.26, 0, 0, 0.62),
]
/** A dock crane, 2.5 high, its hook hanging out over -x. */
export const dockCrane = (): Piece[] => [
  tube('#e6a949', [[-0.62, 0.46, 0, 0.36, 0.2], [0.62, 0.46, 0, 0.36, 0.2]], { sides: 18, square: 4, ends: 0.5 }),
  tube('#315762', [[0.35, 0.62, 0, 0.26, 0.31], [0.35, 1.06, 0, 0.22, 0.27]], { sides: 18, square: 4, ends: 0.4 }),
  tube('#ffe6b0', [[0.12, 0.9, 0, 0.02, 0.17], [0.15, 1.02, 0, 0.02, 0.16]], { sides: 12, square: 4 }),
  tube('#d18b37', [[0, 0.6, 0, 0.13], [0.04, 1.5, 0, 0.1], [0, 2.14, 0, 0.085]], { sides: 12 }),
  tube('#efba55', [[0.42, 2.08, 0, 0.12, 0.1], [0, 2.17, 0, 0.1, 0.09], [-0.55, 2.24, 0, 0.07], [-0.92, 2.2, 0, 0.05]], { sides: 12 }),
  tube('#d18b37', [[0.03, 1.55, 0, 0.035], [-0.5, 2.2, 0, 0.03]], { sides: 7 }),
  at('#253344', drumData(0.2, 0.08, 0.2), -0.9, 2.16, 0, [Math.PI / 2, 0, 0]),
  tube('#55413b', [[-0.99, 2.14, 0, 0.014], [-0.99, 1.62, 0, 0.014]], { sides: 5 }),
  egg('#ef684e', -0.99, 1.52, 0, 0.27, 0.27, 0.27), turned('#fff5e4', [[0.137, 0], [0.137, 0.03]], -0.99, 1.5, 0),
  ...both((s) => [-0.43, 0.43].flatMap((x) => [at('#253344', ringData(0.13, 0.05, 16), x, 0.18, s * 0.38, [Math.PI / 2, 0, 0]), at('#e6a949', drumData(0.18, 0.09, 0.18), x, 0.18, s * 0.38, [Math.PI / 2, 0, 0])])),
]
const seated = (look: PersonLook, bend: number): Piece[] => [
  ...legPieces(look, true), ...torsoPieces(look, 0.02), ...both((s) => move(armPieces(look, s, 0.12, bend), s * shoulder.x, shoulder.y, 0)),
  ...move(headPieces(look), 0, headHeight, 0.02),
]
/** An angler on a bench 0.48 high, in a straw hat, holding a rod out in front. */
export const angler = (shirt: string, seed = 0): Piece[] => [
  ...move(seated({ shirt, pants: '#4b5f7d', skin: '#d9a778', style: Math.round(seed) % 2 ? 'bob' : 'short' }, 1.25), 0, -0.24, 0),
  worn('#edcf79', [[0.46, 1.38], [0.44, 1.355], [0.262, 1.4], [0, 1.4]], 0, 0, 0.02, 20), worn('#edcf79', [[0.46, 1.38], [0.27, 1.43], [0.262, 1.59], [0.2, 1.61], [0, 1.615]], 0, 0, 0.02, 20), worn('#b85842', [[0.276, 1.43], [0.274, 1.48]], 0, 0, 0.02, 20),
  tube('#8a5a3b', [[0.2, 0.62, 0.16, 0.018], [0.12, 1.1, 0.85, 0.013], [0.05, 1.62, 1.75, 0.006]], { sides: 6 }), tube('#f4efe3', [[0.05, 1.62, 1.75, 0.004], [0.05, 0.4, 1.95, 0.004]], { sides: 4 }),
]
/** The cook at the barbecue, in an apron and a tall white hat, with tongs. */
export const cook = (): Piece[] => {
  const look: PersonLook = { shirt: '#fff5e4', pants: '#37383d', skin: '#d9a778' }
  return [
    ...legPieces(look), ...torsoPieces(look), ...move(armPieces(look, 1, 0.1, 1.2), shoulder.x, shoulder.y, 0), ...move(armPieces(look, -1, 0.2, 0.8), -shoulder.x, shoulder.y, 0), ...move(headPieces(look), 0, headHeight, 0),
    strap('#b85842', [[0, 0.52, 0.06, 0.18, 0.1], [0, 0.8, 0.045, 0.184, 0.112], [0, 1.1, 0.04, 0.14, 0.105]], { sides: 14, ends: 0.1 }),
    worn('#ffffff', [[0.262, 1.63], [0.262, 1.76], [0.3, 1.82], [0.31, 1.92], [0.27, 1.99], [0, 2.01]], 0, 0, 0, 16),
    ...both((s) => [tube('#8b8f94', [[0.27, 1.0, 0.27, 0.01], [0.27 + s * 0.035, 1.05, 0.42, 0.01], [0.27 + s * 0.01, 1.08, 0.56, 0.008]], { sides: 5 })]),
  ]
}
/** A bucket with a hooped rim and a handle. */
export const bucket = (r: number, h: number, hex: string, rim = '#fff0d2', inside = '#5e8f9a'): Piece[] => [
  turned(hex, [[0, 0], [r * 0.76, 0], [r, h], [r * 0.9, h], [r * 0.82, h * 0.7], [0, h * 0.7]]), turned(inside, [[r * 0.84, h * 0.74], [0, h * 0.74]]),
  at(rim, ringData(r * 0.99, r * 0.07), 0, h, 0),
  tube('#8b8f94', [[-r, h, 0, r * 0.045], [-r * 0.75, h + r * 0.75, 0.04, r * 0.045], [0, h + r * 1.05, 0.06, r * 0.05], [r * 0.75, h + r * 0.75, 0.04, r * 0.045], [r, h, 0, r * 0.045]], { sides: 5 }),
]
/** A wooden barrel with two iron hoops. */
export const barrel = (r: number, h: number, hex = '#a77b4e', hoop = '#403b42'): Piece[] => [
  turned(hex, [[0, 0], [r * 0.82, 0], [r * 0.95, h * 0.25], [r, h * 0.5], [r * 0.95, h * 0.75], [r * 0.82, h], [r * 0.74, h], [r * 0.74, h * 0.95], [0, h * 0.95]]),
  ...[0.22, 0.78].map((t) => turned(hoop, [[r * 0.95, h * t - 0.025], [r * 0.99, h * t - 0.02], [r * 0.99, h * t + 0.02], [r * 0.95, h * t + 0.025]])),
]
/** A round paper lantern with wooden caps, hanging from y = 0. */
export const lanternCage = (r: number, h: number, hex = '#27373d'): Piece[] => [
  turned(hex, [[0, h], [r * 0.4, h], [r * 1.15, h * 0.86], [r * 1.15, h * 0.8], [0, h * 0.8]]), turned(hex, [[0, 0], [r * 0.9, 0], [r, h * 0.1], [0, h * 0.1]]),
  ...[0, 1, 2, 3].map((i) => { const a = Math.PI / 4 + i * Math.PI / 2; return tube(hex, [[Math.cos(a) * r * 0.86, h * 0.08, Math.sin(a) * r * 0.86, 0.013], [Math.cos(a) * r * 0.98, h * 0.82, Math.sin(a) * r * 0.98, 0.013]], { sides: 5 }) }),
]
export { box as plate, egg as pebble, tube as bar, turned as spun }
