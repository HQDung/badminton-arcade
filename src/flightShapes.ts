// The landmark of Flappy Bird in the city: a tall sign with bulbs over a round pool, the ring of the game under it,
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
  const mast = wide / 2 - 0.42, foot = 0.1, top = y + tall / 2 + 0.12, bands = 10, step = (y - tall / 2 - foot) / bands
  return [
    spun('#e6d7ba', [[pool - 0.34, 0], [pool, 0], [pool, 0.24], [pool - 0.08, 0.32], [pool - 0.26, 0.32], [pool - 0.34, 0.24]], 0, 0, 0, 40),
    spun('#2f86b8', [[0, 0], [pool - 0.32, 0], [pool - 0.32, 0.17], [0, 0.17]], 0, 0, 0, 40),
    // Rings on the water, where the bird comes down.
    ...[0.75, 1.35].map((r): Piece => ({ hex: '#bfe6f2', shape: placed(ringData(r, 0.035, 36, 5), 0, 0.18, 0) })),
    bar(post, [[0, 0.1, 0, 0.17], [0, high, 0, 0.17]], { sides: 14, ends: 0 }),
    { hex: green, shape: placed(ringData(radius, tube, 44, 10), 0, middle, 0, [Math.PI / 2, 0, 0]) },
    // Two masts striped like candy, each with a golden cup for its coin.
    ...[-1, 1].flatMap((s) => [
      ...Array.from({ length: bands }, (_, i) => bar(i % 2 ? cream : coral, [[s * mast, foot + i * step, z, 0.15], [s * mast, foot + (i + 1) * step, z, 0.15]], { sides: 14, ends: 0 })),
      bar(coral, [[s * mast, y + tall / 2 - 0.1, z, 0.12], [s * mast, top, z, 0.12]], { sides: 12, ends: 0 }),
      spun(gold, [[0, 0], [0.16, 0.02], [0.2, 0.1], [0.1, 0.16], [0, 0.17]], s * mast, top, z, 16),
    ]),
    ...tubes(-1), ...tubes(1),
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
/** The bulbs on the red rim of the sign, on both sides, in the order in which the light runs through them. */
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
  return steps
}

/** The big coins that call, one turning on each mast. */
export const callingCoins = { x: board.wide / 2 - 0.42, y: board.y + board.tall / 2 + 0.82, z: board.z, size: 1.1 }

/** Two fireworks stand in the water on either side of the bird: a stand of tubes each, spraying from `y`. */
export const fireworks = { x: 2.2, y: 0.82, z: 1.2 }
const tubes = (s: number): Piece[] => [
  spun(coral, [[0, 0.1], [0.4, 0.1], [0.4, 0.4], [0.34, 0.46], [0, 0.46]], s * fireworks.x, 0, fireworks.z, 24),
  spun(gold, [[0.405, 0.2], [0.42, 0.25], [0.405, 0.3]], s * fireworks.x, 0, fireworks.z, 24),
  ...[0, 1, 2, 3, 4].map((i) => {
    const a = i / 5 * Math.PI * 2, x = s * fireworks.x + Math.sin(a) * 0.22, z = fireworks.z + Math.cos(a) * 0.22
    return bar([cream, blue, gold, green, cream][i], [[x, 0.4, z, 0.09], [x, 0.7, z, 0.09]], { sides: 12, ends: 0 })
  }),
  bar(coral, [[s * fireworks.x, 0.4, fireworks.z, 0.12], [s * fireworks.x, fireworks.y, fireworks.z, 0.12]], { sides: 14, ends: 0 }),
]
/** One spark, 1 across. */
export const spark = (): Shape => spun('#ffffff', [[0, -0.5], [0.36, 0], [0, 0.5]], 0, 0, 0, 6).shape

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
