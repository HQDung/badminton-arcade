// The key of the old gate: one piece of it lies at every place that is held. Zombies who have them
// all put them together into the great key, which opens the lock of the gate. A key lies along z,
// its bow about 0 and its tip ahead, and is flat across x.
import { bar, move, pebble, plate, spun } from './itemShapes'
import type { Piece } from './peopleShapes'
import { placed, ringData } from './roundShapes'

const gold = '#f2b632', pale = '#ffdc73', deep = '#c78922', ruby = '#e0405a', shine = '#ff9aa6', sea = '#3fa7c4'
const ring = (hex: string, x: number, z: number, wide: number, thick: number) => move([{ hex, shape: ringData(wide, thick, thick > 0.05 ? 24 : 18, thick > 0.05 ? 7 : 5) }], x, 0, z)
/** A thickening round the shank, from z on. */
const collar = (hex: string, z: number, wide: number, long: number, x = 0) => bar(hex, [[x, 0, z, wide * 0.7], [x, 0, z + long * 0.3, wide], [x, 0, z + long * 0.7, wide], [x, 0, z + long, wide * 0.7]], { sides: 12, smooth: 1 })

/** One piece: a small key with its bow and its teeth to one side, so that several of them close round one shank. */
export const keyPiece = (): Piece[] => [
  ...ring(gold, 0.22, 0, 0.29, 0.075), ...ring(pale, 0.22, 0, 0.17, 0.028),
  pebble(ruby, 0.22, 0, 0, 0.2, 0.16, 0.2, undefined, 9), pebble(shine, 0.18, 0.06, -0.04, 0.06, 0.04, 0.06, undefined, 6),
  pebble(pale, 0.55, 0, 0, 0.13, 0.13, 0.13, undefined, 9),
  collar(deep, 0.22, 0.115, 0.12, 0.05), bar(gold, [[0.05, 0, 0.2, 0.07], [0.04, 0, 0.5, 0.062], [0.04, 0, 1.24, 0.058]], { sides: 12, smooth: 0 }), collar(deep, 0.44, 0.09, 0.07, 0.04),
  plate(gold, 0.2, 0, 1.12, 0.3, 0.085, 0.13), plate(gold, 0.16, 0, 0.9, 0.22, 0.085, 0.11), plate(pale, 0.33, 0, 1.12, 0.07, 0.1, 0.17),
  pebble(pale, 0.04, 0, 1.27, 0.15, 0.15, 0.13, undefined, 9),
]

/** All of them in one: a bow of three rings round a great ruby, a twisted shank and a bit on both sides. */
export const greatKey = (): Piece[] => [
  ...ring(gold, 0, -0.56, 0.3, 0.085), ...ring(gold, -0.45, -0.06, 0.3, 0.085), ...ring(gold, 0.45, -0.06, 0.3, 0.085),
  ...([[0, -0.56], [-0.45, -0.06], [0.45, -0.06]] as const).flatMap(([x, z]) => [...ring(pale, x, z, 0.18, 0.026), pebble(sea, x, 0, z, 0.17, 0.14, 0.17, undefined, 10)]),
  ...([[0, -0.93], [-0.83, -0.06], [0.83, -0.06]] as const).map(([x, z]) => pebble(pale, x, 0, z, 0.17, 0.17, 0.17, undefined, 9)),
  ...([-1, 1] as const).map((s) => pebble(pale, s * 0.37, 0, -0.44, 0.13, 0.13, 0.13, undefined, 10)),
  // The heart of it.
  pebble(deep, 0, 0, -0.1, 0.5, 0.2, 0.5, undefined, 16), pebble(ruby, 0, 0, -0.1, 0.36, 0.34, 0.36, undefined, 10), pebble(shine, -0.07, 0.14, -0.17, 0.1, 0.05, 0.1, undefined, 6), pebble(shine, -0.07, -0.14, -0.17, 0.1, 0.05, 0.1, undefined, 6),
  collar(deep, 0.2, 0.18, 0.14), collar(pale, 0.36, 0.13, 0.07), bar(gold, [[0, 0, 0.1, 0.1], [0, 0, 0.5, 0.082], [0, 0, 1.72, 0.076]], { sides: 12, smooth: 0 }),
  // Two pale threads wind along the shank.
  ...[0, Math.PI].map((from) => bar(pale, Array.from({ length: 13 }, (_, i) => [Math.cos(from + i * 0.93) * 0.085, Math.sin(from + i * 0.93) * 0.085, 0.48 + i * 0.057, 0.022] as const), { sides: 5, smooth: 1 })),
  collar(deep, 1.17, 0.13, 0.08),
  ...([-1, 1] as const).flatMap((s) => [
    plate(gold, s * 0.22, 0, 1.58, 0.36, 0.1, 0.12), plate(gold, s * 0.18, 0, 1.36, 0.28, 0.1, 0.12), plate(pale, s * 0.39, 0, 1.52, 0.08, 0.12, 0.26), pebble(sea, s * 0.2, 0, 1.47, 0.08, 0.15, 0.08, undefined, 10),
  ]),
  collar(pale, 1.68, 0.11, 0.07), pebble(gold, 0, 0, 1.8, 0.14, 0.14, 0.2, undefined, 10),
]

