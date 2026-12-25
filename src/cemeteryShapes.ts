// The cemetery's things in their real shapes. Everything stands on y = 0 round x = z = 0 and
// faces +z unless it says otherwise. Pure numbers.
import { bar as tube, mirrored, pebble as egg, spun as turned } from './itemShapes'
import { shade, type Piece } from './peopleShapes'
import { cutData, flagstone, placed, ringData, roundedRect, slabData, tablet, type Ring } from './roundShapes'
import { sheetData } from './sceneryShapes'

const both = (make: (side: 1 | -1) => Piece[]) => [...make(-1), ...make(1)]
const spin = (n: number, make: (angle: number, i: number) => Piece[]) => Array.from({ length: n }, (_, i) => make(i / n * Math.PI * 2, i)).flat()
const sheet = (hex: string, at: Parameters<typeof sheetData>[0], across: number, along: number, thick?: number): Piece => ({ hex, shape: sheetData(at, across, along, thick) })

/** A silk lantern hung round (0, 0, 0): its frame, and the silk that glows. */
export const silkLantern = (hex: string, wood: string, gold: string, iron: string) => ({
  frame: [
    tube(iron, [[0, 0.28, 0, 0.012], [0, 0.62, 0, 0.012]], { sides: 5, ends: 0 }), turned(wood, [[0, 0.2], [0.13, 0.2], [0.14, 0.23], [0.11, 0.28], [0.03, 0.31], [0, 0.31]], 0, 0, 0, 12),
    turned(wood, [[0, -0.28], [0.09, -0.27], [0.13, -0.23], [0.12, -0.2], [0, -0.2]], 0, 0, 0, 12), egg(gold, 0, -0.31, 0, 0.07, 0.07, 0.07, undefined, 7),
    turned(gold, [[0, -0.58], [0.055, -0.58], [0.04, -0.42], [0.02, -0.34], [0, -0.34]], 0, 0, 0, 8),
  ] as Piece[],
  silk: [turned(hex, [[0, -0.21], [0.11, -0.205], [0.215, -0.14], [0.27, -0.03], [0.265, 0.06], [0.2, 0.155], [0.11, 0.21], [0, 0.215]], 0, 0, 0, 14)] as Piece[],
})

/** A sitting stone lion or dog, 1.5 high. */
export const guardian = (light: string, dark: string, eye: string, lion = true): Piece[] => {
  const curls: Piece[] = lion ? Array.from({ length: 22 }, (_, i) => {
    const row = Math.floor(i / 8), a = (i % 8) / 8 * Math.PI * 1.5 + Math.PI * 0.75 + row * 0.2, r = 0.29 - row * 0.05
    return egg(dark, Math.sin(a + Math.PI) * r, 1.14 + Math.cos(a + Math.PI) * r * 0.95, -0.02 - row * 0.12, 0.17, 0.17, 0.16, undefined, 7)
  }) : both((s) => [tube(dark, [[s * 0.14, 1.3, 0.0, 0.06, 0.035], [s * 0.2, 1.42, -0.01, 0.045, 0.025], [s * 0.22, 1.5, -0.01, 0.012, 0.012]], { sides: 7 })])
  return [
    tube(light, [[0, 0.2, -0.26, 0.27, 0.24], [0, 0.5, -0.17, 0.25, 0.23], [0, 0.84, 0.0, 0.21, 0.2], [0, 1.06, 0.05, 0.15, 0.15]], { sides: 14 }),
    egg(light, 0, 0.74, 0.12, 0.4, 0.46, 0.28),
    ...both((s) => [
      egg(light, s * 0.22, 0.24, -0.12, 0.24, 0.44, 0.52), tube(light, [[s * 0.25, 0.07, -0.05, 0.09, 0.07], [s * 0.26, 0.06, 0.22, 0.085, 0.06]], { sides: 9 }),
      tube(light, [[s * 0.13, 0.78, 0.17, 0.1], [s * 0.15, 0.4, 0.24, 0.08], [s * 0.15, 0.1, 0.26, 0.075]], { sides: 9 }), tube(light, [[s * 0.15, 0.06, 0.24, 0.09, 0.06], [s * 0.15, 0.055, 0.37, 0.085, 0.055]], { sides: 9 }),
      egg(eye, s * 0.085, 1.22, 0.262, 0.05, 0.062, 0.035, undefined, 8), tube(dark, [[s * 0.03, 1.275, 0.27, 0.02], [s * 0.14, 1.295, 0.215, 0.015]], { sides: 6 }),
    ]),
    egg(light, 0, 1.18, 0.07, 0.42, 0.4, 0.42, undefined, 16), tube(light, [[0, 1.11, 0.2, 0.125, 0.095], [0, 1.09, 0.34, 0.1, 0.075]], { sides: 11 }), egg(dark, 0, 1.145, 0.4, 0.09, 0.06, 0.06, undefined, 8),
    tube(dark, [[-0.075, 1.055, 0.375, 0.01], [0, 1.045, 0.415, 0.011], [0.075, 1.055, 0.375, 0.01]], { sides: 5 }),
    ...curls, tube(dark, [[0, 0.16, -0.46, 0.05], [0.05, 0.45, -0.58, 0.075], [-0.02, 0.72, -0.5, 0.07], [0, 0.84, -0.42, 0.02]], { sides: 9 }),
  ]
}

