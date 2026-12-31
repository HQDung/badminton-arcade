// The landmark of Flappy Bird in the city: a tall sign with bulbs over a round stage with a pool, the ring of the game under it,
// and in the ring the bird, which hops and calls (flightCaller.hot.ts).
import { panel } from './buildingShapes'
import { flightRing } from './flightLayout'
import { shapes, green, post } from './games/flappy-bird/rendering/shapes'
import { bar, move, spun } from './itemShapes'
import type { Piece } from './peopleShapes'
import { placed, ringData, roundedRect, type Shape } from './roundShapes'

const { radius, tube, post: high, pool } = flightRing
const middle = high + radius
/** How much bigger than in the game the bird is here, and where its middle is when it sits in the ring. */
export const callerSize = 1.25
export const callerSeat = middle - radius + tube + 0.5 * callerSize
/** The board of the sign, low enough to be read from the lane on a wide screen. */
const board = { wide: 5.95, tall: 2.7, y: middle + radius + 1.6, z: -0.62, thick: 0.2 }
const cream = '#fff3d6', gold = '#ffc93c', coral = '#e8503a', blue = '#1f6f9f'

type Stroke = readonly (readonly [x: number, y: number])[]
const stem: Stroke = [[0, 0], [0, 1]]
const oval = (x: number, y: number, w: number, h: number, from = 0, to = 360): Stroke => Array.from({ length: 13 }, (_, i) => {
  const a = (from + (to - from) * i / 12) * Math.PI / 180
  return [x + Math.cos(a) * w, y + Math.sin(a) * h] as const
})
const small = oval(0.28, 0.31, 0.28, 0.31)
const low: Stroke = [[0, 0], [0, 0.62]]
const arch = (x: number, w: number): Stroke => [[x, 0.36], [x + w * 0.2, 0.55], [x + w * 0.55, 0.62], [x + w * 0.88, 0.54], [x + w, 0.36], [x + w, 0]]
const cup: readonly Stroke[] = [[[0, 0.62], [0, 0.26], [0.09, 0.07], [0.25, 0], [0.41, 0.08], [0.48, 0.26]], [[0.48, 0], [0.48, 0.62]]]
/** Letters as strokes, 1 high; the small ones are 0.62 high. Only those of the sign are here. */
const letters: Record<string, readonly Stroke[]> = {
  K: [stem, [[0.58, 1], [0, 0.42]], [[0.2, 0.6], [0.6, 0]]],
  i: [[[0.05, 0], [0.05, 0.62]], [[0.05, 0.86], [0.05, 0.88]]],
  ế: [[[0.02, 0.31], [0.55, 0.31]], oval(0.28, 0.31, 0.28, 0.31, 0, 315), [[0.1, 0.8], [0.28, 0.95]], [[0.28, 0.95], [0.46, 0.8]], [[0.5, 1.02], [0.64, 1.16]]],
  m: [low, arch(0, 0.4), arch(0.4, 0.4)],
  l: [[[0.02, 0], [0.02, 1]]],
  ú: [...cup, [[0.2, 0.82], [0.38, 1]]],
  a: [small, [[0.56, 0], [0.56, 0.62]]],
  k: [stem, [[0.44, 0.62], [0, 0.24]], [[0.15, 0.37], [0.48, 0]]],
  h: [stem, arch(0, 0.48)],
  u: cup,
  '?': [[[0, 0.78], [0.08, 0.93], [0.28, 1], [0.48, 0.92], [0.55, 0.74], [0.45, 0.56], [0.29, 0.44], [0.28, 0.28]], [[0.28, 0], [0.28, 0.02]]],
  Z: [[[0, 1], [0.58, 1]], [[0.58, 1], [0, 0]], [[0, 0], [0.6, 0]]],
  ô: [small, [[0.1, 0.8], [0.28, 0.96]], [[0.28, 0.96], [0.46, 0.8]]],
  đ: [small, [[0.56, 0], [0.56, 1]], [[0.34, 0.82], [0.76, 0.82]]],
  e: [[[0.02, 0.31], [0.55, 0.31]], oval(0.28, 0.31, 0.28, 0.31, 0, 315)],
  y: [[[0, 0.62], [0.26, 0.06]], [[0.52, 0.62], [0.13, -0.28]]],
  '!': [[[0.05, 0.32], [0.05, 1]], [[0.05, 0], [0.05, 0.02]]],
  ' ': [[[0, 0], [0.1, 0]]],
}
const widthOf = (letter: string) => Math.max(...letters[letter].flat().map(([x]) => x))

