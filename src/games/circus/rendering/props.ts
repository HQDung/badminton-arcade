// The things of the acts in their real shapes, grouped by the parts that move
// apart or are picked one by one. Each group lies round its own joint; an act faces +z.
import { coral, count, cream, gold, lathe, sheet, tau } from '../../../circusShapes'
import { bar, pebble, spun } from '../../../itemShapes'
import { shade, type Piece } from '../../../peopleShapes'
import { eggData, placed, ringData, type Ring } from '../../../roundShapes'
import { armchairSeat, barrelLong, bikeWheel, boardHalf, boardHeight, cabinetDeep, cabinetFloor, cabinetHalf, cabinetTop, cannonAxis, crankLength, dartWheelRadius, drumHigh, drumWide, hatBrim, hatHeight, mirrorFloor, mirrorHalf, mirrorTop, poleHalf, saddleHeight, scarfLength, seatHeight, spinnerRadius, stickHeight, trapezeRope, wheelRadius } from './propSizes'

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

// --- The second night ---
/** The long pole of the rope walker: wound with a stripe towards its ends, a cord grip in the middle, and a tassel at each end. */
function pole(): Piece[] {
  const at = (x: number, r: number): Ring => [x, 0, 0, r, r]
  return [
    bar(cream, [at(-poleHalf, 0.02), at(-0.5, 0.029), at(0.5, 0.029), at(poleHalf, 0.02)], { sides: 12, ends: 0.2 }),
    ...([-1, 1] as const).flatMap((s) => [
      ...count(6, (i) => { const x = s * (0.62 + i * 0.18); return [bar(i % 2 ? teal : coral, [at(x, 0.0325 - i * 0.0012), at(x + s * 0.09, 0.0318 - i * 0.0012)], { sides: 10, ends: 0.2, smooth: 1 })] }),
      pebble(gold, s * poleHalf, 0, 0, 0.1, 0.1, 0.1, undefined, 14),
      ...count(7, (i) => { const a = i / 7 * tau, r = 0.045; return [bar(i % 2 ? coral : '#e88a6c', [[s * poleHalf, -0.03, 0, 0.012], [s * poleHalf + Math.cos(a) * r, -0.12, Math.sin(a) * r, 0.014], [s * poleHalf + Math.cos(a) * r * 0.8, -0.24, Math.sin(a) * r * 0.8, 0.006]], { sides: 5, smooth: 1 })] }),
    ]),
    ...count(7, (i) => [ring(gold, 0.03, 0.01, [(i - 3) * 0.044, 0, 0], [0, 0, Math.PI / 2], 10)]),
  ]
}
/** A balloon with its knot and a string that curls. */
const balloon = (): Piece[] => [
  // Full above, drawn in towards the knot.
  lathe(pink, [...Array.from({ length: 20 }, (_, i): [number, number] => { const a = i / 20 * Math.PI, y = Math.cos(a); return [0.206 * Math.sin(a) * (y < 0 ? 1 + 0.34 * y : 1), y > 0 ? 0.02 + 0.22 * y : 0.02 + 0.282 * y] }), [0, -0.262]], 0, 0, 0, 28),
  lathe(shade(pink, 0.8), [[0, -0.252], [0.018, -0.256], [0.036, -0.29], [0.03, -0.296], [0, -0.28]]),
  // Light on the rubber.
  sheet('#f6b3c6', (u, v) => { const a = 0.35 + (u - 0.5) * 0.34 * (0.12 + 0.88 * Math.sin(v * Math.PI)), y = 0.06 + v * 0.12, r = 0.207 * Math.sqrt(1 - Math.max(0, (y - 0.03) / 0.215) ** 2) + 0.002; return [Math.sin(a) * r, y, Math.cos(a) * r] }, 6, 8, 0.004),
  bar('#f2e4c4', Array.from({ length: 12 }, (_, i): Ring => { const t = i / 11; return [Math.sin(t * 9) * 0.03 * t, -0.29 - t * 0.55, Math.cos(t * 9) * 0.03 * t - 0.03 * t, 0.005] }), { sides: 5 }),
]
/** A turned stick in its foot, thin at the top where the plate dances. */
const stick = (): Piece[] => [
  lathe('#8a5a44', [[0, 0], [0.13, 0], [0.135, 0.02], [0.12, 0.045], [0.06, 0.06], [0.045, 0.1], [0, 0.1]]),
  bar('#e4bd85', [[0, 0.06, 0, 0.026], [0, stickHeight * 0.5, 0, 0.019], [0, stickHeight - 0.02, 0, 0.011]], { sides: 10, ends: 0.2 }),
  ...([0.34, 0.42, 0.5] as const).map((y, i) => ring(i % 2 ? gold : coral, 0.024, 0.008, [0, y, 0], [0, 0, 0], 14)),
  pebble(gold, 0, stickHeight - 0.01, 0, 0.034, 0.03, 0.034),
]
/** A plate that shows how fast it turns: six swept petals of its own colour on cream, and a deep foot for the stick. */
function spinner(hex: string): Piece[] {
  const r = spinnerRadius, rise = (d: number) => 0.012 + 0.075 * (d / r) ** 2.4
  return [
    lathe('#fff6e4', [[0, 0.012], [r * 0.4, 0.02], [r * 0.7, rise(r * 0.7)], [r * 0.94, rise(r * 0.94)], [r, rise(r) + 0.002], [r * 1.005, rise(r) - 0.008], [r * 0.94, rise(r * 0.94) - 0.018], [r * 0.7, rise(r * 0.7) - 0.018], [r * 0.4, 0], [0, -0.004]], 0, 0, 0, 36),
    ring('#fff6e4', r * 0.28, 0.012, [0, -0.012, 0], [0, 0, 0], 24),
    ...count(6, (i) => [sheet(i % 2 ? hex : shade(hex, 1.22), (u, v) => {
      const d = r * (0.2 + v * 0.7), a = i / 6 * tau + v * 0.75 + (u - 0.5) * (0.35 + 0.5 * Math.sin(v * Math.PI * 0.8))
      return [Math.cos(a) * d, rise(d) + 0.01, Math.sin(a) * d]
    }, 6, 8, 0.006)]),
    ring(hex, r - 0.004, 0.011, [0, rise(r) - 0.003, 0], [0, 0, 0], 36),
    lathe(hex, [[0, 0.034], [0.03, 0.03], [0.045, 0.018], [0.045, 0.01], [0, 0.01]], 0, 0, 0, 18),
  ]
}
/** The seven colours in the order of a rainbow. */
export const rainbow = { coral: '#d8503f', orange: '#ee8a3a', gold: '#f0bd3c', green: '#5fa85a', teal: '#2f9c95', blue: '#4f7fd0', violet: '#9560b8' } as const