/** A stone lantern 1.75 high: the stone, and its lit chamber. */
export const stoneLamp = (stone: string, light: string, glow: string) => ({
  stone: [
    turned(stone, [[0, 0], [0.34, 0], [0.35, 0.08], [0.29, 0.17], [0.17, 0.22], [0, 0.22]], 0, 0, 0, 12), turned(light, [[0, 0.2], [0.13, 0.2], [0.105, 0.3], [0.105, 0.78], [0.14, 0.9], [0, 0.9]], 0, 0, 0, 12),
    turned(stone, [[0, 0.86], [0.17, 0.87], [0.29, 0.94], [0.3, 1.0], [0, 1.01]], 0, 0, 0, 12), ...spin(6, (a) => [tube(light, [[Math.cos(a) * 0.19, 0.99, Math.sin(a) * 0.19, 0.03], [Math.cos(a) * 0.19, 1.3, Math.sin(a) * 0.19, 0.03]], { sides: 6, ends: 0 })]),
    turned(stone, [[0, 1.27], [0.42, 1.27], [0.44, 1.31], [0.37, 1.36], [0.22, 1.44], [0.1, 1.55], [0, 1.56]], 0, 0, 0, 14), turned(light, [[0, 1.52], [0.05, 1.53], [0.085, 1.6], [0.06, 1.68], [0, 1.75]], 0, 0, 0, 9),
  ] as Piece[],
  glow: [turned(glow, [[0, 1.0], [0.15, 1.01], [0.17, 1.14], [0.15, 1.28], [0, 1.28]], 0, 0, 0, 10)] as Piece[],
})

