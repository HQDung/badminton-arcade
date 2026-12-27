// The city's animals, and what a bite does to anyone: weeds on the head, sleepy
// yellow eyes. Animals face +z and stand on y = 0. (docs/LOOK.md: smooth, real shapes.)
import type { Beast } from './cityFolk'
import { doorShapes, zombieJoints, zombieOf } from './doorShapes'
import { bar, move, pebble } from './itemShapes'
import { legPieces, movedPieces, personPieces, shade, type PersonLook, type Piece } from './peopleShapes'

const both = (make: (side: 1 | -1) => Piece[]) => [...make(-1), ...make(1)]
const ink = '#26242c'
/** What moves on its own: the body, and two sets of legs that swing against each other. */
export type Parts = { body: Piece[]; one: Piece[]; two: Piece[] }
/** How high the legs hang from. */
export const hips: Record<'person' | Beast, number> = { person: 0.8, dog: 0.36, cat: 0, hen: 0.2, duck: 0 }

const paw = (hex: string, x: number, z: number, y = 0): Piece[] => [
  bar(hex, [[x, 0.02 + y, z, 0.055, 0.075], [x, 0.09, z - 0.01, 0.046], [x, -0.17, z - 0.02, 0.05], [x, -0.33, z + 0.015, 0.06, 0.075]].map(([a, b, c, d, e]) => [a, b, c, d, e ?? d] as const), { sides: 10 }),
]
const dog = (coat: string): Parts => {
  const belly = shade(coat, 1.16), dark = shade(coat, 0.72)
  return {
    body: [
      bar(coat, [[0, 0.44, -0.34, 0.09, 0.1], [0, 0.45, -0.2, 0.15, 0.155], [0, 0.45, 0.04, 0.155, 0.17], [0, 0.48, 0.24, 0.14, 0.17], [0, 0.55, 0.35, 0.09, 0.12]], { sides: 18, smooth: 4 }),
      pebble(belly, 0, 0.41, 0.22, 0.22, 0.24, 0.22),
      bar(coat, [[0, 0.5, 0.28, 0.105], [0, 0.66, 0.38, 0.085], [0, 0.74, 0.42, 0.08]], { sides: 14 }),
      pebble(coat, 0, 0.78, 0.45, 0.27, 0.25, 0.27, undefined, 18), bar(belly, [[0, 0.75, 0.52, 0.085, 0.07], [0, 0.73, 0.65, 0.06, 0.05], [0, 0.73, 0.69, 0.035]], { sides: 14 }), pebble(ink, 0, 0.765, 0.705, 0.05, 0.04, 0.035),
      ...both((s) => [bar(dark, [[s * 0.1, 0.88, 0.42, 0.045, 0.03], [s * 0.15, 0.86, 0.42, 0.055, 0.022], [s * 0.17, 0.76, 0.43, 0.035, 0.018]], { sides: 10 }), pebble(ink, s * 0.066, 0.81, 0.567, 0.036, 0.042, 0.02)]),
      bar(coat, [[0, 0.5, -0.36, 0.045], [0, 0.62, -0.47, 0.042], [0, 0.74, -0.46, 0.035], [0, 0.78, -0.38, 0.015]], { sides: 10, smooth: 4 }),
      bar('#e0584d', [[-0.09, 0.62, 0.35, 0.018], [0, 0.585, 0.45, 0.018], [0.09, 0.62, 0.35, 0.018], [0, 0.665, 0.28, 0.018], [-0.09, 0.62, 0.35, 0.018]], { sides: 6, smooth: 4 }),
    ],
    one: [...paw(coat, -0.1, 0.24), ...paw(coat, 0.1, -0.24)], two: [...paw(coat, 0.1, 0.24), ...paw(coat, -0.1, -0.24)],
  }
}
/** Sits with its tail round its feet. */
const cat = (coat: string): Parts => {
  const dark = shade(coat, 0.74), pale = shade(coat, 1.22)
  return { one: [], two: [], body: [
    bar(coat, [[0, 0.02, -0.06, 0.15, 0.17], [0, 0.14, -0.06, 0.16, 0.18], [0, 0.3, 0, 0.115, 0.125], [0, 0.42, 0.04, 0.08, 0.085]], { sides: 18, smooth: 4 }), pebble(pale, 0, 0.27, 0.09, 0.14, 0.24, 0.1),
    ...both((s) => [bar(coat, [[s * 0.055, 0.28, 0.09, 0.035], [s * 0.055, 0.1, 0.12, 0.03], [s * 0.055, 0.025, 0.145, 0.034, 0.045]], { sides: 9 }), pebble(coat, s * 0.13, 0.09, 0, 0.1, 0.17, 0.22)]),
    pebble(coat, 0, 0.51, 0.07, 0.25, 0.21, 0.215, undefined, 18), pebble(pale, 0, 0.475, 0.155, 0.105, 0.07, 0.06), pebble('#d98078', 0, 0.495, 0.183, 0.026, 0.02, 0.018),
    ...both((s) => [bar(coat, [[s * 0.075, 0.57, 0.07, 0.05, 0.025], [s * 0.1, 0.665, 0.065, 0.006, 0.006]], { sides: 8 }), pebble(ink, s * 0.055, 0.53, 0.162, 0.034, 0.042, 0.02)]),
    ...[-0.05, 0, 0.05].map((x) => bar(dark, [[x, 0.6, 0.12, 0.01], [x, 0.612, 0.05, 0.012]], { sides: 5 })),
    bar(dark, [[0.03, 0.05, -0.22, 0.035], [0.18, 0.04, -0.13, 0.036], [0.2, 0.035, 0.05, 0.034], [0.09, 0.035, 0.18, 0.024]], { sides: 9, smooth: 4 }),
  ] }
}
const hen = (coat: string): Parts => {
  const wing = shade(coat, 0.84), leg = (s: number): Piece[] => [
    bar('#e8a13a', [[s * 0.05, 0.02, 0, 0.014], [s * 0.05, -0.185, 0.01, 0.012]], { sides: 6 }), ...[-0.5, 0, 0.5].map((a) => bar('#e8a13a', [[s * 0.05, -0.185, 0.01, 0.011], [s * 0.05 + Math.sin(a) * 0.07, -0.192, 0.01 + Math.cos(a) * 0.07, 0.006]], { sides: 5 })),
  ]
  return { one: leg(-1), two: leg(1), body: [
    bar(coat, [[0, 0.42, -0.25, 0.03, 0.05], [0, 0.33, -0.12, 0.11, 0.12], [0, 0.3, 0.02, 0.125, 0.125], [0, 0.35, 0.12, 0.085, 0.095], [0, 0.47, 0.155, 0.05], [0, 0.55, 0.165, 0.045]], { sides: 16, smooth: 4 }),
    pebble(coat, 0, 0.56, 0.17, 0.105, 0.11, 0.11),
    ...both((s) => [pebble(wing, s * 0.115, 0.33, -0.03, 0.05, 0.14, 0.23), pebble(ink, s * 0.045, 0.575, 0.2, 0.018, 0.022, 0.014)]),
    ...[-0.05, 0, 0.05].map((x) => bar(wing, [[x * 0.6, 0.38, -0.2, 0.03, 0.02], [x * 1.2, 0.52, -0.31, 0.026, 0.012], [x * 1.4, 0.55, -0.35, 0.006]], { sides: 7 })),
    bar('#efb04a', [[0, 0.55, 0.21, 0.02], [0, 0.543, 0.265, 0.004]], { sides: 7 }),
    ...[0, 1, 2].map((i) => pebble('#d8433a', 0, 0.625 - i * 0.008, 0.2 - i * 0.035, 0.022, 0.05, 0.04)), pebble('#d8433a', 0, 0.505, 0.215, 0.026, 0.05, 0.026),
  ] }
}
export const beastParts = (kind: Beast, coat: string): Parts => kind === 'dog' ? dog(coat) : kind === 'hen' ? hen(coat) : cat(coat)