/** A top hat standing on its brim: a waisted crown, a brim that curls up at the sides, a wide band with a bow. */
function tophat(): Piece[] {
  const felt = '#46356b', h = hatHeight, r = 0.215, edge = ringData(hatBrim, 0.0115, 40, 7)
  return [
    lathe(felt, [[0, h], [r * 0.94, h], [r * 1.0, h - 0.004], [r * 1.045, h - 0.014], [r * 1.068, h - 0.03], [r * 1.065, h - 0.05], [r * 0.99, h * 0.6], [r * 0.97, h * 0.3], [r * 1.02, 0.03], [r * 1.0, 0.016], [r * 0.96, 0.009], [r * 0.92, 0.012], [0.19, 0.024], [0.188, h - 0.06], [0.176, h - 0.038], [0.15, h - 0.03], [0, h - 0.03]], 0, 0, 0, 36),
    sheet(shade(felt, 1.12), (u, v) => { const a = u * tau, d = r * 0.98 + v * (hatBrim - r * 0.98), up = 0.05 * v * v * Math.cos(a) ** 2; return [Math.cos(a) * d, 0.014 + up, Math.sin(a) * d * 0.94] }, 40, 5, 0.016),
    { hex: gold, shape: { ...edge, positions: edge.positions.flatMap((_, i, p) => i % 3 ? [] : [p[i], p[i + 1] + 0.014 + 0.05 * (p[i] / hatBrim) ** 2, p[i + 2] * 0.94]) } },
    lathe(coral, [[r * 0.94, 0.03], [r * 0.99, 0.031], [r * 1.025, 0.036], [r * 1.035, 0.046], [r * 1.005, 0.13], [r * 0.99, 0.138], [r * 0.96, 0.141], [r * 0.93, 0.141]], 0, 0, 0, 36),
    ...([-1, 1] as const).map((s) => pebble(coral, s * 0.05, 0.088, r * 1.03, 0.085, 0.07, 0.036, [0, 0, s * 0.18])),
    pebble(gold, 0, 0.088, r * 1.07, 0.036, 0.042, 0.03),
  ]
}
/** A full rose on a short stem: cupped petals in three rounds about a bud. */
function rose(): Piece[] {
  const petals = (n: number, r: number, high: number, wide: number, open: number, hex: string, turn: number) => count(n, (i) => {
    const a = i / n * tau + turn
    return [sheet(hex, (u, v) => {
      const side = (u - 0.5) * wide * Math.sin(Math.PI * (0.16 + v * 0.72)), d = r * (0.35 + 0.65 * v) + open * v * v, w = a + side
      return [Math.sin(w) * d, 0.02 + high * v - open * 0.5 * v ** 4, Math.cos(w) * d]
    }, 7, 6, 0.01)]
  })
  return [
    ...petals(5, 0.105, 0.115, 2.1, 0.045, '#e4506a', 0), ...petals(4, 0.075, 0.14, 2.2, 0.014, '#ee6f84', 0.6), ...petals(3, 0.042, 0.155, 2.6, 0, '#f58ea0', 0.2),
    pebble('#d63f5b', 0, 0.12, 0, 0.05, 0.08, 0.05),
    lathe('#58873c', [[0, 0.03], [0.04, 0.03], [0.05, 0.015], [0.02, -0.02], [0, -0.02]]),
    bar('#58873c', [[0, 0, 0, 0.012], [0.01, -0.14, 0, 0.01], [0, -0.26, 0, 0.009]], { sides: 7 }),
    ...([-1, 1] as const).map((s) => sheet('#6f9c4b', (u, v) => [s * (0.008 + v * 0.13), -0.12 - s * 0.03 + v * 0.05 - 0.05 * v * v, (u - 0.5) * 0.075 * Math.sin(Math.PI * (0.06 + v * 0.9))], 4, 6, 0.006)),
  ]
}
/** One silk square of the endless scarf, drawn through a knot at each end; it hangs down from y = 0. */
const scarf = (hex: string): Piece[] => {
  const l = scarfLength
  return [
    ...([-1, 0, 1] as const).map((k) => sheet(k ? hex : shade(hex, 1.16), (u, v) => {
      const w = Math.sin(v * Math.PI) ** 0.7, fold = Math.sin(u * tau * 1.5 + k) * 0.016 * w
      return [(u - 0.5) * (0.03 + 0.1 * w) + k * 0.02 * w, -l * v, fold + k * 0.02 * w]
    }, 10, 8, 0.008)),
    pebble(shade(hex, 0.86), 0, -0.008, 0, 0.056, 0.05, 0.052),
    ...([-1, 1] as const).map((s) => bar(hex, [[0, -0.01, 0, 0.014, 0.01], [s * 0.05, 0.022, 0.012, 0.02, 0.008], [s * 0.085, 0.012, 0.02, 0.004, 0.004]], { sides: 7 })),
  ]
}

// --- The third night ---
/** A trapeze round the point it hangs from: two laid ropes with a splice at each end, and a bar bound with tape where the hands go. */
function trapeze(): Piece[] {
  const half = 0.36, y = -trapezeRope
  return [
    ...([-1, 1] as const).flatMap((s) => [
      ...count(2, (k) => [bar(k ? '#f2e4c4' : '#dcc79c', Array.from({ length: 33 }, (_, i): Ring => { const t = i / 32, a = t * tau * 9 + k * Math.PI; return [Math.cos(a) * 0.009, -0.04 + (y + 0.06) * t, s * half + Math.sin(a) * 0.009, 0.0125] }), { sides: 6, smooth: 1 })]),
      bar(coral, [[0, y + 0.2, s * half, 0.024], [0, y + 0.03, s * half, 0.026]], { sides: 12, ends: 0.4 }),
      ring(gold, 0.034, 0.011, [0, -0.02, s * half], [Math.PI / 2, 0, 0], 16),
      pebble(gold, 0, y, s * (half + 0.105), 0.075, 0.075, 0.06),
    ]),
    bar('#d8b27a', [[0, y, -half - 0.09, 0.026], [0, y, half + 0.09, 0.026]], { sides: 14, ends: 0.3 }),
    ...count(9, (i) => [ring(i % 2 ? cream : coral, 0.026, 0.0095, [0, y, (i - 4) * 0.062], [Math.PI / 2, 0, 0], 14)]),
  ]
}
/** The board of the seesaw round its axle: a long plank that bends a little, a padded round end for each jumper, and gold straps. */
function board(): Piece[] {
  const long = boardHalf + 0.26, wide = 0.27, bend = (x: number) => -0.035 * (x / long) ** 2
  const rim = (x: number) => wide * Math.min(1, Math.sqrt(Math.max(0, 1 - Math.max(0, (Math.abs(x) - (long - wide)) / wide) ** 2)) + 0.001)
  return [
    ...count(3, (k) => [sheet(['#c98d58', '#b57647', '#c98d58'][k], (u, v) => { const x = long * Math.sin((u - 0.5) * Math.PI); return [x, bend(x) + 0.03, ((k + v) / 3 - 0.5) * 2 * rim(x)] }, 48, 2, 0.05)]),
    ...([-1, 1] as const).flatMap((s) => [
      // The pad: leather, a little domed, with a gold rim.
      lathe(s < 0 ? coral : teal, [[0, 0.052], [0.12, 0.05], [0.2, 0.036], [0.222, 0.012], [0.21, 0], [0, 0]], s * boardHalf, bend(boardHalf) + 0.036, 0, 32),
      ring(gold, 0.222, 0.011, [s * boardHalf, bend(boardHalf) + 0.046, 0], [0, 0, 0], 32),
      sheet(gold, (u, v) => { const x = s * (0.62 + (v - 0.5) * 0.07); return [x, bend(x) + 0.04, (u - 0.5) * 2 * (wide + 0.006)] }, 6, 1, 0.012),
    ]),
    bar(gold, [[0, 0, -wide - 0.06, 0.036], [0, 0, wide + 0.06, 0.036]], { sides: 18, ends: 0.3 }),
  ]
}
/** Its stand: two arched frames on a round foot, with a boss for the axle. */
const stand = (): Piece[] => [
  lathe(coral, [[0, 0.05], [0.4, 0.05], [0.43, 0.035], [0.44, 0.012], [0.43, 0], [0, 0]], 0, 0, 0, 40),
  ring(gold, 0.425, 0.012, [0, 0.045, 0], [0, 0, 0], 40),
  ...([-1, 1] as const).flatMap((s) => [
    bar(cream, [[-0.3, 0.04, s * 0.2, 0.034], [-0.2, boardHeight * 0.6, s * 0.25, 0.03], [0, boardHeight - 0.01, s * 0.3, 0.034], [0.2, boardHeight * 0.6, s * 0.25, 0.03], [0.3, 0.04, s * 0.2, 0.034]], { sides: 12, smooth: 5 }),
    pebble(gold, 0, boardHeight, s * 0.33, 0.12, 0.12, 0.05, undefined, 20),
  ]),
]
/** A deep armchair that looks along +z: a buttoned back, rolled arms, a fat cushion and turned feet. */
function armchair(): Piece[] {
  const plush = '#b8446a', deep = shade(plush, 0.8), h = armchairSeat
  return [
    // The body under the cushion, and its skirt with a cord.
    bar(deep, [[0, 0.13, 0.02, 0.44, 0.37], [0, h - 0.13, 0.02, 0.45, 0.38]], { sides: 24, square: 5, ends: 0.12 }),
    bar(plush, [[0, h - 0.13, 0.05, 0.36, 0.35], [0, h - 0.05, 0.06, 0.375, 0.365], [0, h + 0.01, 0.05, 0.34, 0.33]], { sides: 24, square: 4, ends: 0.35 }),
    // The back leans a little and is round at the top.
    sheet(plush, (u, v) => { const a = (u - 0.5) * 2, high = 0.8 * (1 - 0.2 * a * a * v), puff = 0.045 * Math.cos(a * Math.PI * 1.5) * Math.sin(v * Math.PI); return [a * (0.4 + 0.05 * v), h - 0.12 + v * high, -0.26 - v * 0.13 + puff + 0.05 * a * a] }, 18, 10, 0.12),
    ...([-0.2, 0, 0.2] as const).flatMap((x, i) => [0.24, 0.46].map((y) => pebble(gold, x, h + y, -0.2 - y * 0.16 + (i === 1 ? 0.03 : 0.012), 0.035, 0.035, 0.024))),
    ...([-1, 1] as const).flatMap((s) => [
      bar(plush, [[s * 0.44, h + 0.13, -0.3, 0.085], [s * 0.45, h + 0.14, 0, 0.09], [s * 0.45, h + 0.13, 0.3, 0.1]], { sides: 20, ends: 0.25 }),
      bar(deep, [[s * 0.445, 0.16, 0.02, 0.07, 0.35], [s * 0.445, h + 0.1, 0.02, 0.07, 0.34]], { sides: 20, square: 4, ends: 0.1 }),
    ]),
    ...([-1, 1] as const).map((s): Piece => ({ hex: gold, shape: placed(ringData(0.07, 0.01, 22), s * 0.45, h + 0.13, 0.365, [Math.PI / 2, 0, 0]) })),
    ...([-1, 1] as const).flatMap((s) => ([-0.26, 0.3] as const).map((z) => lathe(gold, [[0, 0.14], [0.045, 0.14], [0.05, 0.11], [0.03, 0.08], [0.042, 0.05], [0.03, 0.01], [0.026, 0], [0, 0]], s * 0.36, 0, z, 12))),
  ]
}

