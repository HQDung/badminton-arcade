// What is guarded on each map, in place of one lamp for all. `stays` stands whatever happens;
// `lives` is what goes when the place is lost: the lantern, the broth, the water, the fire.
// Each stands on y = 0 and fits well inside the dome over it.
import { fountain } from '../../../cityShapes'
import type { MapId } from '../../../otherSide'
import { censer } from '../../cemetery/rendering/cemeteryShapes'
import { bar, move, pebble, spun } from '../../../itemShapes'
import type { Piece } from '../../../peopleShapes'
import { ringData } from '../../../roundShapes'

const round = (n: number) => Array.from({ length: n }, (_, i) => [Math.cos(i / n * Math.PI * 2), Math.sin(i / n * Math.PI * 2), i] as const)
export type Guarded = { stays: () => Piece[]; lives: () => Piece[] }

// A red paper lantern on a wooden post.
const lantern: Guarded = {
  stays: () => [bar('#6a4a34', [[-0.55, 0, 0, 0.11], [-0.55, 2.3, 0, 0.08]], { sides: 10 }), bar('#6a4a34', [[-0.6, 2.28, 0, 0.06], [0.2, 2.28, 0, 0.05]], { sides: 8 }), bar('#3a2a22', [[0.1, 2.25, 0, 0.015], [0.1, 2, 0, 0.015]], { sides: 6 })],
  lives: () => [spun('#d8453a', [[0, 1], [0.28, 1.04], [0.56, 1.35], [0.56, 1.6], [0.28, 1.94], [0, 1.98]], 0.1, 0, 0, 20), ...[1, 1.94].map((y) => spun('#e7b04e', [[0, y], [0.3, y], [0.3, y + 0.1], [0, y + 0.1]], 0.1, 0, 0, 16)), bar('#e7b04e', [[0.1, 1, 0, 0.05], [0.1, 0.62, 0, 0.09]], { sides: 8 })],
}