export const jar = (hex: string, lid: string): Piece[] => [
  turned(hex, [[0, 0], [0.2, 0], [0.225, 0.02], [0.32, 0.2], [0.345, 0.34], [0.3, 0.5], [0.2, 0.6], [0.19, 0.645], [0.235, 0.67], [0.225, 0.69], [0, 0.69]], 0, 0, 0, 16),
  turned(lid, [[0, 0.68], [0.24, 0.685], [0.245, 0.72], [0.12, 0.76], [0.04, 0.77], [0.045, 0.81], [0, 0.825]], 0, 0, 0, 14),
]
/** An incense bowl with three feet, 0.36 high. */
export const censer = (hex: string, ash = '#8d8778'): Piece[] => [
  ...spin(3, (a) => [tube(hex, [[Math.cos(a) * 0.15, 0.1, Math.sin(a) * 0.15, 0.04], [Math.cos(a) * 0.19, 0, Math.sin(a) * 0.19, 0.026]], { sides: 6 })]),
  turned(hex, [[0, 0.06], [0.13, 0.07], [0.22, 0.16], [0.21, 0.26], [0.18, 0.3], [0.21, 0.34], [0.19, 0.355], [0.165, 0.32], [0, 0.32]], 0, 0, 0, 14), turned(ash, [[0, 0.3], [0.165, 0.3], [0.1, 0.345], [0, 0.35]], 0, 0, 0, 10),
]
/** An open flower on its back, 0.36 wide. */
export const blossom = (petal: string, heart: string, count = 5): Piece[] => [
  ...spin(count, (a) => [sheet(petal, (u, v) => { const r = 0.02 + v * 0.17, w = (u - 0.5) * 0.17 * Math.sin(Math.PI * (0.12 + v * 0.8)); return [Math.cos(a) * r - Math.sin(a) * w, 0.02 + v * v * 0.075 + Math.abs(u - 0.5) * 0.03, Math.sin(a) * r + Math.cos(a) * w] }, 1, 3, 0.012)]),
  egg(heart, 0, 0.035, 0, 0.075, 0.05, 0.075, undefined, 5),
]
/** A lotus: two rings of cupped petals round a golden heart. */
export const lotus = (petal: string, inner: string, gold: string): Piece[] => [
  ...[[8, 0.36, 0.2, petal, 0], [6, 0.24, 0.3, inner, 0.4]].flatMap(([n, long, rise, hex, turn]) => spin(n as number, (b) => {
    const a = b + (turn as number)
    return [sheet(hex as string, (u, v) => { const r = 0.03 + (long as number) * Math.sin(v * 1.45), w = (u - 0.5) * 0.2 * Math.sin(Math.PI * (0.16 + v * 0.8)); return [Math.cos(a) * r - Math.sin(a) * w, 0.03 + (rise as number) * v ** 1.6 + (u - 0.5) ** 2 * 0.09, Math.sin(a) * r + Math.cos(a) * w] }, 2, 4, 0.012)]
  })),
  turned(gold, [[0, 0.04], [0.05, 0.05], [0.075, 0.13], [0, 0.14]], 0, 0, 0, 9),
]
/** A lily pad with its notch, a hair above the water. */
export const pad = (hex: string): Piece[] => [sheet(hex, (u, v) => { const a = 0.16 + u * (Math.PI * 2 - 0.32), r = 0.52 * v; return [Math.cos(a) * r, 0.012 + v ** 6 * 0.035 + Math.sin(a * 5) * v * 0.006, -Math.sin(a) * r] }, 18, 3, 0.012)]
export const mushroom = (h: number, cap: string, stem: string): Piece[] => [
  turned(stem, [[0, 0], [0.04, 0], [0.026, h * 0.4], [0.028, h], [0, h]], 0, 0, 0, 7), turned(cap, [[0, h - 0.015], [0.1, h - 0.02], [0.115, h + 0.005], [0.085, h + 0.055], [0.04, h + 0.082], [0, h + 0.088]], 0, 0, 0, 10),
]
export const crow = (hex: string, beak: string): Piece[] => [
  tube(hex, [[0, 0.13, -0.34, 0.05, 0.012], [0, 0.14, -0.2, 0.06, 0.03], [0, 0.17, -0.06, 0.085, 0.09], [0, 0.2, 0.07, 0.07, 0.075], [0, 0.27, 0.13, 0.05, 0.05]], { sides: 9 }), egg(hex, 0, 0.315, 0.16, 0.12, 0.12, 0.14, undefined, 9),
  tube(beak, [[0, 0.31, 0.215, 0.022], [0, 0.29, 0.31, 0.005]], { sides: 6 }), ...both((s) => [egg(shade(hex, 1.3), s * 0.075, 0.18, -0.08, 0.035, 0.12, 0.3, [0.15, 0, 0], 8), egg('#e9e4d0', s * 0.052, 0.33, 0.185, 0.02, 0.022, 0.02, undefined, 5), tube(beak, [[s * 0.035, 0.09, 0, 0.009], [s * 0.035, 0, 0.02, 0.009]], { sides: 4 })]),
]
/** The paper horse for burning: folded paper over a frame, 2.1 high. */
export const paperHorse = (paper: string, red: string, gold: string, ink: string): Piece[] => [
  tube(paper, [[0, 1.12, -0.66, 0.17, 0.2], [0, 1.1, -0.42, 0.25, 0.27], [0, 1.03, 0, 0.23, 0.24], [0, 1.1, 0.42, 0.24, 0.28], [0, 1.24, 0.62, 0.15, 0.19]], { sides: 14 }),
  tube(paper, [[0, 1.2, 0.5, 0.15, 0.22], [0, 1.52, 0.72, 0.105, 0.16], [0, 1.82, 0.84, 0.09, 0.12]], { sides: 11 }), tube(paper, [[0, 1.93, 0.8, 0.095, 0.11], [0, 1.84, 0.98, 0.085, 0.1], [0, 1.66, 1.2, 0.06, 0.065]], { sides: 11 }),
  ...both((s) => [
    tube(paper, [[s * 0.15, 1.05, 0.45, 0.1, 0.12], [s * 0.15, 0.62, 0.47, 0.055], [s * 0.15, 0.56, 0.48, 0.055], [s * 0.15, 0.12, 0.46, 0.042]], { sides: 8 }), tube(paper, [[s * 0.16, 1.08, -0.46, 0.12, 0.17], [s * 0.16, 0.66, -0.5, 0.065], [s * 0.16, 0.56, -0.56, 0.05], [s * 0.16, 0.12, -0.5, 0.042]], { sides: 8 }),
    ...[0.47, -0.49].map((z) => turned(ink, [[0, 0], [0.075, 0], [0.055, 0.13], [0, 0.13]], s * 0.155, 0, z, 9)), egg(ink, s * 0.083, 1.88, 0.95, 0.025, 0.055, 0.05, undefined, 7),
    tube(paper, [[s * 0.05, 1.99, 0.79, 0.03, 0.018], [s * 0.065, 2.13, 0.78, 0.006]], { sides: 6 }), tube(red, [[s * 0.065, 1.72, 1.14, 0.011], [s * 0.1, 1.85, 0.92, 0.011], [s * 0.11, 1.5, 0.72, 0.011], [s * 0.06, 1.35, 0.35, 0.011]], { sides: 5 }),
  ]),
  ...Array.from({ length: 7 }, (_, i) => { const t = i / 6; return egg(red, 0, 1.98 - t * 0.6, 0.7 - t * 0.24, 0.06, 0.18, 0.13, [0.5, 0, 0], 7) }),
  sheet(red, (u, v) => { const a = (u - 0.5) * 3.1; return [Math.sin(a) * 0.262, 1.07 + Math.cos(a) * 0.27, -0.24 + v * 0.42] }, 12, 2, 0.03), sheet(gold, (u, v) => { const a = (u - 0.5) * 3.1; return [Math.sin(a) * 0.268, 1.07 + Math.cos(a) * 0.276, 0.18 + v * 0.05] }, 12, 1, 0.03),
  tube(red, [[0, 1.2, -0.76, 0.04], [0, 1.16, -0.92, 0.075], [0, 0.82, -0.98, 0.07], [0, 0.5, -0.93, 0.02]], { sides: 8 }),
]
/** The tortoise that carries a stele, 1.7 long. */
export const tortoise = (stone: string, light: string, eye: string): Piece[] => [
  egg(stone, 0, 0.36, 0, 1.36, 0.7, 1.74, undefined, 18), { hex: light, shape: placed(ringData(0.62, 0.07, 24), 0, 0, 0) },
].map((piece, i) => i ? { hex: piece.hex, shape: { ...placed(piece.shape, 0, 0.3, 0), positions: piece.shape.positions.map((v, k) => k % 3 === 2 ? v * 1.32 : k % 3 === 1 ? v + 0.3 : v * 1.06) } } : piece).concat(
  Array.from({ length: 7 }, (_, i) => { const a = i / 6 * Math.PI * 2, on = i < 6; return egg(light, on ? Math.cos(a) * 0.36 : 0, on ? 0.6 : 0.69, on ? Math.sin(a) * 0.46 : 0, 0.32, 0.09, 0.4, on ? [Math.sin(a) * 0.45, 0, -Math.cos(a) * 0.45] : undefined, 7) }),
  tube(light, [[0, 0.32, 0.72, 0.15], [0, 0.5, 1.0, 0.13], [0, 0.66, 1.2, 0.14]], { sides: 11 }), egg(light, 0, 0.7, 1.28, 0.34, 0.3, 0.42), tube(light, [[0, 0.3, -0.8, 0.09, 0.05], [0, 0.18, -1.02, 0.02]], { sides: 7 }),
  both((s) => [egg(eye, s * 0.145, 0.76, 1.36, 0.045, 0.06, 0.05, undefined, 7), ...[0.56, -0.56].map((z) => tube(light, [[s * 0.48, 0.26, z, 0.15], [s * 0.72, 0.1, z * 1.16, 0.14, 0.1]], { sides: 9 }))]),
)
/** A drum lying across z, round (0, 0, 0), 1.2 wide. */
export const drum = (red: string, skin: string, gold: string): Piece[] => {
  const lie = ({ hex, shape }: Piece): Piece => ({ hex, shape: placed(shape, 0, 0, 0, [Math.PI / 2, 0, 0]) })
  return [
    turned(red, [[0, -0.45], [0.5, -0.45], [0.57, -0.3], [0.61, 0], [0.57, 0.3], [0.5, 0.45], [0, 0.45]], 0, 0, 0, 26), turned(skin, [[0, -0.475], [0.47, -0.47], [0.5, -0.44], [0, -0.44]], 0, 0, 0, 26), turned(skin, [[0, 0.44], [0.5, 0.44], [0.47, 0.47], [0, 0.475]], 0, 0, 0, 26),
    ...spin(18, (a) => [-0.4, 0.4].map((y) => egg(gold, Math.cos(a) * 0.525, y, Math.sin(a) * 0.525, 0.05, 0.05, 0.05, undefined, 6))), ...both((s) => [{ hex: gold, shape: placed(ringData(0.09, 0.018, 12), s * 0.64, 0, 0, [0, 0, Math.PI / 2]) }]),
  ].map(lie)
}
/** An upturned boat, 3.6 long along x. */
export const upturnedHull = (wood: string, dark: string): Piece[] => [
  ...Array.from({ length: 5 }, (_, i) => sheet(i % 2 ? wood : dark, (u, v) => { const t = u * 2 - 1, a = (i + v) / 5 * Math.PI, w = 0.62 * (1 - Math.abs(t) ** 2.4); return [t * 1.85, 0.03 + Math.sin(a) * 0.62 * (1 - 0.4 * t * t) * Math.min(1, w * 2.4 + 0.12), Math.cos(a) * w] }, 14, 3, 0.045)),
  tube(dark, [[-1.86, 0.1, 0, 0.05], [-1.3, 0.52, 0, 0.05], [0, 0.67, 0, 0.055], [1.3, 0.52, 0, 0.05], [1.86, 0.1, 0, 0.05]], { sides: 7 }),
]
/** A trunk that splits its foot into roots; `rings` as for a tube. */
export const rootedTrunk = (hex: string, rings: readonly Ring[], roots: number, reach: number, thick: number): Piece[] => [
  tube(hex, rings, { sides: 14, ends: [0, 0.4] }), ...spin(roots, (b, i) => { const a = b + (i % 3) * 0.16, r = reach * (0.82 + (i % 2) * 0.24); return [tube(hex, [[Math.cos(a) * reach * 0.2, reach * 0.62, Math.sin(a) * reach * 0.2, thick * 0.8], [Math.cos(a) * reach * 0.48, reach * 0.22, Math.sin(a) * reach * 0.48, thick * 0.72, thick * 0.9], [Math.cos(a + 0.12) * r, 0.02, Math.sin(a + 0.12) * r, thick * 0.3]], { sides: 8 })] }),
]
// --- Masonry and joinery ---
type Outline = Parameters<typeof cutData>[0]
/** A panel facing +z, its middle or foot at (x, y), and the same lying on the ground. */
export const panel = (hex: string, outline: Outline, x: number, y: number, z: number, thick: number, turn: readonly [number, number, number] = [0, 0, 0], rim?: number): Piece => ({ hex, shape: placed(cutData(outline, thick, rim), x, y, z, turn) })
export const slab = (hex: string, outline: Outline, x: number, y: number, z: number, thick: number, yaw = 0): Piece => ({ hex, shape: placed(slabData(outline, thick), x, y, z, [0, yaw, 0]) })
export const coin = (r: number, sides = 14): Outline => Array.from({ length: sides }, (_, i) => [Math.cos(i / sides * Math.PI * 2) * r, Math.sin(i / sides * Math.PI * 2) * r] as const)
export { flagstone, roundedRect, tablet }