// --- The fourth night ---
/** The cabinet one escapes from: a round-edged floor and roof on four turned posts, with a scalloped crown. */
function cabinet(): Piece[] {
  const w = cabinetHalf, d = cabinetDeep, wood = '#8f2f3a', slab = (y: number, grow: number, hex: string, thick = 0.09) => bar(hex, [[-w - grow, y, 0, d + grow, thick], [w + grow, y, 0, d + grow, thick]], { sides: 28, square: 6, ends: 0.06 })
  return [
    slab(0.11, 0.12, wood, 0.11), slab(cabinetFloor, 0.02, '#c98d58', 0.035), slab(cabinetTop, 0.12, wood, 0.1), slab(cabinetTop + 0.12, 0.02, gold, 0.035),
    ...([-1, 1] as const).flatMap((s) => ([-1, 1] as const).map((f) => lathe(gold, [[0, cabinetTop - 0.08], [0.06, cabinetTop - 0.08], [0.07, cabinetTop - 0.2], [0.042, cabinetTop - 0.3], [0.05, 2.1], [0.042, 0.55], [0.07, 0.42], [0.06, 0.24], [0, 0.24]], s * w, 0, f * d, 16))),
    // The crown: a round arch with a star.
    bar(wood, Array.from({ length: 13 }, (_, i): Ring => { const a = i / 12 * Math.PI; return [-Math.cos(a) * 0.85, cabinetTop + 0.14 + Math.sin(a) * 0.36, d * 0.6, 0.07] }), { sides: 12 }),
    ...count(11, (i) => { const a = (i + 0.5) / 11 * Math.PI; return [pebble('#ffe2a0', -Math.cos(a) * 0.85, cabinetTop + 0.14 + Math.sin(a) * 0.36, d * 0.6 + 0.07, 0.07, 0.07, 0.06)] }),
    // A dark cloth behind, in folds.
    sheet('#3a1f38', (u, v) => [(u - 0.5) * 2 * (w - 0.04), cabinetFloor + 0.03 + v * (cabinetTop - cabinetFloor - 0.12), -d + 0.05 + 0.035 * Math.sin(u * tau * 8)], 64, 1, 0.02),
  ]
}
/** Its one wide door, hinged at x = 0 and reaching along +x: a frame with a handle, and light lying on the glass. */
function door(): Piece[] {
  const w = cabinetHalf * 2 - 0.02, y0 = cabinetFloor + 0.08, y1 = cabinetTop - 0.14, rail = (a: Ring, b: Ring) => bar(gold, [a, b], { sides: 10, ends: 0.3 })
  return [
    rail([0.05, y0, 0, 0.04], [0.05, y1, 0, 0.04]), rail([w - 0.045, y0, 0, 0.04], [w - 0.045, y1, 0, 0.04]), rail([0.05, y0, 0, 0.04], [w - 0.045, y0, 0, 0.04]), rail([0.05, y1, 0, 0.04], [w - 0.045, y1, 0, 0.04]),
    ...([[0.25, 3.1, 0.3], [0.42, 2.96, 0.34]] as const).map(([x, y, long]) => bar('#cfe3ea', [[x, y, 0, 0.011], [x + long, y + long, 0, 0.011]], { sides: 8 })),
    ring(coral, 0.075, 0.018, [w - 0.1, 1.95, 0.05], [Math.PI / 2, 0, 0], 20),
  ]
}
/** The padlock on the ring, its keyhole in the middle of the plate; the shackle that springs open; and the key, with its bit at y = 0. */
const lockBody = (): Piece[] => [
  bar(gold, [[-0.2, 0, 0, 0.19, 0.075], [0.2, 0, 0, 0.19, 0.075]], { sides: 28, square: 5, ends: 0.16 }),
  ring(shade(gold, 0.72), 0.135, 0.018, [0, 0.01, 0.078], [Math.PI / 2, 0, 0], 32),
  pebble('#2a1c2c', 0, 0.04, 0.076, 0.095, 0.095, 0.03),
  bar('#2a1c2c', [[0, 0.02, 0.078, 0.024, 0.012], [0, -0.085, 0.078, 0.044, 0.012]], { sides: 14, ends: 0.3 }),
  ...([-1, 1] as const).flatMap((s) => ([-1, 1] as const).map((t) => pebble('#fff1b8', s * 0.155, t * 0.135, 0.07, 0.035, 0.035, 0.025))),
]
const shackle = (): Piece[] => [
  bar(steel, Array.from({ length: 15 }, (_, i): Ring => { const a = i / 14 * Math.PI, leg = i === 0 || i === 14 ? -0.08 : 0; return [-Math.cos(a) * 0.125, 0.22 + Math.sin(a) * 0.14 + leg, 0, 0.036] }), { sides: 14, ends: 0.3 }),
]
const lockKey = (): Piece[] => [
  ring('#ffe27a', 0.105, 0.036, [0, 0.4, 0], [Math.PI / 2, 0, 0], 32),
  bar('#ffe27a', [[0, 0.3, 0, 0.035], [0, 0.0, 0, 0.035]], { sides: 14, ends: 0.5 }),
  ...([0.025, 0.11] as const).map((y, i) => bar('#ffe27a', [[0.02, y, 0, 0.028], [0.12 - i * 0.025, y, 0, 0.028]], { sides: 10, ends: 0.3 })),
  ring(coral, 0.042, 0.016, [0, 0.265, 0], [0, 0, 0], 20),
]

