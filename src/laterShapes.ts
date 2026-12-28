// What stands on the later maps beyond the gate: windmills, class rooms and boats of fruit. Each stands on y = 0, its front to +z.
import { bar, move, pebble, rowBoat, spun } from './itemShapes'
import { wall } from './otherShapes'
import type { Piece } from './peopleShapes'
import { hipRoof } from './sceneryShapes'

/** A windmill: a tapering white tower with a door and two windows, a red cap, and four sails of cloth on lattice. */
export const windmill = (): Piece[] => {
  const hub = 3.9, front = 1.12
  const sails = [0, 1, 2, 3].flatMap((i): Piece[] => {
    const a = i * Math.PI / 2 + 0.4, x = Math.cos(a), y = Math.sin(a), at = (r: number, side: number, out = 0): [number, number, number] => [x * r - y * side, hub + y * r + x * side, front + out]
    const spar = (r: number, s: number, r2: number, s2: number, thick: number, hex = '#7a5a3c') => bar(hex, [[...at(r, s), thick], [...at(r2, s2), thick]], { sides: 6, smooth: 0 })
    return [
      spar(0, 0, 2.7, 0, 0.055), spar(0.7, 0.56, 2.65, 0.56, 0.03), ...[0.7, 1.35, 2, 2.65].map((r) => spar(r, 0, r, 0.56, 0.028)),
      // The cloth: thin across the wind, as wide as the lattice.
      ...[0.14, 0.28, 0.42].map((s) => bar('#f8f1e0', [[...at(0.74, s, -0.02), 0.075, 0.02], [...at(2.6, s, -0.02), 0.075, 0.02]], { sides: 8, smooth: 0 })),
    ]
  })
  return [
    spun('#efe6d2', [[0, 0], [1.2, 0], [1.02, 1.8], [0.8, 4.2], [0, 4.2]], 0, 0, 0, 28), spun('#a99c8c', [[0, 0], [1.3, 0], [1.28, 0.3], [1.2, 0.36], [0, 0.36]], 0, 0, 0, 28),
    spun('#a8443c', [[0, 4.15], [0.98, 4.15], [0.9, 4.45], [0.55, 5.05], [0.12, 5.4], [0, 5.42]], 0, 0, 0, 28), pebble('#e7b04e', 0, 5.5, 0, 0.2, 0.26, 0.2, undefined, 10),
    pebble('#7a4f36', 0, 0.95, 1.08, 0.72, 1.45, 0.16, undefined, 12), pebble('#4a6a7a', 0, 2.5, 0.96, 0.4, 0.56, 0.12, undefined, 10),
    bar('#6a4a34', [[0, hub, 0.7, 0.13], [0, hub, front + 0.08, 0.11]], { sides: 12 }), pebble('#e7b04e', 0, hub, front + 0.12, 0.3, 0.3, 0.16, undefined, 12), ...sails,
  ]
}

/** A class room of the old school: ochre walls, a green door between windows, a tiled roof on eaves. */
export const classroom = (): Piece[] => {
  const x = 2.4, z = 2, high = 2.5, glass = (at: number) => ({ at, wide: 0.9, y0: 0.95, y1: 1.95 })
  return [
    ...wall({ along: 'x', from: -x, to: x, fixed: z, high, doors: [{ at: 0, wide: 1, y0: 0, y1: 2.05 }], windows: [glass(-1.5), glass(1.5)] }, '#e9c98a'),
    ...wall({ along: 'x', from: -x, to: x, fixed: -z, high, doors: [], windows: [glass(-1.4), glass(0), glass(1.4)] }, '#e9c98a'),
    ...[-x, x].flatMap((side) => wall({ along: 'z', from: -z, to: z, fixed: side, high, doors: [], windows: [glass(0)] }, '#e2bf7e')),
    pebble('#4d7a62', 0, 1.02, z - 0.02, 0.98, 2, 0.12, undefined, 12), ...move(hipRoof(5.6, 4.8, 1.35, '#a8553f'), 0, high, 0),
  ]
}

const fruits = [['#e8a13a', '#d9b25a'], ['#6fa84a', '#c6cf63'], ['#d4533e', '#e8735a']] as const
/** A rowing boat heaped with one sort of fruit. */
export const fruitBoat = (i: number): Piece[] => [
  ...rowBoat(1.4, 3.6, 0.55, '#a8744a', '#6f4a30', '#8a5f3c'),
  ...Array.from({ length: 17 }, (_, k) => k < 12 ? pebble(fruits[i % 3][k % 2], (k % 3 - 1) * 0.32, 0.5, Math.floor(k / 3) * 0.36 - 0.54, 0.36, 0.33, 0.36, undefined, 10) : pebble(fruits[i % 3][k % 2], (k % 2 - 0.5) * 0.32, 0.72, (k - 14) * 0.24, 0.34, 0.31, 0.34, undefined, 10)),
]
/** The flag of the school yard on its pole, waving a little. */
export const schoolFlag = (): Piece[] => [
  spun('#b4a69e', [[0, 0], [0.45, 0], [0.4, 0.22], [0, 0.24]], 0, 0, 0, 20), bar('#d9d4cc', [[0, 0, 0, 0.08], [0, 5.6, 0, 0.05]], { sides: 12 }), pebble('#e7b04e', 0, 5.66, 0, 0.18, 0.18, 0.18, undefined, 10),
  bar('#d4533e', [[0.06, 5.05, 0, 0.02, 0.42], [0.5, 5.02, 0.1, 0.02, 0.42], [1, 5.06, -0.06, 0.02, 0.41], [1.5, 5.02, 0.06, 0.02, 0.4]], { sides: 12, smooth: 3 }),
]