/** How wide and high the blue field is that the words stand in. */
export const field = { wide: board.wide - 0.56, tall: board.tall - 0.56 }

/** A word in fat round letters, `tall` high, its middle at x = 0 and its foot at y = 0; every other letter sits a little higher. */
export function word(text: string, hex: string, tall: number): Piece[] {
  const gap = 0.42, whole = [...text].reduce((sum, letter) => sum + widthOf(letter) + gap, -gap)
  let x = -whole / 2
  return [...text].flatMap((letter, i) => {
    const left = x, up = i % 2 ? 0.05 : -0.03
    x += widthOf(letter) + gap
    return letter === ' ' ? [] : letters[letter].map((stroke) => bar(hex, stroke.map(([a, b]) => [(left + a) * tall, (b + up) * tall, 0, 0.125 * tall, 0.1 * tall] as const), { sides: 10, smooth: 1, ends: 1 }))
  })
}

/** What is written, round the middle of the sign, on the side towards +z. */
export const signFace = (): Piece[] => [...move(word('Kiếm lúa khum?', cream, 0.405), 0, 0.42, 0), ...move(word('Zô đey!', gold, 0.84), 0, -0.63, 0)]

/** Round x = z = 0, on the ground, looking towards +z. The bird is not in it. */
export function flightLandmark(): Piece[] {
  const { wide, tall, y, z, thick } = board, front = thick / 2 + 0.1
  const mast = wide / 2 - 0.42, foot = stage.floor + 0.5, top = y + tall / 2 + 0.12, bands = 8, step = (y - tall / 2 - foot) / bands
  return [
    ...flightStage(),
    bar(post, [[0, stage.floor + 0.2, 0, 0.17], [0, high, 0, 0.17]], { sides: 14, ends: 0 }),
    { hex: green, shape: placed(ringData(radius, tube, 44, 10), 0, middle, 0, [Math.PI / 2, 0, 0]) },
    // Two masts striped like candy, each with a golden cup for its coin.
    ...[-1, 1].flatMap((s) => [
      ...Array.from({ length: bands }, (_, i) => bar(i % 2 ? cream : coral, [[s * mast, foot + i * step, z, 0.15], [s * mast, foot + (i + 1) * step, z, 0.15]], { sides: 14, ends: 0 })),
      bar(coral, [[s * mast, y + tall / 2 - 0.1, z, 0.12], [s * mast, top, z, 0.12]], { sides: 12, ends: 0 }),
      spun(gold, [[0, 0], [0.16, 0.02], [0.2, 0.1], [0.1, 0.16], [0, 0.17]], s * mast, top, z, 16),
    ]),
    ...[-1, 1].flatMap((s) => [...firework(s * fireworks.x, fireworks.z), ...mastFoot(s * mast, z)]),
    spun('#39434d', [[0, -0.2], [0.44, -0.2], [0.44, -0.08], [0.36, 0], [0, 0]], 0, beaconAt.y, beaconAt.z, 24),
    ...[0, Math.PI].flatMap((yaw) => move([
      panel(coral, roundedRect(wide, tall, 0.62, 8), 0, 0, 0, thick, [0, 0, 0], 0.06),
      panel(blue, roundedRect(wide - 0.56, tall - 0.56, 0.42, 8), 0, 0, thick / 2 + 0.03, 0.05, [0, 0, 0], 0.02),
      ...move(signFace(), 0, 0, front),
    ], 0, y, z, yaw)),
  ]
}