/** The bubble wand: a turned handle and a wide golden loop, its grip at y = 0. */
const wand = (): Piece[] => [
  bar('#8a5bc0', [[0, -0.2, 0, 0.035], [0, 0.22, 0, 0.03]], { sides: 16, ends: 0.6 }),
  ...([-0.12, 0.02, 0.18] as const).map((y) => ring(gold, 0.036, 0.011, [0, y, 0], [0, 0, 0], 20)),
  ring(gold, 0.15, 0.022, [0, 0.38, 0], [Math.PI / 2, 0, 0], 36),
  pebble(coral, 0, -0.22, 0, 0.09, 0.09, 0.09),
]
/** A white rabbit sitting up, seen from the front: its feet at y = 0. */
const rabbit = (): Piece[] => {
  const fur = '#f7f4ee', skin = '#f29ab0', ink = '#2b1f2c'
  return [
    lathe(fur, [[0, 0], [0.13, 0.01], [0.165, 0.09], [0.15, 0.19], [0.09, 0.27], [0, 0.29]], 0, 0, 0, 32),
    bar(fur, [[0, 0.3, 0.02, 0.06, 0.06], [0, 0.36, 0.03, 0.14, 0.125], [0, 0.44, 0.02, 0.12, 0.11], [0, 0.49, 0.01, 0.05, 0.05]], { sides: 24, ends: 0.9 }),
    ...([-1, 1] as const).flatMap((s) => [
      bar(fur, [[s * 0.05, 0.46, 0, 0.038, 0.028], [s * 0.085, 0.6, 0, 0.055, 0.03], [s * 0.1, 0.74, -0.01, 0.022, 0.016]], { sides: 16, ends: 0.9 }),
      bar(skin, [[s * 0.056, 0.5, 0.028, 0.016, 0.008], [s * 0.084, 0.61, 0.028, 0.028, 0.009], [s * 0.097, 0.71, 0.01, 0.01, 0.006]], { sides: 12, ends: 0.9 }),
      pebble(ink, s * 0.058, 0.405, 0.132, 0.036, 0.048, 0.022), pebble('#ffffff', s * 0.05, 0.417, 0.145, 0.011, 0.012, 0.008),
      pebble(skin, s * 0.082, 0.355, 0.125, 0.04, 0.026, 0.014), pebble(fur, s * 0.075, 0.19, 0.15, 0.085, 0.12, 0.085),
    ]),
    pebble(skin, 0, 0.372, 0.155, 0.038, 0.028, 0.024), pebble('#ffffff', 0, 0.335, 0.145, 0.075, 0.05, 0.04),
    ring(coral, 0.085, 0.019, [0, 0.285, 0.02], [0.1, 0, 0], 28),
  ]
}
/** The ring that is thrown: thick, striped with beads. */
const quoit = (): Piece[] => [
  ring(coral, 0.2, 0.04, [0, 0, 0], [0, 0, 0], 40),
  ...count(8, (i) => { const a = i / 8 * tau; return [pebble(gold, Math.sin(a) * 0.2, 0, Math.cos(a) * 0.2, 0.095, 0.095, 0.095)] }),
]

/** A card of the magic pairs: cream on the face that looks along +z, violet with gold on the back. */
const playingCard = (): Piece[] => {
  const plate = (hex: string, w: number, h: number, z: number, thick: number): Piece => ({ hex, shape: placed(eggData(w, h, thick, 28), 0, 0, z) })
  return [
    bar(gold, [[0, -0.7, 0, 0.56, 0.05], [0, 0.7, 0, 0.56, 0.05]], { sides: 32, ends: 0.25 }),
    plate(cream, 1.02, 1.34, 0.045, 0.04), plate('#6a4a9c', 1.02, 1.34, -0.045, 0.04),
    ring(gold, 0.3, 0.025, [0, 0, -0.072], [Math.PI / 2, 0, 0], 32), pebble(gold, 0, 0, -0.07, 0.22, 0.22, 0.04),
    ...([-1, 1] as const).flatMap((s) => ([-1, 1] as const).map((t) => pebble(gold, s * 0.34, t * 0.5, -0.07, 0.09, 0.09, 0.03))),
  ]
}
/** The five pictures on the cards, each lying flat against the face. */
const picture = {
  sun: (): Piece[] => [pebble('#f2a51c', 0, 0, 0, 0.42, 0.42, 0.1), ...count(8, (i) => { const a = i / 8 * tau; return [pebble('#f2b632', Math.sin(a) * 0.33, Math.cos(a) * 0.33, 0, 0.12, 0.12, 0.07)] })],
  heart: (): Piece[] => [pebble('#e0445c', -0.13, 0.08, 0, 0.34, 0.34, 0.1), pebble('#e0445c', 0.13, 0.08, 0, 0.34, 0.34, 0.1), bar('#e0445c', [[0, 0.04, 0, 0.26, 0.045], [0, -0.14, 0, 0.14, 0.04], [0, -0.3, 0, 0.015, 0.015]], { sides: 20, ends: 0.3 })],
  leaf: (): Piece[] => [bar('#3f9f78', [[0, -0.28, 0, 0.02, 0.02], [0, -0.08, 0, 0.24, 0.05], [0, 0.14, 0, 0.19, 0.045], [0, 0.34, 0, 0.01, 0.01]], { sides: 24, ends: 0.4 }), bar('#2c7256', [[0, -0.4, 0.02, 0.025], [0, 0.22, 0.05, 0.012]], { sides: 8 })],
  fish: (): Piece[] => [pebble('#2f86c9', -0.05, 0, 0, 0.52, 0.32, 0.11), bar('#2f86c9', [[0.16, 0, 0, 0.03, 0.03], [0.33, 0, 0, 0.03, 0.19]], { sides: 12 }), pebble('#2b1f2c', -0.19, 0.04, 0.055, 0.07, 0.07, 0.03)],
  drop: (): Piece[] => [pebble('#8a5bc0', 0, -0.1, 0, 0.4, 0.4, 0.11), bar('#8a5bc0', [[0, -0.02, 0, 0.18, 0.05], [0, 0.16, 0, 0.09, 0.035], [0, 0.32, 0, 0.008, 0.008]], { sides: 20, ends: 0.3 }), pebble('#d9b8ff', -0.08, -0.08, 0.055, 0.08, 0.11, 0.02)],
}
/** A looking glass on its pin: it lies along x and is turned about z. */
const deflector = (): Piece[] => [
  bar(gold, [[-0.56, 0, 0, 0.075, 0.07], [0.56, 0, 0, 0.075, 0.07]], { sides: 16, ends: 0.9 }),
  bar('#bfe4ff', [[-0.46, 0, 0.055, 0.04, 0.035], [0.46, 0, 0.055, 0.04, 0.035]], { sides: 12, ends: 0.9 }),
  ...([-1, 1] as const).map((s) => pebble(coral, s * 0.56, 0, 0, 0.17, 0.17, 0.17)), pebble(gold, 0, 0, 0.1, 0.13, 0.13, 0.08),
]
/** A crystal ball on a gold foot, its middle at 0. */
const crystalBall = (): Piece[] => [
  pebble('#9fd8ff', 0, 0, 0, 0.66, 0.66, 0.5), pebble('#ffffff', -0.14, 0.14, 0.24, 0.13, 0.13, 0.05),
  bar(gold, [[0, -0.52, 0, 0.2], [0, -0.44, 0, 0.12], [0, -0.32, 0, 0.17]], { sides: 32, ends: 0.9 }),
  pebble(gold, 0, -0.51, 0, 0.56, 0.1, 0.56),
]