/** A moulded foot for a column: a square plinth would be a box, this one is turned. */
export const columnFoot = (hex: string, r: number, h: number): Piece => turned(hex, [[0, 0], [r, 0], [r, h * 0.3], [r * 0.9, h * 0.38], [r * 0.98, h * 0.55], [r * 0.9, h * 0.72], [r * 0.72, h * 0.8], [r * 0.68, h], [0, h]], 0, 0, 0, 16)
export const columnHead = (hex: string, r: number, h: number): Piece => turned(hex, [[0, 0], [r * 0.62, 0], [r * 0.66, h * 0.2], [r * 0.6, h * 0.3], [r * 0.8, h * 0.6], [r, h * 0.72], [r, h], [0, h]], 0, 0, 0, 16)
/** A lotus bud in stone, for the top of a pier. */
export const lotusBud = (hex: string, r: number, h: number, petals = 6): Piece[] => [
  turned(hex, [[0, 0], [r, 0], [r * 0.6, h * 0.12], [r * 1.05, h * 0.36], [r * 0.86, h * 0.64], [r * 0.3, h * 0.88], [0, h]], 0, 0, 0, 14),
  ...spin(petals, (a) => [egg(hex, Math.cos(a) * r * 0.78, h * 0.32, Math.sin(a) * r * 0.78, r * 0.75, h * 0.42, r * 0.4, [0, Math.PI / 2 - a, 0], 6)]),
]
/** Two louvred shutters in a frame, facing +z round (0, 0, 0). */
export const shutters = (frame: string, leaf: string, slat: string, w: number, h: number): Piece[] => [
  panel(frame, roundedRect(w + 0.18, h + 0.18, 0.05, 2), 0, 0, 0, 0.09), panel(frame, roundedRect(w + 0.32, 0.1, 0.04, 2), 0, -h / 2 - 0.12, 0.05, 0.16),
  ...both((s) => [
    panel(leaf, roundedRect(w / 2 - 0.02, h, 0.03, 2), s * w / 4, 0, 0.055, 0.07),
    ...Array.from({ length: Math.max(3, Math.round(h / 0.2)) }, (_, i, all = Math.max(3, Math.round(h / 0.2))) => panel(slat, roundedRect(w / 2 - 0.14, h / all * 0.52, 0.03, 1), s * w / 4, h * ((i + 0.5) / all - 0.5) * 0.9, 0.1, 0.035, [0.35, 0, 0], 0.01)),
  ]),
]