/** Splits a person at the hips, so the legs can walk. */
export function personParts(look: PersonLook): Parts {
  const legs = legPieces(look), half = legs.length / 2, drop = (pieces: Piece[]) => movedPieces(pieces, 0, -hips.person, 0)
  return { body: personPieces(look).slice(legs.length), one: drop(legs.slice(0, half)), two: drop(legs.slice(half)) }
}
/** The same clothes, on somebody from the other side of the door. */
export function zombieFolk(shirt: string, pants: string): Parts {
  const parts = zombieOf(shirt, pants), pose: Record<string, [number, number, number]> = { armL: [-1.15, 0, 0], armR: [-1.45, 0, 0], head: [0.1, 0.1, -0.16], weed: [0.1, 0.1, -0.16] }
  const at = (part: string) => movedPieces([...parts[part]], ...zombieJoints[part as keyof typeof zombieJoints] as [number, number, number], pose[part])
  return { body: ['body', 'head', 'weed', 'armL', 'armR'].flatMap(at), one: [...parts.legL], two: [...parts.legR] }
}

const crown: Record<Beast, { y: number; z: number; eye: readonly [x: number, y: number, z: number]; size: number }> = {
  dog: { y: 0.89, z: 0.43, eye: [0.066, 0.81, 0.572], size: 0.62 }, cat: { y: 0.6, z: 0.06, eye: [0.055, 0.53, 0.168], size: 0.55 },
  hen: { y: 0.61, z: 0.16, eye: [0.047, 0.575, 0.2], size: 0.4 }, duck: { y: 1.66, z: -0.24, eye: [0.15, 1.4, -0.52], size: 0.9 },
}
/** Weeds and yellow eyes for a bitten animal. The duck of the club faces -z. */
export function biteMark(kind: Beast): Piece[] {
  const { y, z, eye: [ex, ey, ez], size } = crown[kind], out = kind === 'duck' ? -1 : 1
  return [
    ...both((s) => [pebble('#fff2a0', s * ex, ey, ez, 0.1 * size, 0.11 * size, 0.035), pebble('#2a2a30', s * ex, ey, ez + out * 0.014, 0.035 * size, 0.04 * size, 0.02)]),
    ...move([...doorShapes.zombie.weed], 0, y - 0.2 * size, z, 0, size),
  ]
}