/** A small round motorbike that rides along +x, on y = 0. */
function motorbike(): Piece[] {
  const r = bikeWheel, base = 0.46, dark = '#33303d', wheel = (x: number) => [ring(dark, r - 0.055, 0.055, [x, r, 0], [Math.PI / 2, 0, 0], 22), ring(gold, r - 0.115, 0.014, [x, r, 0], [Math.PI / 2, 0, 0], 16), pebble(gold, x, r, 0, 0.13, 0.13, 0.15), ...count(3, (i) => { const a = i / 3 * Math.PI; return [bar('#d9cdbb', [[x - Math.cos(a) * (r - 0.1), r - Math.sin(a) * (r - 0.1), 0, 0.011], [x + Math.cos(a) * (r - 0.1), r + Math.sin(a) * (r - 0.1), 0, 0.011]], { sides: 5 })] })]
  return [
    ...wheel(-base), ...wheel(base),
    // Tank, belly and tail in one sweep.
    bar(coral, [[-0.62, 0.66, 0, 0.05, 0.05], [-0.4, 0.62, 0, 0.09, 0.1], [-0.08, 0.6, 0, 0.12, 0.11], [0.18, 0.72, 0, 0.15, 0.13], [0.34, 0.74, 0, 0.07, 0.07]], { sides: 18 }),
    bar('#5a5566', [[-0.12, 0.34, 0, 0.13, 0.1], [0.16, 0.36, 0, 0.14, 0.1]], { sides: 16, ends: 0.3 }),
    bar(dark, [[-0.42, 0.71, 0, 0.045, 0.09], [-0.16, 0.7, 0, 0.055, 0.11], [0, 0.72, 0, 0.04, 0.08]], { sides: 16 }),
    ...([-0.09, 0.09] as const).flatMap((z) => [bar(gold, [[0.3, 0.86, z, 0.02], [base, r, z, 0.02]], { sides: 8 }), bar('#d9cdbb', [[-0.1, 0.4, z, 0.018], [-base, r, z, 0.018]], { sides: 8 })]),
    bar('#d9cdbb', [[0, 0.26, 0.13, 0.03], [-0.36, 0.24, 0.14, 0.034], [-0.66, 0.34, 0.14, 0.042]], { sides: 12 }),
    bar(dark, [[0.2, 0.97, -0.26, 0.022], [0.29, 0.93, -0.1, 0.02], [0.29, 0.93, 0.1, 0.02], [0.2, 0.97, 0.26, 0.022]], { sides: 8 }),
    pebble('#fff1c8', 0.42, 0.8, 0, 0.1, 0.19, 0.19), ring(gold, 0.09, 0.016, [0.41, 0.8, 0], [0, 0, Math.PI / 2], 20),
    sheet(coral, (u, v) => { const a = 0.5 + v * 1.9; return [base + Math.cos(a) * (r + 0.05), r + Math.sin(a) * (r + 0.05), (u - 0.5) * 0.15] }, 3, 14, 0.02),
    sheet(coral, (u, v) => { const a = 0.8 + v * 1.9; return [-base + Math.cos(a) * (r + 0.05), r + Math.sin(a) * (r + 0.05), (u - 0.5) * 0.15] }, 3, 14, 0.02),
  ]
}
/** A hoop of 1 m that faces us, wound with tape. The act paints its light over it. */
const hoop = (): Piece[] => [
  ring('#fff3dc', 1, 0.05, [0, 0, 0], [Math.PI / 2, 0, 0], 56),
  ...count(12, (i) => { const a = i / 12 * tau, wide = 0.11; return [bar('#cbb3d6', Array.from({ length: 5 }, (_, k): Ring => { const b = a + (k / 4 - 0.5) * wide * 2; return [Math.cos(b), Math.sin(b), 0, 0.056] }), { sides: 10, ends: 0.05 })] }),
]

// --- The fifth night ---
/** The ball an animal runs on: panels from pole to pole with a star on every other one, its middle at 0. */
export const runBall = 0.62
function rollBall(): Piece[] {
  const hexes = [coral, cream, '#4f7fd0', cream], r = runBall
  return [
    ...count(8, (i) => [sheet(hexes[i % 4], (u, v) => { const a = (i + u) / 8 * tau, b = 0.1 + v * (Math.PI - 0.2), k = r * Math.sin(b); return [Math.cos(a) * k, Math.sin(a) * k, Math.cos(b) * r] }, 5, 13, 0.02)]),
    ...([-1, 1] as const).flatMap((s) => [pebble(gold, 0, 0, s * r * 0.985, 0.2, 0.2, 0.06)]),
    ring(gold, r * 1.0, 0.022, [0, 0, 0], [Math.PI / 2, 0, 0], 48),
  ]
}
/** A stand with a fire bowl; the flame is a group of its own that rises from 0. */
const torchStand = (): Piece[] => [
  lathe('#4a3f5c', [[0, 0.06], [0.2, 0.06], [0.24, 0.03], [0.24, 0], [0, 0]], 0, 0, 0, 28),
  lathe('#6a5a80', [[0, 0.74], [0.03, 0.74], [0.034, 0.4], [0.05, 0.36], [0.034, 0.32], [0.04, 0.05], [0, 0.05]], 0, 0, 0, 18),
  lathe(gold, [[0, 0.76], [0.16, 0.78], [0.2, 0.9], [0.23, 0.9], [0.235, 0.88], [0.19, 0.74], [0.06, 0.68], [0, 0.68]], 0, 0, 0, 32),
  ...count(6, (i) => { const a = i / 6 * tau; return [pebble(coral, Math.sin(a) * 0.215, 0.82, Math.cos(a) * 0.215, 0.062, 0.062, 0.062)] }),
]
const tongue = (hex: string, x: number, z: number, high: number, wide: number, lean: number): Piece => bar(hex, Array.from({ length: 9 }, (_, i): Ring => { const t = i / 8, w = wide * Math.max(0, Math.sin(Math.PI * Math.min(1, 0.18 + t * 0.82))) ** 0.8 * (1 - t * 0.55) + 0.004; return [x * (1 - t * 0.6) + lean * Math.sin(t * 3) * 0.06, t * high, z, w, w * 0.8] }), { sides: 14 })
const flame = (): Piece[] => [tongue('#f2703a', 0, 0, 0.62, 0.17, 1), tongue('#e85c36', -0.11, 0.03, 0.42, 0.1, -1), tongue('#ec6638', 0.11, 0.05, 0.46, 0.1, 1.4), tongue('#ffc04a', 0, 0.11, 0.42, 0.11, 1), tongue('#fff0b8', 0, 0.2, 0.25, 0.066, 1)]
/** What the animals wear. The fez stands on 0; the rug lies over a back 1.7 m wide, its top at 0; the crest stands on a forehead. */
const fez = (): Piece[] => [
  lathe(coral, [[0, 0.16], [0.075, 0.16], [0.085, 0.15], [0.115, 0.012], [0.115, 0], [0, 0]], 0, 0, 0, 24), lathe(gold, [[0, 0.03], [0.119, 0.03], [0.122, 0], [0, 0]], 0, 0, 0, 24),
  bar(gold, [[0, 0.165, 0, 0.008], [0.06, 0.17, 0.02, 0.008], [0.11, 0.12, 0.03, 0.008], [0.12, 0.06, 0.035, 0.014]], { sides: 8 }), pebble(gold, 0, 0.163, 0, 0.04, 0.03, 0.04),
]
const ruff = (): Piece[] => [ring(cream, 0.16, 0.045, [0, 0, 0], [Math.PI / 2, 0, 0], 28), ...count(12, (i) => { const a = i / 12 * tau; return [pebble(i % 2 ? coral : cream, Math.cos(a) * 0.2, Math.sin(a) * 0.2, 0, 0.09, 0.09, 0.07)] })]
/** Half of a rounded square: from the hem on one side, over the back, to the hem on the other. */
const over = (u: number, grow: number): [number, number] => { const a = (u - 0.5) * Math.PI * 1.02, c = Math.cos(a), s = Math.sin(a), k = 1 / (Math.abs(c) ** 3.4 + Math.abs(s) ** 3.4) ** (1 / 3.4); return [s * k * (0.97 + grow), c * k * (0.97 + grow) - 0.95] }
const rug = (): Piece[] => [
  sheet(coral, (u, v) => { const [x, y] = over(u, 0.02); return [x, y, (v - 0.5) * 1.5] }, 30, 4, 0.03),
  ...([-1, 1] as const).map((s) => sheet(gold, (u, v) => { const [x, y] = over(u, 0.035); return [x, y, s * 0.7 + (v - 0.5) * 0.1] }, 30, 1, 0.03)),
  ...([-1, 1] as const).flatMap((s) => count(8, (i) => { const [x, y] = over(s < 0 ? 0 : 1, 0.03); return [pebble(gold, x, y - 0.03, -0.66 + i * 0.19, 0.07, 0.1, 0.07)] })),
]
const crest = (): Piece[] => [
  { hex: coral, shape: placed(ringData(0.13, 0.05, 24), 0, 0, 0, [Math.PI / 2, 0, 0]) }, pebble('#5fe0d0', 0, 0, 0.03, 0.19, 0.19, 0.08), ...count(9, (i) => { const a = i / 9 * tau; return [pebble(gold, Math.cos(a) * 0.185, Math.sin(a) * 0.185, 0.02, 0.06, 0.06, 0.05)] }),
  ...count(3, (i) => [bar(['#ffd45c', '#ff7fa8', '#ffd45c'][i], [[(i - 1) * 0.05, 0.16, -0.02, 0.02, 0.012], [(i - 1) * 0.16, 0.4, -0.03, 0.075, 0.016], [(i - 1) * 0.26, 0.62, 0, 0.06, 0.016], [(i - 1) * 0.33, 0.72, 0.04, 0.012, 0.01]], { sides: 12 })]),
]
/** A fat pillow with corded edges, lying on 0. */
const pillow = (): Piece[] => [
  { hex: cream, shape: placed(eggData(1.5, 0.44, 1), 0, 0.22, 0) }, bar(coral, Array.from({ length: 33 }, (_, i): Ring => { const a = i / 32 * tau; return [Math.cos(a) * 0.75, 0.22, Math.sin(a) * 0.5, 0.028] }), { sides: 8 }),
  ...count(4, (i) => { const a = (i + 0.5) / 4 * tau; return [pebble(gold, Math.cos(a) * 0.76, 0.22, Math.sin(a) * 0.51, 0.11, 0.11, 0.11)] }),
]