export const guardThings: Record<MapId, Guarded> = {
  // The lesson has the lantern of the first map.
  0: lantern,
  1: lantern,
  // The broth pot on its stove.
  2: {
    stays: () => [spun('#8a5a44', [[0, 0], [0.75, 0], [0.62, 0.55], [0, 0.55]], 0, 0, 0, 24), spun('#aeb6c2', [[0, 0.55], [0.66, 0.55], [0.78, 0.7], [0.8, 1.45], [0.86, 1.52], [0.74, 1.55], [0, 1.5]], 0, 0, 0, 30),
      ...[-1, 1].flatMap((s) => move([{ hex: '#7f8894', shape: ringData(0.17, 0.035, 16) }], s * 0.86, 1.2, 0))],
    lives: () => [pebble('#f08a3c', 0, 0.3, 0.62, 0.42, 0.3, 0.2, undefined, 10), pebble('#ffd45c', 0, 0.25, 0.66, 0.2, 0.18, 0.14, undefined, 8), spun('#e0b065', [[0, 1.56], [0.72, 1.54], [0, 1.57]], 0, 0, 0, 24),
      ...[0, 1, 2].map((i) => pebble('#f6f0e2', -0.25 + i * 0.25, 1.95 + i * 0.22, 0, 0.26 - i * 0.04, 0.22, 0.22, undefined, 9)), pebble('#6fa84a', 0.2, 1.6, 0.25, 0.22, 0.06, 0.16, undefined, 8), pebble('#d4533e', -0.3, 1.6, 0.15, 0.12, 0.08, 0.12, undefined, 8)],
  },
  // The park fountain, which runs dry.
  3: { stays: () => move(fountain().stone, 0, 0, 0, 0, 0.72), lives: () => move(fountain().water, 0, 0, 0, 0, 0.72) },
  // The great incense urn, whose sticks burn.
  4: {
    stays: () => move(censer('#b08a4a'), 0, 0, 0, 0, 3.4),
    lives: () => [-0.2, 0, 0.2].flatMap((x, i): Piece[] => [bar('#c4453a', [[x, 1.1, 0, 0.03], [x * 1.6, 1.95 - Math.abs(x) * 0.6, 0, 0.024]], { sides: 6 }), pebble('#ffb347', x * 1.6, 1.99 - Math.abs(x) * 0.6, 0, 0.09, 0.09, 0.09, undefined, 6), pebble('#d9d6e4', x * 2, 2.3 + i * 0.12, 0, 0.18, 0.16, 0.14, undefined, 8)]),
  },
  // The camp fire.
  5: {
    stays: () => [...round(10).map(([x, z, i]) => pebble(['#9a9486', '#857f72'][i % 2], x * 0.8, 0.14, z * 0.8, 0.42, 0.3, 0.38, undefined, 9)), ...round(4).map(([x, z]) => bar('#7a5236', [[x * 0.7, 0.12, z * 0.7, 0.11], [-x * 0.12, 0.62, -z * 0.12, 0.08]], { sides: 8 }))],
    lives: () => ([['#f0642c', 0, 0, 1.45, 0.24], ['#f0642c', -0.3, 0.1, 1.05, 0.18], ['#f0642c', 0.32, -0.05, 1.15, 0.19], ['#ffc23c', -0.06, 0.24, 1.05, 0.18], ['#ffc23c', 0.2, 0.2, 0.8, 0.13], ['#fff0a8', -0.02, 0.4, 0.66, 0.11]] as const)
      .map(([hex, x, z, high, wide], i) => bar(hex, [[x, 0.34, z, wide * 0.7], [x * 1.15, 0.34 + high * 0.3, z, wide], [x * 0.7 + (i % 2 ? 0.1 : -0.1), 0.34 + high * 0.7, z, wide * 0.45], [x * 0.9, 0.34 + high, z, 0.015]], { sides: 12, smooth: 4 })),
  },
  // A great sunflower, whose head is taken.
  6: {
    stays: () => [bar('#5f8f3c', [[0, 0, 0, 0.13], [0.08, 0.9, 0, 0.1], [0, 1.6, 0.05, 0.09]], { sides: 10, smooth: 3 }), ...[-1, 1].map((s) => pebble('#6fa84a', s * 0.45, 0.6 + s * 0.15, 0, 0.75, 0.16, 0.4, [0, 0, s * 0.45], 12))],
    lives: () => [...round(14).map(([x, y, i]) => pebble(['#ffd23c', '#f8b830'][i % 2], x * 0.62, 1.9 + y * 0.62, 0.08 + (i % 2) * 0.03, 0.46, 0.22, 0.12, [0, 0, i / 14 * Math.PI * 2], 10)), pebble('#7a4a2a', 0, 1.9, 0.2, 0.82, 0.82, 0.34, undefined, 18), ...round(8).map(([x, y]) => pebble('#a86a3a', x * 0.2, 1.9 + y * 0.2, 0.37, 0.1, 0.1, 0.08, undefined, 6))],
  },
  // The school drum on its stand.
  7: {
    stays: () => [-1, 1].flatMap((s) => [0.4, -0.4].map((z) => bar('#6a4a34', [[s * 0.85, 0, z, 0.09], [s * 0.35, 1.1, 0, 0.07]], { sides: 8 }))),
    lives: () => [bar('#b8463b', [[0, 1.55, -0.62, 0.6], [0, 1.55, -0.3, 0.74], [0, 1.55, 0.3, 0.74], [0, 1.55, 0.62, 0.6]], { sides: 24, smooth: 3 }), ...[-0.65, 0.65].map((z) => bar('#f1e2c0', [[0, 1.55, z - 0.02, 0.58], [0, 1.55, z + 0.02, 0.58]], { sides: 24, smooth: 0 })),
      ...[-0.58, 0.58].flatMap((z) => round(16).map(([x, y]) => pebble('#e7b04e', x * 0.64, 1.55 + y * 0.64, z, 0.1, 0.1, 0.1, undefined, 6))), bar('#c08a55', [[0.9, 1.1, 0.4, 0.04], [0.55, 2.3, 0.5, 0.04]], { sides: 8 }), pebble('#d8453a', 0.52, 2.36, 0.5, 0.2, 0.2, 0.2, undefined, 8)],
  },
  // A lantern boat heaped with fruit.
  8: {
    stays: () => [bar('#8a5a36', [[-1.35, 0.55, 0, 0.05, 0.05], [-0.85, 0.3, 0, 0.3, 0.45], [0, 0.26, 0, 0.3, 0.62], [0.85, 0.3, 0, 0.3, 0.45], [1.35, 0.55, 0, 0.05, 0.05]], { sides: 18, smooth: 3 }), bar('#6a4a34', [[0, 0.5, -0.1, 0.05], [0, 1.9, -0.1, 0.04]], { sides: 8 })],
    lives: () => [...Array.from({ length: 10 }, (_, k) => pebble(['#e8a13a', '#6fa84a', '#d4533e'][k % 3], -0.75 + (k % 5) * 0.3, 0.68, k < 5 ? -0.18 : 0.18, 0.3, 0.28, 0.3, undefined, 9)), spun('#d8453a', [[0, 1.55], [0.22, 1.6], [0.34, 1.85], [0.22, 2.12], [0, 2.16]], 0, 0, -0.1, 16), pebble('#e7b04e', 0, 2.22, -0.1, 0.18, 0.14, 0.18, undefined, 8)],
  },
  // The desert well, which runs dry.
  9: {
    stays: () => [spun('#c9985a', [[0, 0], [0.9, 0], [0.86, 0.6], [0.94, 0.72], [0.72, 0.74], [0.68, 0.2], [0, 0.2]], 0, 0, 0, 26),
      ...[-0.8, 0.8].map((x) => bar('#7a5236', [[x, 0.6, 0, 0.07], [x, 2.1, 0, 0.06]], { sides: 8 })), bar('#7a5236', [[-0.95, 2.1, 0, 0.08], [0.95, 2.1, 0, 0.08]], { sides: 8 }),
      spun('#a8553f', [[0, 2.62], [0.2, 2.5], [1.15, 2.14], [0, 2.16]], 0, 0, 0, 24)],
    lives: () => [spun('#4fb4cf', [[0, 0.62], [0.7, 0.6], [0, 0.66]], 0, 0, 0, 26), bar('#d9c58e', [[0, 2.05, 0, 0.014], [0, 1.3, 0, 0.014]], { sides: 6 }), spun('#8d6240', [[0, 1.02], [0.18, 1.02], [0.24, 1.32], [0, 1.3]], 0, 0, 0, 16)],
  },
  // A woven basket of young bamboo shoots, which are taken.
  10: {
    stays: () => [spun('#c08a4a', [[0, 0], [0.62, 0], [0.86, 0.5], [0.92, 0.92], [0.84, 0.95], [0.76, 0.5], [0, 0.3]], 0, 0, 0, 30), ...[0.22, 0.5, 0.78].map((y, i) => spun('#e0b56e', [[0.7 + i * 0.1, y - 0.05], [0.76 + i * 0.095, y], [0.7 + i * 0.1, y + 0.05]], 0, 0, 0, 30))],
    lives: () => [...round(7).map(([x, z, i]) => bar(['#d8c06a', '#b9b257'][i % 2], [[x * 0.42, 0.5, z * 0.42, 0.19], [x * 0.5, 1.1, z * 0.5, 0.16], [x * 0.56, 1.55 + (i % 3) * 0.12, z * 0.56, 0.02]], { sides: 12, smooth: 3 })), bar('#e6d27c', [[0, 0.5, 0, 0.25], [0, 1.4, 0, 0.21], [0, 2.15, 0, 0.02]], { sides: 14, smooth: 3 }),
      ...round(5).map(([x, z]) => bar('#7a9a42', [[x * 0.2, 0.95, z * 0.2, 0.07, 0.02], [x * 0.24, 1.5, z * 0.24, 0.05, 0.02], [x * 0.34, 1.75, z * 0.34, 0.01]], { sides: 8, smooth: 3 }))],
  },
  // A glass jar of fireflies on a stump. They are let out.
  11: {
    stays: () => [spun('#6b4a30', [[0, 0], [0.82, 0], [0.62, 0.2], [0.56, 0.62], [0, 0.62]], 0, 0, 0, 22), spun('#c9a06a', [[0, 0.62], [0.52, 0.62], [0, 0.65]], 0, 0, 0, 22), spun('#8a5a36', [[0, 1.98], [0.36, 1.98], [0.36, 2.16], [0, 2.2]], 0, 0, 0, 22)],
    lives: () => [spun('#a9d8c4', [[0, 0.66], [0.42, 0.66], [0.54, 0.84], [0.54, 1.62], [0.36, 1.86], [0.34, 1.98], [0, 1.98]], 0, 0, 0, 26), ...round(9).map(([x, z, i]) => pebble('#fff08a', x * 0.53, 0.95 + (i * 0.37 % 0.7), z * 0.53, 0.17, 0.17, 0.17, undefined, 8))],
  },
}
