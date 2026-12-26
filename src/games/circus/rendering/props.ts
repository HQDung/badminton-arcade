// The things of the first night in their real shapes, grouped by the parts that move
// apart or are picked one by one. Each group lies round its own joint; an act faces +z.
import { coral, count, cream, gold, sheet, tau } from '../../../circusShapes'
import { bar, pebble, spun } from '../../../itemShapes'
import { shade, type Piece } from '../../../peopleShapes'
import { placed, ringData, type Ring } from '../../../roundShapes'
import { crankLength, saddleHeight, seatHeight, wheelRadius } from './propSizes'

export const teal = '#2f9c95', pink = '#d9577e', blue = '#5f7fb8'
const steel = '#c9ced6', rubber = '#3a3142'
const ring = (hex: string, r: number, thick: number, at: readonly [number, number, number], turn: readonly [number, number, number] = [0, 0, 0], sides?: number): Piece => ({ hex, shape: placed(ringData(r, thick, sides), ...at, turn) })

/** Six panels sewn together, with a button at each pole. */
function ball(hex: string): Piece[] {
  const r = 0.12, dot = (a: number, up: number): [number, number, number] => [Math.cos(a) * Math.cos(up) * r, Math.sin(up) * r, Math.sin(a) * Math.cos(up) * r]
  return [
    ...count(6, (i) => [sheet(i % 2 ? '#fff3dc' : hex, (u, v) => dot((i + 1 - u) / 6 * tau, (v - 0.5) * Math.PI * 0.94), 4, 12, 0.008)]),
    ...([-1, 1] as const).map((s) => pebble(gold, 0, s * r * 0.985, 0, 0.05, 0.02, 0.05)),
  ]
}

/** A clown's shoe: a swollen toe, a thick sole and a bow. */
const shoe = (): Piece[] => [
  bar(coral, [[0, 0.0, 0.17, 0.045, 0.05], [0, 0.004, 0.1, 0.062, 0.062], [0, 0, 0, 0.066, 0.058], [0, 0.01, -0.12, 0.094, 0.078], [0, 0.004, -0.2, 0.07, 0.055]], { sides: 18, ends: 0.9 }),
  bar('#fff3dc', [[0, -0.052, 0.19, 0.05, 0.02], [0, -0.052, 0.06, 0.07, 0.02], [0, -0.052, -0.08, 0.085, 0.02], [0, -0.05, -0.21, 0.085, 0.02]], { sides: 14, ends: 0.8 }),
  bar(shade(coral, 0.78), [[0, 0.03, 0.115, 0.05, 0.05], [0, 0.1, 0.125, 0.052, 0.052]], { sides: 14, ends: 0.1 }),
  ring(gold, 0.05, 0.011, [0, 0.105, 0.125], [0, 0, 0], 18),
  ...([-1, 1] as const).map((s) => bar(gold, [[0, 0.075, 0.03, 0.01], [s * 0.05, 0.1, 0.02, 0.024], [s * 0.075, 0.078, 0.02, 0.01]], { sides: 8 })),
  pebble(gold, 0, 0.078, 0.028, 0.03, 0.026, 0.026),
]

/** The rubber chicken, hanging by nothing: a long neck, a comb, and legs that dangle. */
const chicken = (): Piece[] => {
  const skin = '#f6d06b', red = '#d8453c'
  return [
    bar(skin, [[0, -0.12, 0, 0.03], [0, -0.07, 0, 0.066, 0.058], [0, 0, 0.004, 0.07, 0.06], [0, 0.07, 0, 0.04, 0.036], [0, 0.14, 0, 0.026], [0, 0.2, 0, 0.028]], { sides: 16 }),
    pebble(skin, 0, 0.225, 0.006, 0.078, 0.08, 0.086),
    bar('#ef9a3c', [[0, 0.222, 0.036, 0.02, 0.016], [0, 0.212, 0.09, 0.004]], { sides: 10 }),
    ...([[0.268, -0.024, 0.026], [0.28, 0.0, 0.032], [0.268, 0.026, 0.026]] as const).map(([y, z, w]) => pebble(red, 0, y, z, 0.016, 0.04, w)),
    pebble(red, 0, 0.176, 0.044, 0.02, 0.042, 0.016),
    ...([-1, 1] as const).flatMap((s) => [
      pebble('#2b1f2c', s * 0.034, 0.236, 0.026, 0.012, 0.016, 0.016),
      bar(shade(skin, 0.9), [[s * 0.056, 0.04, 0, 0.02, 0.014], [s * 0.092, -0.01, 0.006, 0.03, 0.014], [s * 0.1, -0.075, 0.012, 0.01, 0.008]], { sides: 10 }),
      bar(shade(skin, 0.84), [[s * 0.028, -0.11, 0, 0.016], [s * 0.036, -0.18, 0.012, 0.01], [s * 0.032, -0.25, 0, 0.01]], { sides: 8 }),
      ...([-0.5, 0, 0.5] as const).map((a) => bar('#ef9a3c', [[s * 0.032, -0.25, 0, 0.009], [s * 0.032 + Math.sin(a) * 0.045, -0.262, Math.cos(a) * 0.045, 0.005]], { sides: 6 })),
    ]),
  ]
}