// --- The sixth night ---
/** The wheel balloons hang on, seen from the front, its middle at 0: coloured fields, a rim with studs and a star. */
function dartWheel(): Piece[] {
  const r = dartWheelRadius, hexes = ['#4f7fd0', cream, coral, cream, '#5fa85a', cream]
  return [
    ...count(12, (i) => [sheet(hexes[i % 6], (u, v) => { const a = (i + u) / 12 * tau, k = 0.2 + v * (r - 0.24); return [Math.sin(a) * k, -Math.cos(a) * k, 0] }, 5, 1, 0.07)]),
    ring('#8f2f3a', r, 0.085, [0, 0, 0], [Math.PI / 2, 0, 0], 48), ring(gold, r - 0.09, 0.025, [0, 0, 0.05], [Math.PI / 2, 0, 0], 48),
    ...count(12, (i) => { const a = i / 12 * tau; return [pebble('#ffe2a0', Math.sin(a) * r, -Math.cos(a) * r, 0.08, 0.075, 0.075, 0.05)] }),
    pebble(gold, 0, 0, 0.05, 0.46, 0.46, 0.14), pebble(coral, 0, 0, 0.1, 0.24, 0.24, 0.12),
  ]
}
/** A plunger, its cup up: thrown at the wheel it stays there. The middle of the cup's rim is 0. */
const plunger = (): Piece[] => [
  lathe('#d8503f', [[0, -0.05], [0.05, -0.045], [0.09, -0.022], [0.108, -0.006], [0.12, 0], [0.131, -0.004], [0.136, -0.014], [0.133, -0.035], [0.12, -0.072], [0.098, -0.105], [0.07, -0.13], [0.05, -0.146], [0.041, -0.16], [0.034, -0.172], [0.02, -0.178], [0, -0.18]], 0, 0, 0, 20),
  lathe('#dba765', [[0, -0.16], [0.02, -0.165], [0.022, -0.3], [0.022, -0.5], [0.027, -0.525], [0.026, -0.545], [0.017, -0.558], [0, -0.563]], 0, 0, 0, 12),
]
/** The barrel of the cannon lies along +x and turns about 0; the carriage stands under it. */
const barrel = (): Piece[] => {
  const along = (hex: string, profile: readonly [number, number][]): Piece => { const { shape } = lathe(hex, profile, 0, 0, 0, 36); return { hex, shape: placed(shape, 0, 0, 0, [0, 0, -Math.PI / 2]) } }
  return [
    along('#4f7fd0', [[0, 0.5], [0.4, 0.5], [0.42, barrelLong - 0.02], [0.52, barrelLong], [0.54, barrelLong - 0.05], [0.5, 0.95], [0.5, 0.3], [0.55, -0.2], [0.5, -0.45], [0.3, -0.62], [0, -0.68]]),
    ...[0.86, 0.18, -0.24].map((x) => ring(gold, 0.525, 0.032, [x, 0, 0], [0, 0, Math.PI / 2], 28)), ring(gold, 0.5, 0.055, [barrelLong, 0, 0], [0, 0, Math.PI / 2], 30),
    pebble(gold, -0.76, 0, 0, 0.2, 0.2, 0.2),
    ...count(5, (i) => { const a = i / 5 * tau + 0.3, x = 0.5; return [pebble('#ffe2a0', x, Math.sin(a) * 0.5, Math.cos(a) * 0.5, 0.17, 0.17, 0.17)] }),
  ]
}
function carriage(): Piece[] {
  const wheelAt = (z: number): Piece[] => [ring(coral, 0.55, 0.06, [0, 0.61, z], [Math.PI / 2, 0, 0], 28), ring(gold, 0.47, 0.018, [0, 0.61, z], [Math.PI / 2, 0, 0], 20), pebble(gold, 0, 0.61, z, 0.2, 0.2, 0.16), ...count(6, (i) => { const a = i / 6 * tau; return [bar(cream, [[Math.cos(a) * 0.06, 0.61 + Math.sin(a) * 0.06, z, 0.05], [Math.cos(a) * 0.51, 0.61 + Math.sin(a) * 0.51, z, 0.04]], { sides: 8 })] })]
  return [
    ...wheelAt(0.66), ...wheelAt(-0.66), bar(gold, [[0, 0.61, -0.7, 0.045], [0, 0.61, 0.7, 0.045]], { sides: 12 }),
    ...([-1, 1] as const).map((s) => bar('#8f2f3a', [[0.18, 0.72, s * 0.52, 0.13, 0.05], [-0.3, 0.6, s * 0.52, 0.12, 0.05], [-0.95, 0.16, s * 0.46, 0.09, 0.05]], { sides: 14, square: 4, ends: 0.05 })),
    ...([-1, 1] as const).map((s) => pebble(gold, 0, cannonAxis, s * 0.56, 0.22, 0.22, 0.1)),
  ]
}
/** The round cloth one catches with, held overhead: a padded rim, springs and the cloth, its top at 0. */
const jumpCloth = (): Piece[] => [
  ring(coral, 0.62, 0.062, [0, 0, 0], [0, 0, 0], 40), ...count(8, (i) => { const a = i / 8 * tau; return [ring(cream, 0.075, 0.03, [Math.sin(a) * 0.62, 0, Math.cos(a) * 0.62], [0, a, Math.PI / 2], 14)] }),
  { hex: '#f6ead2', shape: placed(eggData(1.14, 0.05, 1.14, 28), 0, -0.02, 0) }, ring('#4f7fd0', 0.3, 0.026, [0, 0.03, 0], [0, 0, 0], 32), pebble('#4f7fd0', 0, 0.02, 0, 0.22, 0.1, 0.22),
]
/** The pool at the end: a round tub with water in it. */
const pool = (): Piece[] => [
  lathe('#4f7fd0', [[0, 0.5], [0.62, 0.5], [0.66, 0.58], [0.72, 0.58], [0.74, 0.54], [0.66, 0.04], [0.68, 0], [0, 0]], 0, 0, 0, 36),
  lathe('#8fdcff', [[0, 0.61], [0.4, 0.6], [0.6, 0.575], [0.635, 0.55], [0.635, 0.5], [0, 0.5]], 0, 0, 0, 32), ring(gold, 0.72, 0.035, [0, 0.56, 0], [0, 0, 0], 36),
  ...count(9, (i) => { const a = i / 9 * tau; return [pebble(cream, Math.sin(a) * 0.7, 0.3, Math.cos(a) * 0.7, 0.16, 0.16, 0.08 + 0.04)] }),
]