/** The family grave: a wall that runs round it like a horseshoe, a rounded stone, a small swept roof. 2.4 by 3. */
export const grave = (wall: string, stone: string, moss: string, mosaic: string, red: string, gold: string, tile: string, ridge: string): Piece[] => {
  const bend = (u: number): readonly [number, number, number] => { const a = u * Math.PI, [c, s] = [Math.cos(a), Math.sin(a)]; return [Math.sign(c) * Math.abs(c) ** 0.5 * 1.08, 0.5 + 0.42 * s ** 3, 1.36 - 2.68 * s ** 0.55] }
  const roof = (u: number, v: number): readonly [number, number, number] => { const x = u * 2 - 1, k = Math.abs(v * 2 - 1); return [x * (0.76 + k * 0.05), 2.0 - 0.3 * k ** 1.25 + 0.13 * Math.abs(x) ** 4, -1.1 + (v * 2 - 1) * 0.42] }
  return [
    slab(moss, roundedRect(2.6, 3.2, 0.7, 4), 0, 0.05, 0.1, 0.12),
    sheet(wall, (u, v) => { const [x, h, z] = bend(u); return [x, 0.04 + (h - 0.04) * v, z] }, 18, 1, 0.2),
    tube(stone, Array.from({ length: 11 }, (_, i): Ring => { const [x, h, z] = bend(i / 10); return [x, h + 0.03, z, 0.15, 0.07] }), { sides: 7, ends: 0.6 }),
    ...both((s) => [turned(stone, [[0, 0], [0.21, 0], [0.21, 0.09], [0.15, 0.16], [0.14, 0.54], [0.2, 0.62], [0.2, 0.69], [0, 0.69]], s * 1.08, 0.04, 1.36, 14), ...lotusBud(stone, 0.13, 0.32, 0).map(({ hex, shape }) => ({ hex, shape: placed(shape, s * 1.08, 0.72, 1.36) }))]),
    slab(stone, roundedRect(1.32, 1.98, 0.34, 4), 0, 0.2, 0.15, 0.24),
    tube(mosaic, [[0, 0.34, -0.66, 0.4, 0.2], [0, 0.36, -0.3, 0.53, 0.3], [0, 0.36, 0.5, 0.52, 0.28], [0, 0.34, 0.96, 0.4, 0.18]], { sides: 18, square: 2.5, ends: 0.7 }),
    panel(stone, roundedRect(1.24, 0.24, 0.09), 0, 0.44, -1.06, 0.36), panel(stone, tablet(1, 1.34, 0.3), 0, 0.5, -1.1, 0.26, undefined, 0.06),
    panel(red, tablet(0.54, 1.02, 0.2), 0, 0.62, -0.95, 0.05), ...[0.84, 1.08, 1.32].map((y) => panel(gold, coin(0.095, 10), 0, y, -0.92, 0.03)),
    sheet(tile, roof, 10, 6, 0.09),
    tube(ridge, [-1.16, -1.0, -0.6, 0, 0.6, 1.0, 1.16].map((x): Ring => [x * 0.76, 2.04 + 0.16 * Math.abs(x) ** 4, -1.1, Math.abs(x) > 1.1 ? 0.03 : 0.075]), { sides: 8 }),
    ...both((s) => [egg(gold, s * 0.89, 2.36, -1.1, 0.12, 0.14, 0.12, undefined, 8)]),
  ]
}
/** An altar with bowed legs, a skirt and a top whose ends curl up. `w` along x. */
export const altar = (w: number, h: number, d: number, wood: string, light: string, gold: string): Piece[] => [
  sheet(gold, (u, v) => { const x = u * 2 - 1; return [x * w * 0.54, h - 0.05 + 0.09 * Math.abs(x) ** 9, (v - 0.5) * d] }, 14, 1, 0.09),
  panel(light, roundedRect(w * 0.86, h * 0.24, 0.05), 0, h - 0.09 - h * 0.12, d * 0.36, 0.07), panel(light, roundedRect(w * 0.86, h * 0.24, 0.05), 0, h - 0.09 - h * 0.12, -d * 0.36, 0.07, [0, Math.PI, 0]),
  ...both((s) => [panel(light, roundedRect(d * 0.66, h * 0.24, 0.05), s * w * 0.4, h - 0.09 - h * 0.12, 0, 0.07, [0, s * Math.PI / 2, 0]), ...[-1, 1].flatMap((e) => [
    tube(wood, [[s * w * 0.4, h - 0.12, e * d * 0.33, 0.085], [s * w * 0.46, h * 0.62, e * d * 0.4, 0.09], [s * w * 0.41, h * 0.25, e * d * 0.35, 0.055], [s * w * 0.46, 0.03, e * d * 0.41, 0.075]], { sides: 9, ends: 0.4 }), egg(wood, s * w * 0.47, 0.05, e * d * 0.42, 0.17, 0.1, 0.17, undefined, 8),
  ])]),
]
/** A monk's tower: round brick storeys, each a little smaller, with a niche on every side and a tiled eave. */
export const stupa = (storeys: number, brick: string, moss: string, stone: string, trim: string, tile: string, gold: string, dark: string): Piece[] => {
  const pieces: Piece[] = [turned(moss, [[0, 0], [1.18, 0], [1.12, 0.13], [0, 0.16]], 0, 0, 0, 24), turned(stone, [[0, 0.12], [0.98, 0.12], [1, 0.2], [0.9, 0.28], [0.96, 0.36], [0.84, 0.44], [0, 0.44]], 0, 0, 0, 24),
    ...spin(12, (a) => [egg(stone, Math.cos(a) * 0.86, 0.38, Math.sin(a) * 0.86, 0.4, 0.2, 0.16, [0, Math.PI / 2 - a, 0], 8)])]
  let y = 0.42
  for (let i = 0; i < storeys; i++) {
    const r = 0.7 - i * 0.13, h = 0.8 - i * 0.08
    pieces.push(turned(brick, [[0, 0], [r, 0], [r * 1.02, h * 0.4], [r * 0.93, h], [0, h]], 0, y, 0, 20), turned(trim, [[0, 0], [r * 0.95, 0], [r + 0.1, 0.05], [r + 0.1, 0.11], [0, 0.11]], 0, y + h - 0.04, 0, 20),
      turned(tile, [[0, 0], [r + 0.24, 0], [r + 0.26, 0.035], [r + 0.12, 0.09], [r * 0.72, 0.24], [0, 0.24]], 0, y + h + 0.06, 0, 24),
      ...spin(8, (a) => [tube(tile, [[Math.cos(a) * (r * 0.74), y + h + 0.29, Math.sin(a) * (r * 0.74), 0.028], [Math.cos(a) * (r + 0.13), y + h + 0.17, Math.sin(a) * (r + 0.13), 0.03], [Math.cos(a) * (r + 0.31), y + h + 0.15, Math.sin(a) * (r + 0.31), 0.02]], { sides: 6 })]),
      ...spin(4, (a) => { const [s, c] = [Math.sin(a), Math.cos(a)]; return [panel(trim, tablet(r * 0.66, h * 0.72), s * r * 0.95, y + h * 0.08, c * r * 0.95, 0.12, [0, a, 0]), panel(dark, tablet(r * 0.46, h * 0.58), s * (r * 0.95 + 0.055), y + h * 0.1, c * (r * 0.95 + 0.055), 0.03, [0, a, 0])] }))
    y += h + 0.26
  }
  return [...pieces, turned(stone, [[0, 0], [0.24, 0], [0.2, 0.08], [0.12, 0.13], [0.15, 0.2], [0, 0.2]], 0, y - 0.02, 0, 14), turned(gold, [[0, 0], [0.11, 0], [0.16, 0.09], [0.12, 0.2], [0.05, 0.27], [0.06, 0.33], [0.02, 0.44], [0, 0.56]], 0, y + 0.17, 0, 14)]
}
/** A temple bell hung from y = 0: a ring, a domed shoulder, three bands and studs, a flared lip. */
export const bronzeBell = (bronze: string, light: string): Piece[] => [
  { hex: bronze, shape: placed(ringData(0.09, 0.03, 16), 0, -0.13, 0) },
  turned(bronze, [[0, -1.3], [0.45, -1.3], [0.54, -1.32], [0.55, -1.26], [0.48, -1.12], [0.43, -0.8], [0.41, -0.5], [0.36, -0.33], [0.24, -0.23], [0.1, -0.19], [0, -0.18]], 0, 0, 0, 26),
  ...[[0.5, -1.14], [0.445, -0.8], [0.42, -0.5]].map(([r, y]) => turned(light, [[r - 0.05, y - 0.025], [r, y - 0.02], [r + 0.012, y], [r, y + 0.02], [r - 0.05, y + 0.025]], 0, 0, 0, 26)),
  ...spin(16, (a, i) => [egg(light, Math.cos(a) * (i % 2 ? 0.42 : 0.43), i % 2 ? -0.58 : -0.68, Math.sin(a) * (i % 2 ? 0.42 : 0.43), 0.06, 0.06, 0.06, undefined, 6)]), ...spin(2, (a) => [egg(light, Math.cos(a) * 0.45, -0.96, Math.sin(a) * 0.45, 0.16, 0.16, 0.08, [0, Math.PI / 2 - a, 0], 10)]),
]
/** An iron lamp 1.8 high; its flame sits at 1.4. */
export const groveLamp = (iron: string): Piece[] => [
  turned(iron, [[0, 0], [0.15, 0], [0.14, 0.05], [0.07, 0.12], [0.045, 0.2], [0.04, 0.95], [0.06, 1.06], [0.17, 1.12], [0.18, 1.17], [0, 1.17]], 0, 0, 0, 12),
  ...spin(6, (a) => [tube(iron, [[Math.cos(a) * 0.16, 1.15, Math.sin(a) * 0.16, 0.014], [Math.cos(a) * 0.2, 1.4, Math.sin(a) * 0.2, 0.014], [Math.cos(a) * 0.16, 1.64, Math.sin(a) * 0.16, 0.014]], { sides: 5 })]),
  turned(iron, [[0, 1.62], [0.23, 1.62], [0.24, 1.66], [0.15, 1.72], [0.06, 1.8], [0.05, 1.86], [0, 1.88]], 0, 0, 0, 14),
]
/** A small child in a red dress, both hands on the stone in front, two buns in the hair. 1.2 high. */
export const peepingChild = (hair: string, skin: string, dress: string, ink: string): Piece[] => [
  turned(dress, [[0, 0.1], [0.25, 0.1], [0.24, 0.14], [0.17, 0.4], [0.13, 0.55], [0.08, 0.6], [0, 0.61]], 0, 0, 0, 26), egg(skin, 0, 0.78, 0, 0.42, 0.42, 0.4, undefined, 22),
  egg(hair, 0, 0.85, -0.045, 0.45, 0.4, 0.4, undefined, 22), tube(hair, [[-0.18, 0.9, 0.09, 0.035], [-0.08, 0.93, 0.18, 0.04], [0.08, 0.93, 0.18, 0.04], [0.18, 0.9, 0.09, 0.035]], { sides: 7 }),
  ...both((s) => [egg(hair, s * 0.2, 1.05, -0.02, 0.17, 0.17, 0.17, undefined, 16), { hex: dress, shape: placed(ringData(0.06, 0.016, 16), s * 0.16, 0.99, -0.02, [0, 0, s * 0.7]) },
    tube(dress, [[s * 0.11, 0.5, 0.02, 0.06], [s * 0.15, 0.56, 0.14, 0.055]], { sides: 12 }), tube(skin, [[s * 0.15, 0.56, 0.14, 0.04], [s * 0.13, 0.66, 0.24, 0.04]], { sides: 10 }), egg(skin, s * 0.13, 0.7, 0.25, 0.09, 0.1, 0.07, undefined, 12),
    egg(ink, s * 0.085, 0.77, 0.187, 0.05, 0.075, 0.03, undefined, 12), tube(skin, [[s * 0.07, 0, 0.02, 0.045], [s * 0.07, 0.16, 0, 0.045]], { sides: 7 })]),
]
export { mirrored }