/** The light runs round in this many steps; every so-manieth bulb burns alike. */
export const lightSteps = 6
/** The bulbs on the red rim of the sign, on both sides, and round the stage, in the order in which the light runs through them. */
export function flightBulbs(): Shape[][] {
  const { wide, tall, y, z, thick } = board, line = roundedRect(wide - 0.28, tall - 0.28, 0.5, 6), many = lightSteps * 8
  const round = line.map((p, i) => { const q = line[(i + 1) % line.length]; return Math.hypot(q[0] - p[0], q[1] - p[1]) }), whole = round.reduce((a, b) => a + b)
  const steps: Shape[][] = Array.from({ length: lightSteps }, () => [])
  for (let n = 0; n < many; n++) {
    let at = n / many * whole, i = 0
    while (at > round[i]) at -= round[i++]
    const p = line[i], q = line[(i + 1) % line.length], k = at / (round[i] || 1), x = p[0] + (q[0] - p[0]) * k, up = p[1] + (q[1] - p[1]) * k
    for (const side of [1, -1]) steps[n % lightSteps].push(spun('#ffffff', [[0, -0.095], [0.07, -0.065], [0.095, 0], [0.07, 0.065], [0, 0.095]], x, y + up, z + side * (thick / 2 + 0.05), 10).shape)
  }
  // The same light runs round the step of the stage.
  for (let n = 0; n < many; n++) {
    const a = n / many * Math.PI * 2, r = (stage.edge + pool) / 2 - 0.02
    steps[n % lightSteps].push(spun('#ffffff', [[0.075, 0], [0.066, 0.045], [0.035, 0.07], [0, 0.078]], Math.sin(a) * r, stage.step, Math.cos(a) * r, 10).shape)
  }
  return steps
}

/** The big coins that call, one turning on each mast. */
export const callingCoins = { x: board.wide / 2 - 0.42, y: board.y + board.tall / 2 + 0.82, z: board.z, size: 1.1 }

/** The round stage: a low step for the bulbs, the floor, and the basin of water in the middle. */
const stage = { step: 0.16, edge: 2.86, floor: 0.34, basin: 1.62 }
/** Two fireworks stand on the stage on either side of the bird and spray from `y`. */
export const fireworks = { x: 2.12, y: 1.2, z: 1.22 }
const ivory = '#fff6e4', night = '#173f63'
const hoop = (hex: string, r: number, thick: number, y: number, x = 0, z = 0): Piece => ({ hex, shape: placed(ringData(r, thick, r > 1 ? 56 : 24, 8), x, y, z) })

function flightStage(): Piece[] {
  const { step, edge, floor, basin } = stage
  return [
    spun(ivory, [[0, 0], [pool - 0.03, 0], [pool, 0.03], [pool, step - 0.04], [pool - 0.04, step], [edge - 0.05, step]], 0, 0, 0, 64),
    spun(coral, [[edge - 0.05, step], [edge - 0.05, floor - 0.06]], 0, 0, 0, 64),
    spun(night, [[basin, floor], [edge - 0.22, floor]].reverse() as [number, number][], 0, 0, 0, 64),
    spun(ivory, [[edge - 0.05, floor - 0.06], [edge, floor - 0.05], [edge, floor - 0.01], [edge - 0.03, floor + 0.02], [edge - 0.22, floor + 0.02], [edge - 0.22, floor]], 0, 0, 0, 64),
    hoop(gold, edge - 0.22, 0.025, floor + 0.02),
    // Golden rays in the floor, long and short in turn.
    ...Array.from({ length: 32 }, (_, i) => {
      const a = (i + 0.5) / 32 * Math.PI * 2, from = basin + 0.24, to = i % 2 ? 2.1 : 2.42
      return bar(gold, [[Math.sin(a) * from, floor, Math.cos(a) * from, 0.034, 0.012], [Math.sin(a) * to, floor, Math.cos(a) * to, 0.008, 0.012]], { sides: 6, ends: 0 })
    }),
    // The basin: a moulded ivory lip with a golden edge, and water that is lighter towards the middle.
    spun(ivory, [[basin + 0.16, floor], [basin + 0.16, floor + 0.1], [basin + 0.1, floor + 0.17], [basin, floor + 0.17], [basin - 0.05, floor + 0.12], [basin - 0.05, floor]], 0, 0, 0, 56),
    hoop(gold, basin + 0.03, 0.028, floor + 0.175),
    ...([['#2387b5', basin - 0.04, 0.05], ['#3fa9cf', 1.12, 0.056], ['#72cbe3', 0.68, 0.062]] as const).map(([hex, r, up]) => spun(hex, [[r, floor + up], [0, floor + up]], 0, 0, 0, 48)),
    ...[0.9, 1.34].map((r) => hoop('#d8f3f8', r, 0.016, floor + 0.06)),
    // The foot of the ring.
    spun(ivory, [[0.42, floor + 0.06], [0.42, floor + 0.14], [0.3, floor + 0.2], [0.235, floor + 0.3], [0.17, floor + 0.32]], 0, 0, 0, 32),
    hoop(gold, 0.4, 0.024, floor + 0.15), hoop(gold, 0.215, 0.03, floor + 0.32),
  ]
}