// --- The seventh night ---
/** A low round drum an animal sits or lies on, its top at `drumHigh`. */
const drum = (): Piece[] => [
  lathe('#c8503f', [[0, drumHigh], [drumWide - 0.05, drumHigh], [drumWide - 0.015, drumHigh - 0.012], [drumWide, drumHigh - 0.045], [drumWide - 0.03, drumHigh - 0.085], [drumWide - 0.02, 0.06], [drumWide, 0.03], [drumWide - 0.02, 0], [0, 0]], 0, 0, 0, 44),
  lathe(cream, [[0, drumHigh + 0.022], [drumWide - 0.16, drumHigh + 0.022], [drumWide - 0.13, drumHigh + 0.014], [drumWide - 0.115, drumHigh - 0.01], [0, drumHigh - 0.01]], 0, 0, 0, 40),
  ring(gold, drumWide - 0.01, 0.03, [0, drumHigh - 0.045, 0], [0, 0, 0], 44), ring(gold, drumWide - 0.01, 0.026, [0, 0.03, 0], [0, 0, 0], 44),
  ...count(12, (i) => { const a = i / 12 * tau; return [pebble(i % 2 ? gold : cream, Math.sin(a) * (drumWide - 0.015), drumHigh / 2 - 0.01, Math.cos(a) * (drumWide - 0.015), 0.14, 0.17, 0.14)] }),
]
/** A ball for the nose, with a star on both ends. */
const noseBall = (hex: string): Piece[] => [
  { hex, shape: eggData(0.48, 0.48, 0.48, 28) }, ring(cream, 0.235, 0.03, [0, 0, 0], [0, 0, 0], 32),
  ...([-1, 1] as const).map((s) => pebble(cream, 0, s * 0.222, 0, 0.2, 0.07, 0.2)),
]
/** A small flower for a mane, its face along +z. */
const bloom = (hex: string): Piece[] => [
  ...count(5, (i) => { const a = i / 5 * tau; return [pebble(hex, Math.sin(a) * 0.085, Math.cos(a) * 0.085, 0, 0.125, 0.125, 0.06)] }), pebble('#ffd45c', 0, 0, 0.028, 0.1, 0.1, 0.07),
]
/** A crown of flowers. */
const crown = (): Piece[] => [
  ring('#5fa85a', 0.27, 0.036, [0, 0, 0], [0, 0, 0], 32),
  ...count(8, (i) => { const a = i / 8 * tau, x = Math.sin(a) * 0.28, z = Math.cos(a) * 0.28, hex = ['#ff7fa8', '#ffffff', '#8fd0ff', '#ffd45c'][i % 4]; return [pebble(hex, x, 0.035, z, 0.17, 0.15, 0.17), pebble(i % 4 === 3 ? '#ff7fa8' : '#ffd45c', x * 1.27, 0.045, z * 1.27, 0.07, 0.07, 0.07)] }),
]
/** A weight along x, its middle at 0: the bar and the round ends. */
const weight = (r: number, half: number, hex: string): Piece[] => [
  bar('#8d93a3', [[-half, 0, 0, 0.034], [half, 0, 0, 0.034]], { sides: 14 }),
  ...([-1, 1] as const).flatMap((s) => {
    const { shape } = lathe(hex, [[0, r * 0.42], [r * 0.55, r * 0.41], [r * 0.85, r * 0.32], [r * 0.98, r * 0.14], [r, 0], [r * 0.98, -r * 0.14], [r * 0.85, -r * 0.32], [r * 0.55, -r * 0.41], [0, -r * 0.42]], 0, 0, 0, 36)
    return [{ hex, shape: placed(shape, s * half, 0, 0, [0, 0, -Math.PI / 2]) }, ring(gold, r * 0.99, 0.028, [s * half, 0, 0], [0, 0, Math.PI / 2], 36), pebble(gold, s * (half + r * 0.42), 0, 0, 0.09, r * 0.62, r * 0.62), ring(gold, 0.05, 0.022, [s * (half - r * 0.5), 0, 0], [0, 0, Math.PI / 2], 18)]
  }),
]
/** What the elephant stands on: a round board, held from below. */
const loadBoard = (): Piece[] => [
  lathe('#4f7fd0', [[0, 0.06], [1.02, 0.06], [1.06, 0.045], [1.08, 0.015], [1.06, -0.02], [1, -0.045], [0, -0.05]], 0, 0, 0, 44), ring(gold, 1.075, 0.03, [0, 0.012, 0], [0, 0, 0], 44),
  ...count(12, (i) => { const a = i / 12 * tau; return [pebble(cream, Math.sin(a) * 1.08, -0.05, Math.cos(a) * 1.08, 0.12, 0.13, 0.12)] }),
]

