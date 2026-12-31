// The key of the old gate: one piece of it lies at every place that is held. Zombies who have them
// all put them together into the great key, which opens the lock of the gate. A key lies along z,
// its bow about 0 and its tip ahead, and is flat across x.
import { bar, move, pebble, plate } from './itemShapes'
import type { Piece } from './peopleShapes'
import { placed, ringData } from './roundShapes'

const gold = '#ffc52b', pale = '#ffe98f', deep = '#d98e1c', ruby = '#e0405a', shine = '#ff9aa6', sea = '#3fa7c4'
const ring = (hex: string, x: number, z: number, wide: number, thick: number) => move([{ hex, shape: ringData(wide, thick, thick > 0.05 ? 24 : 18, thick > 0.05 ? 7 : 5) }], x, 0, z)
/** A thickening round the shank, from z on. */
const collar = (hex: string, z: number, wide: number, long: number, x = 0) => bar(hex, [[x, 0, z, wide * 0.7], [x, 0, z + long * 0.3, wide], [x, 0, z + long * 0.7, wide], [x, 0, z + long, wide * 0.7]], { sides: 12, smooth: 1 })

/** One piece: the plainest key there is, thick and with an open bow, so that its outline alone says key from across the map. */
export const keyPiece = (): Piece[] => [
  move([{ hex: gold, shape: ringData(0.4, 0.125, 26, 8) }], 0, 0, 0)[0], ...ring(pale, 0, 0, 0.27, 0.03), pebble(ruby, 0, 0, -0.5, 0.24, 0.26, 0.24, undefined, 10),
  collar(deep, 0.48, 0.2, 0.17), collar(pale, 0.7, 0.16, 0.08), bar(gold, [[0, 0, 0.42, 0.115], [0, 0, 1.78, 0.115]], { sides: 14, smooth: 0 }), pebble(gold, 0, 0, 1.78, 0.24, 0.24, 0.2, undefined, 10),
  plate(gold, 0.28, 0, 1.62, 0.5, 0.17, 0.2), plate(gold, 0.24, 0, 1.24, 0.42, 0.17, 0.2),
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
