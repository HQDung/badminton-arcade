// The bird and the ring of Flappy Bird, in metres. The bird faces +z round its own middle, each wing round its
// joint; the ring stands across z round its middle; its post is one metre long and hangs from y = 0. Pure numbers.
import { coin, panel } from '../../../buildingShapes'
import { bar, pebble } from '../../../itemShapes'
import type { Piece } from '../../../peopleShapes'
import { placed, ringData } from '../../../roundShapes'
import { ringRadius, tube } from '../gameplay/flight'

const yellow = '#dfa927', eye = '#f4eee8', pupil = '#2b2620', beak = '#e2512f'
export const green = '#1f8048', post = '#1b6b3a', red = '#a81b16', redPost = '#8a1512'
/** The bird is modelled this big round; the flight draws it at the size of its rules. */
export const modelRadius = 0.5
export const wingAt = 0.44
const both = [-1, 1] as const

const wing = (side: 1 | -1): Piece[] => [
  bar(yellow, [[0, 0, 0.02, 0.06, 0.12], [side * 0.16, 0.01, 0, 0.05, 0.18], [side * 0.34, 0, -0.03, 0.035, 0.15], [side * 0.46, -0.01, -0.06, 0.02, 0.07]], { sides: 12 }),
]

export const shapes = {
  bird: {
    body: [
      pebble(yellow, 0, 0, 0, modelRadius * 2, modelRadius * 2, modelRadius * 2, undefined, 28),
      ...both.flatMap((s) => [
        pebble(eye, s * 0.21, 0.36, 0.2, 0.24, 0.24, 0.24, undefined, 14),
        pebble(pupil, s * 0.22, 0.39, 0.3, 0.1, 0.12, 0.07, undefined, 10),
      ]),
      bar(beak, [[0, 0.06, 0.44, 0.12, 0.09], [0, 0.04, 0.6, 0.07, 0.05], [0, 0.02, 0.72, 0.015, 0.012]], { sides: 12 }),
      bar(yellow, [[0, 0.02, -0.46, 0.08, 0.05], [0, 0.08, -0.64, 0.05, 0.025]], { sides: 10 }),
    ],
    left: wing(-1),
    right: wing(1),
  },
  ring: {
    ring: [{ hex: green, shape: placed(ringData(ringRadius, tube, 56, 12), 0, 0, 0, [Math.PI / 2, 0, 0]) }],
    post: [bar(post, [[0, 0, 0, 0.2], [0, -1, 0, 0.2]], { sides: 16, smooth: 1, ends: 0 })],
  },
} satisfies Record<string, Record<string, Piece[]>>

export type ModelName = keyof typeof shapes
export const modelNames = Object.keys(shapes) as ModelName[]
export const groupsOf = (name: ModelName): string[] => Object.keys(shapes[name])
export const piecesOf = (name: ModelName, group: string): Piece[] => (shapes[name] as Record<string, Piece[]>)[group]

/** A Xu, standing across z round its middle: a rim, a paler face and a raised ring on both sides, as on its icon. */
export const coinPieces = (): Piece[] => [
  panel('#e8982a', coin(0.5, 32), 0, 0, 0, 0.1), panel('#e8982a', coin(0.5, 32), 0, 0, 0, 0.1, [0, Math.PI, 0]),
  ...[0, Math.PI].flatMap((yaw) => { const s = yaw ? -1 : 1; return [
    panel('#ffd45c', coin(0.42, 32), 0, 0, s * 0.055, 0.04, [0, yaw, 0]),
    { hex: '#e8982a', shape: placed(ringData(0.24, 0.035, 28, 6), 0, 0, s * 0.08, [Math.PI / 2, 0, 0]) },
  ] }),
]