/** A plate with a coloured band, standing on its foot. */
const plate = (hex: string): Piece[] => [
  spun('#fff6e4', [[0, 0.014], [0.1, 0.014], [0.14, 0.018], [0.2, 0.042], [0.207, 0.046], [0.213, 0.047], [0.216, 0.044], [0.213, 0.04], [0.2, 0.034], [0.14, 0.007], [0.1, 0.003], [0.093, -0.002], [0.085, -0.006], [0.072, -0.006], [0.064, -0.002], [0.058, 0.002], [0, 0.002]], 0, 0, 0, 28),
  // The band is laid on, with a worn edge.
  spun(hex, [[0.147, 0.0185], [0.151, 0.0235], [0.168, 0.0305], [0.184, 0.038], [0.188, 0.036]]),
  ring(gold, 0.213, 0.005, [0, 0.0455, 0], [0, 0, 0], 32),
]

const wheel = (): Piece[] => [
  ring(rubber, wheelRadius - 0.03, 0.03, [0, 0, 0], [0, 0, Math.PI / 2], 36),
  ring(coral, wheelRadius - 0.065, 0.014, [0, 0, 0], [0, 0, Math.PI / 2], 32),
  ...count(12, (i) => { const a = i / 12 * tau, r = wheelRadius - 0.066; return [bar(steel, [[0, Math.cos(a) * 0.03, Math.sin(a) * 0.03, 0.0055], [0, Math.cos(a) * r, Math.sin(a) * r, 0.0055]], { sides: 5 })] }),
  bar(gold, [[-0.05, 0, 0, 0.034, 0.034], [0.05, 0, 0, 0.034, 0.034]], { sides: 14, ends: 0.3 }),
]
/** The seat, its post and the fork, from the hub at y = 0. */
const frame = (): Piece[] => [
  ...([-1, 1] as const).map((s) => bar(gold, [[s * 0.068, 0, 0, 0.016], [s * 0.068, 0.3, 0, 0.018], [s * 0.05, wheelRadius + 0.05, 0, 0.02], [0, wheelRadius + 0.085, 0, 0.022]], { sides: 10 })),
  bar(steel, [[0, wheelRadius + 0.07, 0, 0.02], [0, saddleHeight - wheelRadius - 0.02, 0, 0.02]], { sides: 12, ends: 0.1 }),
  bar(coral, [[0, saddleHeight - wheelRadius + 0.05, 0.15, 0.036, 0.024], [0, saddleHeight - wheelRadius + 0.018, 0.07, 0.044, 0.03], [0, saddleHeight - wheelRadius + 0.012, -0.03, 0.06, 0.032], [0, saddleHeight - wheelRadius + 0.05, -0.14, 0.066, 0.026]], { sides: 16, ends: 0.8 }),
]
const crank = (): Piece[] => ([-1, 1] as const).flatMap((s) => [
  bar(steel, [[s * 0.09, 0, 0, 0.014], [s * 0.1, -s * crankLength, 0, 0.012]], { sides: 8 }),
  bar(rubber, [[s * 0.1, -s * crankLength, 0, 0.022, 0.036], [s * 0.2, -s * crankLength, 0, 0.022, 0.036]], { sides: 12, square: 3, ends: 0.3 }),
])

/** A bentwood chair: a round seat, four turned-out legs, a hoop between them and a bent back. */
function chair(hex: string, seat: string): Piece[] {
  const h = seatHeight, hoop = (r: number, top: number): Ring[] => Array.from({ length: 13 }, (_, i): Ring => {
    const a = Math.PI * i / 12
    return [Math.cos(a) * r, h - 0.02 + Math.sin(a) ** 0.62 * top, -0.17 - Math.sin(a) * top * 0.16, 0.016]
  })
  return [
    spun(hex, [[0, h - 0.045], [0.205, h - 0.045], [0.222, h - 0.034], [0.222, h - 0.012], [0.21, h - 0.002], [0.18, h - 0.002], [0, h - 0.002]], 0, 0, 0, 26),
    spun(seat, [[0, h], [0.15, h], [0.176, h - 0.004], [0.176, h - 0.012], [0, h - 0.012]], 0, 0, 0, 24),
    ...([-1, 1] as const).flatMap((s) => ([-1, 1] as const).map((d) => bar(hex, [[s * 0.135, h - 0.03, d * 0.135, 0.02], [s * 0.142, h * 0.5, d * 0.142, 0.018], [s * 0.158, 0, d * 0.158, 0.015]], { sides: 9, ends: 0.4 }))),
    ring(hex, 0.186, 0.01, [0, h * 0.42, 0], [0, 0, 0], 26),
    bar(hex, hoop(0.17, 0.46), { sides: 9 }),
    bar(hex, hoop(0.095, 0.33), { sides: 8 }),
  ]
}

const shapes = {
  ball: { coral: ball(coral), teal: ball(teal), pink: ball(pink) },
  shoe: { shoe: shoe() },
  chicken: { chicken: chicken() },
  plate: { coral: plate(coral), teal: plate(teal), gold: plate(gold), pink: plate(pink), blue: plate(blue) },
  unicycle: { frame: frame(), wheel: wheel(), crank: crank() },
  chair: { coral: chair(coral, cream), cream: chair(cream, coral), teal: chair(teal, gold) },
} satisfies Record<string, Record<string, Piece[]>>

export type PropName = keyof typeof shapes
export const propShapes: Record<PropName, Record<string, Piece[]>> = shapes
export const propNames = Object.keys(shapes) as PropName[]
/** The parts of each model, in the order they stand beside one another in the file. */
export const propGroups = Object.fromEntries(propNames.map((name) => [name, Object.keys(shapes[name])])) as Record<PropName, string[]>