/** The foot of a mast: a round base with golden edges, wide below and narrow above. */
const mastFoot = (x: number, z: number): Piece[] => [
  spun(ivory, [[0.31, 0], [0.31, 0.12], [0.25, 0.17], [0.23, 0.42], [0.27, 0.48], [0.27, 0.54], [0.15, 0.58]].map(([r, y]) => [r, y + stage.floor] as const), x, 0, z, 28),
  hoop(gold, 0.31, 0.022, stage.floor + 0.12, x, z), hoop(gold, 0.27, 0.022, stage.floor + 0.51, x, z),
]

/** A firework: a tall red cone with a cream ribbon wound round it, on an ivory foot. */
function firework(x: number, z: number): Piece[] {
  const low = stage.floor + 0.14, tall = fireworks.y - 0.1 - low, at = (k: number) => 0.31 - 0.21 * k
  return [
    spun(ivory, [[0.42, 0], [0.42, 0.08], [0.36, 0.14], [0, 0.14]].map(([r, y]) => [r, y + stage.floor] as const), x, 0, z, 32),
    hoop(gold, 0.41, 0.022, stage.floor + 0.09, x, z), hoop(gold, 0.315, 0.026, low + 0.01, x, z),
    spun(coral, [[at(0), low], [at(1), low + tall]], x, 0, z, 32),
    ...[0, Math.PI].map((turn) => bar(ivory, Array.from({ length: 25 }, (_, i) => {
      const k = 0.04 + i / 24 * 0.92, a = turn + k * Math.PI * 2.2, r = at(k)
      return [x + Math.sin(a) * r, low + k * tall, z + Math.cos(a) * r, 0.034 - 0.016 * k, 0.034 - 0.016 * k] as const
    }), { sides: 8, smooth: 1, ends: 1 })),
    spun(gold, [[0.1, 0], [0.135, 0.02], [0.135, 0.07], [0.1, 0.1], [0.06, 0.1], [0.05, 0.05], [0, 0.05]].map(([r, y]) => [r, y + low + tall] as const), x, 0, z, 24),
  ]
}
/** One spark: a drop of light, 1 long, its thick end ahead. */
export const spark = (): Shape => spun('#ffffff', [[0, -0.5], [0.07, 0.05], [0.13, 0.32], [0.08, 0.46], [0, 0.5]], 0, 0, 0, 6).shape

/** The alarm lamp on top of the sign: its foot stands with the sign, the red glass and the beams have a light of their own. */
export const beaconAt = { y: board.y + board.tall / 2 + 0.2, z: board.z }
export const beaconGlass = (): Shape => spun('#ffffff', [[0.3, 0], [0.31, 0.2], [0.25, 0.42], [0.13, 0.54], [0, 0.57]], 0, 0, 0, 24).shape
/** Two beams across from each other, as a flat and an upright fan each: `strength` is 1 at the lamp and 0 at the far end. */
export function beaconBeams(): { positions: number[]; indices: number[]; strength: number[] } {
  const positions: number[] = [], indices: number[] = [], strength: number[] = [], long = 2.6, wide = 0.62
  for (const s of [1, -1]) for (const upright of [false, true]) {
    const n = positions.length / 3
    for (const [x, off] of [[0.24, 0.1], [0.24, -0.1], [long, wide], [long, -wide]]) { positions.push(s * x, upright ? off : 0, upright ? 0 : off); strength.push(x < 1 ? 0.75 : 0) }
    indices.push(n, n + 1, n + 2, n + 1, n + 3, n + 2)
  }
  return { positions, indices, strength }
}

/** The bird that calls: body and wings, each round its own joint, in the size of the game. */
export const flightCaller = () => ({ body: shapes.bird.body as Piece[], left: shapes.bird.left as Piece[], right: shapes.bird.right as Piece[] })