/** The padlock on the leaves of the gate; its face looks along -z. */
export const gateLock = (): Piece[] => [
  plate('#8f6b35', 0, 0, 0, 0.74, 0.62, 0.3), plate('#b58b45', 0, 0, -0.135, 0.62, 0.5, 0.06),
  ...([-1, 1] as const).flatMap((x) => ([-1, 1] as const).map((y) => pebble('#e0b865', x * 0.25, y * 0.19, -0.17, 0.07, 0.07, 0.05, undefined, 6))),
  { hex: '#e0b865', shape: placed(ringData(0.13, 0.02, 24), 0, 0, -0.17, [Math.PI / 2, 0, 0]) }, pebble('#241d1a', 0, 0.045, -0.176, 0.13, 0.13, 0.03, undefined, 10), plate('#241d1a', 0, -0.05, -0.172, 0.055, 0.16, 0.026),
]
/** Its shackle, which springs up out of it. */
export const lockShackle = (): Piece[] => [bar('#aeb3bd', [[-0.21, 0.2, 0, 0.05], [-0.21, 0.42, 0, 0.05], ...Array.from({ length: 9 }, (_, i) => [-Math.cos(i / 8 * Math.PI) * 0.21, 0.46 + Math.sin(i / 8 * Math.PI) * 0.21, 0, 0.05] as const), [0.21, 0.42, 0, 0.05], [0.21, 0.2, 0, 0.05]], { sides: 12, smooth: 1 })]

/** The stone a piece floats over. */
export const keyStand = (): Piece[] => [
  spun('#6f6a72', [[0, 0], [0.62, 0], [0.62, 0.1], [0.5, 0.17], [0, 0.17]], 0, 0, 0, 28), spun('#8b858c', [[0, 0.17], [0.4, 0.17], [0.31, 0.3], [0.3, 0.46], [0.42, 0.58], [0.46, 0.68], [0, 0.68]], 0, 0, 0, 28),
  move([{ hex: deep, shape: ringData(0.45, 0.035, 30) }], 0, 0.66, 0)[0],
]
/** The light in its bowl, out once the place is lost. */
export const standLight = (): Piece[] => [spun('#ffe08a', [[0, 0.7], [0.38, 0.69], [0, 0.74]], 0, 0, 0, 26), ...Array.from({ length: 5 }, (_, i) => bar('#ffc23c', [[Math.cos(i * 1.257) * 0.25, 0.7, Math.sin(i * 1.257) * 0.25, 0.05], [Math.cos(i * 1.257) * 0.27, 0.8, Math.sin(i * 1.257) * 0.27, 0.045], [Math.cos(i * 1.257) * 0.24, 0.92, Math.sin(i * 1.257) * 0.24, 0.008]], { sides: 8, smooth: 3 }))]