// --- The eighth night ---
/** A bird in the air that looks along +z: a round breast, a small head, and a tail like a fan. */
const birdBody = (coat: string, beak: string, eye: string, raven = false): Piece[] => [
  bar(coat, [[0, 0.02, -0.24, 0.05, 0.036], [0, 0.0, -0.12, 0.105, 0.095], [0, -0.01, 0.02, 0.135, 0.13], [0, 0.02, 0.13, 0.115, 0.115], [0, 0.085, 0.2, 0.074, 0.074]], { sides: 20, ends: 0.7 }),
  pebble(coat, 0, 0.13, 0.235, 0.16, 0.155, 0.17),
  bar(beak, [[0, 0.122, 0.3, raven ? 0.034 : 0.022], [0, 0.112, raven ? 0.4 : 0.345, raven ? 0.018 : 0.012]], { sides: 12, ends: 0.8 }),
  ...([-1, 1] as const).map((s) => pebble(eye, s * 0.066, 0.155, 0.27, 0.03, 0.036, 0.034)),
  ...([-0.5, -0.25, 0, 0.25, 0.5] as const).map((a) => bar(shade(coat, raven ? 1.25 : 0.94), [[Math.sin(a) * 0.05, 0.022, -0.2, 0.03, 0.013], [Math.sin(a) * 0.2, 0.05, -0.2 - Math.cos(a) * 0.2, 0.05, 0.013]], { sides: 10, ends: 0.8 })),
]
/** One wing, spread out to its side from the shoulder: the arm in front, and five long feathers. */
const wing = (coat: string, side: 1 | -1, raven = false): Piece[] => [
  bar(coat, [[0, 0, 0.03, 0.05, 0.028], [side * 0.18, 0.03, 0.06, 0.055, 0.026], [side * 0.33, 0.03, 0.02, 0.036, 0.02]], { sides: 14, ends: 0.8 }),
  ...count(5, (i) => { const t = i / 4, x = 0.07 + t * 0.27, lean = 0.1 + t * 0.62; return [bar(shade(coat, raven ? 1 + i % 2 * 0.3 : 1 - i % 2 * 0.07), [[side * x, 0.018, 0.02, 0.04, 0.013], [side * (x + Math.sin(lean) * 0.12), 0.012, 0.02 - Math.cos(lean) * 0.13, 0.05, 0.012], [side * (x + Math.sin(lean) * 0.24), 0.006, 0.02 - Math.cos(lean) * 0.25, 0.026, 0.01]], { sides: 10, ends: 0.8 })] }),
]
/** A tall mirror on two feet, round at the top. Whoever is in it stands between the rim and the glass. */
const mirrorRim = (): Piece[] => {
  const bend = mirrorTop - mirrorHalf, side = Array.from({ length: 6 }, (_, i) => mirrorFloor + i / 6 * (bend - mirrorFloor))
  const path: [number, number][] = [...side.map((y): [number, number] => [-mirrorHalf, y]), ...Array.from({ length: 21 }, (_, i): [number, number] => { const a = Math.PI * (1 - i / 20); return [Math.cos(a) * mirrorHalf, bend + Math.sin(a) * mirrorHalf] }), ...[...side].reverse().map((y): [number, number] => [mirrorHalf, y])]
  return [
    bar(gold, path.map(([x, y]): Ring => [x, y, 0.2, 0.085, 0.075]), { sides: 12, ends: 0.8 }),
    bar(gold, [[-mirrorHalf - 0.12, 0.09, 0.2, 0.09, 0.11], [mirrorHalf + 0.12, 0.09, 0.2, 0.09, 0.11]], { sides: 16, ends: 0.8 }),
    ...([-1, 1] as const).flatMap((s) => [pebble(gold, s * (mirrorHalf + 0.06), 0.1, 0.2, 0.3, 0.2, 0.62), bar('#c98a2e', [[s * 0.1, mirrorTop + 0.09, 0.2, 0.05], [s * 0.26, mirrorTop + 0.15, 0.2, 0.06], [s * 0.36, mirrorTop + 0.04, 0.2, 0.034]], { sides: 12, ends: 0.8 })]),
    pebble('#d9577e', 0, mirrorTop + 0.14, 0.22, 0.24, 0.3, 0.16),
    ...count(10, (i) => { const [x, y] = path[Math.round(3 + i / 9 * (path.length - 7))]; return [pebble(cream, x, y, 0.285, 0.085, 0.085, 0.06)] }),
  ]
}
const glass = (): Piece[] => {
  const bend = mirrorTop - mirrorHalf, high = (x: number) => bend + Math.sqrt(Math.max(0, mirrorHalf ** 2 - x * x))
  const plate = (hex: string, x0: number, x1: number, z: number, lean = 0) => sheet(hex, (u, v) => { const x = x0 + (x1 - x0) * u, top = high(x); const y = mirrorFloor + (top - mirrorFloor) * v; return [Math.max(-mirrorHalf, Math.min(mirrorHalf, x + lean * (v - 0.5))), Math.min(y, high(Math.min(mirrorHalf, Math.abs(x + lean * (v - 0.5))))), z] }, 24, 12, 0.03)
  return [plate('#3f5f86', -mirrorHalf, mirrorHalf, -0.5), plate('#5f84ac', -0.62, -0.38, -0.46, 0.3), plate('#5f84ac', -0.28, -0.2, -0.46, 0.3)]
}
/** A cream pie in its tin, seen from below as it comes down as well as from the side. */
const pie = (): Piece[] => [
  lathe('#b9bfca', [[0, 0], [0.22, 0], [0.25, 0.012], [0.32, 0.1], [0.345, 0.11], [0.345, 0.128], [0, 0.128]], 0, 0, 0, 40),
  ring('#e0a45c', 0.315, 0.036, [0, 0.135, 0], [0, 0, 0], 40),
  lathe('#fff6e4', [[0, 0.32], [0.05, 0.3], [0.09, 0.24], [0.17, 0.22], [0.25, 0.18], [0.3, 0.13], [0, 0.13]], 0, 0, 0, 36),
  ...count(8, (i) => { const a = i / 8 * tau; return [pebble('#ffffff', Math.sin(a) * 0.22, 0.2, Math.cos(a) * 0.22, 0.13, 0.12, 0.13)] }), pebble('#e0445c', 0, 0.35, 0, 0.12, 0.12, 0.12),
]
/** What is left of it, flat against whatever it hit; it looks along +z. */
const splat = (): Piece[] => [
  pebble('#fff6e4', 0, 0, 0, 0.5, 0.44, 0.14),
  ...count(9, (i) => { const a = i / 9 * tau, r = 0.23 + i % 3 * 0.035; return [pebble(i % 2 ? '#ffffff' : '#fff6e4', Math.sin(a) * r, Math.cos(a) * r, 0, 0.17, 0.17, 0.09)] }),
  pebble('#fff6e4', -0.09, -0.32, 0, 0.09, 0.22, 0.07), pebble('#fff6e4', 0.11, -0.29, 0, 0.08, 0.16, 0.07), pebble('#e0445c', 0.05, 0.05, 0.075, 0.11, 0.11, 0.1),
]
/** A round cushion to stand on, tied over a feathered back. */
const cushion = (hex: string): Piece[] => [
  lathe(hex, [[0, 0.09], [0.2, 0.088], [0.29, 0.07], [0.33, 0.03], [0.3, -0.01], [0, -0.02]], 0, 0, 0, 36), ring(gold, 0.325, 0.026, [0, 0.03, 0], [0, 0, 0], 36),
  ...count(10, (i) => { const a = i / 10 * tau; return [pebble(gold, Math.sin(a) * 0.34, -0.03, Math.cos(a) * 0.34, 0.07, 0.11, 0.07)] }),
]

const shapes = {
  ball: { coral: ball(coral), teal: ball(teal), pink: ball(pink) },
  shoe: { shoe: shoe() },
  chicken: { chicken: chicken() },
  plate: { coral: plate(coral), teal: plate(teal), gold: plate(gold), pink: plate(pink), blue: plate(blue) },
  unicycle: { frame: frame(), wheel: wheel(), crank: crank() },
  chair: { coral: chair(coral, cream), cream: chair(cream, coral), teal: chair(teal, gold) },
  pole: { pole: pole() },
  balloon: { balloon: balloon() },
  stick: { stick: stick() },
  spinner: { coral: spinner(rainbow.coral), orange: spinner(rainbow.orange), gold: spinner(rainbow.gold), green: spinner(rainbow.green), teal: spinner(rainbow.teal), blue: spinner(rainbow.blue), violet: spinner(rainbow.violet) },
  tophat: { tophat: tophat() },
  rose: { rose: rose() },
  scarf: { coral: scarf(rainbow.coral), gold: scarf(rainbow.gold), green: scarf(rainbow.green), blue: scarf(rainbow.blue), violet: scarf(rainbow.violet) },
  trapeze: { trapeze: trapeze() },
  seesaw: { board: board(), stand: stand() },
  armchair: { armchair: armchair() },
  cabinet: { frame: cabinet(), door: door() },
  lock: { body: lockBody(), shackle: shackle(), key: lockKey() },
  wand: { wand: wand() },
  card: { card: playingCard(), sun: picture.sun(), heart: picture.heart(), leaf: picture.leaf(), fish: picture.fish(), drop: picture.drop() },
  deflector: { glass: deflector() },
  crystal: { ball: crystalBall() },
  rabbit: { rabbit: rabbit() },
  quoit: { quoit: quoit() },
  motorbike: { motorbike: motorbike() },
  hoop: { hoop: hoop() },
  rollball: { ball: rollBall() },
  torch: { stand: torchStand(), flame: flame() },
  finery: { fez: fez(), ruff: ruff(), rug: rug(), crest: crest() },
  pillow: { pillow: pillow() },
  dartwheel: { wheel: dartWheel() },
  plunger: { plunger: plunger() },
  cannon: { barrel: barrel(), carriage: carriage() },
  jumpcloth: { cloth: jumpCloth(), pool: pool() },
  seaband: { drum: drum(), red: noseBall('#ff5f7f'), gold: noseBall('#f2b632'), teal: noseBall('#2fb8a8') },
  crown: { crown: crown(), pink: bloom('#ff7fa8'), white: bloom('#ffffff'), blue: bloom('#8fd0ff') },
  barbell: { small: weight(0.34, 0.86, '#4a4f63'), big: weight(0.5, 1.05, '#c8503f'), board: loadBoard() },
  dove: { body: birdBody('#ffffff', '#f0a35c', '#2b1f2c'), left: wing('#ffffff', -1), right: wing('#ffffff', 1) },
  raven: { body: birdBody('#3a3350', '#5a5670', '#ffcf5a', true), left: wing('#3a3350', -1, true), right: wing('#3a3350', 1, true) },
  mirror: { rim: mirrorRim(), glass: glass() },
  pie: { pie: pie(), splat: splat(), red: cushion('#d9484f'), blue: cushion('#4f7fd0'), green: cushion('#3f9f78') },
} satisfies Record<string, Record<string, Piece[]>>

export type PropName = keyof typeof shapes
export const propShapes: Record<PropName, Record<string, Piece[]>> = shapes
export const propNames = Object.keys(shapes) as PropName[]
/** The parts of each model, in the order they stand beside one another in the file. */
export const propGroups = Object.fromEntries(propNames.map((name) => [name, Object.keys(shapes[name])])) as Record<PropName, string[]>
