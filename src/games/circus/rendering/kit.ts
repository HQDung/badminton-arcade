// The hall of the circus in its real shapes: the ring, the stand, the cloth, the arch and its bulbs.
// Built things stand on y = 0. Pure numbers.
import { coral, count, cream, gold, plum, round, sand, sheet, tau, velvet } from '../../../circusShapes'
import { bar, pebble, spun } from '../../../itemShapes'
import { shade, type Piece } from '../../../peopleShapes'
import { placed, ringData, type Ring, type Shape } from '../../../roundShapes'
import { cutData } from '../../../squareShapes'

const turned = (shape: Shape, x: number, y: number, z: number, turn: readonly [number, number, number] = [0, 0, 0]) => placed(shape, x, y, z, turn)

export const ringRadius = 4.5
export const hall = { radius: 12, wall: 6.6, top: 19 } as const
/** The rows of the stand: the way to its seats and the height of its floor. */
export const rows = Array.from({ length: 8 }, (_, i) => ({ r: 5.7 + i * 0.76, y: 0.34 + i * 0.6 }))
const standEnd = 1.95, underTheRows = 4
/** The rows above the way in run on over it. */
const gapOf = (row: number) => row < underTheRows ? 0.96 / rows[row].r : 0

export function floorPieces(): Piece[] {
  return [
    spun(sand, [[0, 0.02], [ringRadius, 0.02], [ringRadius, -0.05], [0, -0.05]], 0, 0, 0, 56),
    spun(plum, [[ringRadius - 0.1, 0], [hall.radius + 8, 0], [hall.radius + 8, -0.06], [ringRadius - 0.1, -0.06]], 0, 0, 0, 56),
    // The rake's rounds in the sand.
    ...count(6, (i) => [{ hex: shade(sand, i % 2 ? 0.93 : 1.08), shape: turned(ringData(0.9 + i * 0.52, 0.02, 56, 5), 0, 0.012, 0) }]),
    { hex: gold, shape: turned(ringData(3.95, 0.028, 64, 6), 0, 0.03, 0) },
  ]
}
/** The padded edge of the ring: velvet cushions between gold cords. */
export function curbPieces(): Piece[] {
  const n = 28
  return [
    ...count(n, (i) => [bar(i % 2 ? cream : coral, Array.from({ length: 6 }, (_, k): Ring => { const [x, z] = round((i + 0.04 + k / 5 * 0.92) / n * tau, ringRadius + 0.12); return [x, 0.2, z, 0.2, 0.19] }), { sides: 12, square: 2.6, ends: 0.35 })]),
    { hex: gold, shape: turned(ringData(ringRadius + 0.12, 0.03, 80, 6), 0, 0.41, 0) },
    { hex: gold, shape: turned(ringData(ringRadius - 0.1, 0.03, 80, 6), 0, 0.05, 0) },
  ]
}
/** Curved steps with a cushioned bench on each, open in the middle for the way in. */
export function standPieces(): Piece[] {
  return rows.flatMap(({ r, y }, i) => ([-1, 1] as const).flatMap((side) => {
    const gap = gapOf(i), angle = (u: number) => Math.PI + side * (gap + u * (standEnd - gap)), n = 26
    const wood = i % 2 ? '#8a5a44' : '#7d4f3d', back = i ? rows[i - 1].y - (i === underTheRows ? 0.16 : 0) : 0
    return [
      sheet(wood, (u, v) => { const [x, z] = round(angle(u), r - 0.42 + v * 0.84); return [x, y, z] }, n, 1, 0.05),
      sheet(shade(wood, 0.8), (u, v) => { const [x, z] = round(angle(u), r - 0.42); return [x, back + (y - back) * v, z] }, n, 1, 0.03),
      sheet(gold, (u, v) => { const [x, z] = round(angle(u), r - 0.44); return [x, y - 0.05 + v * 0.06, z] }, n, 1, 0.03),
      bar(velvet, Array.from({ length: n }, (_, k): Ring => { const [x, z] = round(angle(k / (n - 1)), r + 0.08); return [x, y + 0.2, z, 0.17, 0.06] }), { sides: 10, square: 3, smooth: 1 }),
      // Closed at the way in, so nobody looks under the boards.
      ...(gap ? [sheet(shade(wood, 0.7), (u, v) => { const [x, z] = round(angle(0), r - 0.42 + u * 0.84); return [x, y * v, z] }, 2, 1, 0.03)] : []),
    ]
  }))
}
/** The two front benches. */
export function frontBenches(): Piece[] {
  return ([[6.2, 0.3], [7.1, 0.4], [8, 0.5]] as const).flatMap(([r, y]) => [
    bar(velvet, Array.from({ length: 16 }, (_, k): Ring => { const [x, z] = round((k / 15 - 0.5) * 1.3, r); return [x, y - 0.04, z, 0.2, 0.06] }), { sides: 10, square: 3, smooth: 1 }),
    ...count(5, (k) => { const [x, z] = round((k / 4 - 0.5) * 1.2, r); return [spun('#7d4f3d', [[0, 0], [0.09, 0], [0.05, 0.05], [0.05, y - 0.06], [0, y - 0.06]], x, 0, z)] }),
  ])
}
/** Where a spectator sits: spot, height and the way they look. */
export function seats(): { x: number; y: number; z: number; yaw: number; near: boolean }[] {
  const all: ReturnType<typeof seats> = []
  rows.forEach(({ r, y }, i) => {
    const gap = gapOf(i), each = Math.floor((standEnd - gap) * r / 0.46)
    for (const side of [-1, 1]) for (let k = 0; k < each; k++) {
      const a = Math.PI + side * (gap + (k + 0.5) / each * (standEnd - gap)), [x, z] = round(a, r + 0.06)
      all.push({ x, y: y + 0.26, z, yaw: Math.atan2(-x, -z), near: false })
    }
  })
  // Two rows with their backs to us, so that we sit among them.
  for (const [r, y, n] of [[6.2, 0.3, 13], [7.1, 0.4, 14], [8, 0.5, 15]] as const) for (let k = 0; k < n; k++) {
    const [x, z] = round((k - (n - 1) / 2) * 0.56 / r + (r > 7 ? 0.04 : 0), r)
    all.push({ x, y: y + 0.03, z, yaw: Math.atan2(-x, -z), near: true })
  }
  return all
}
/** The hall's cloth from inside: striped walls and the roof drawn up to the crown. */
export function hallPieces(): Piece[] {
  const n = 28, { radius, wall, top } = hall, from = Math.PI * 0.42, share = (tau - from * 2) / n
  const red = '#a83c3c', pale = '#e2bf92'
  return count(n, (i) => {
    const hex = i % 2 ? pale : red, a = (u: number) => from + (i + u) * share
    return [
      sheet(hex, (u, v) => { const [x, z] = round(a(u), radius + 0.05 * Math.cos(u * tau)); return [x, wall * v, z] }, 6, 2, 0.02),
      sheet(hex, (u, v) => { const [x, z] = round(a(u), radius * (1 - v) + 0.5 * v); return [x, wall + (top - wall) * v ** 0.8 - 0.35 * Math.sin(u * Math.PI) * Math.sin(v * Math.PI), z] }, 5, 10, 0.02),
      sheet(i % 2 ? red : pale, (u, v) => { const [x, z] = round(a(u), radius - 0.1); return [x, wall + 0.1 - v * (0.3 + 0.34 * Math.sin(u * Math.PI)), z] }, 8, 2, 0.02),
      sheet(gold, (u, v) => { const [x, z] = round(a(u), radius - 0.13); return [x, wall - 0.2 - 0.34 * Math.sin(u * Math.PI) - v * 0.06, z] }, 8, 1, 0.012),
    ]
  })
}
/** The arch behind the act, with the ten bulbs that count. */
export const arch = { r: 3.35, y: 4.35, z: -5.05 } as const
export function archPieces(): Piece[] {
  const { r, y, z } = arch
  const line = (radius: number, wide: number, lift: number): Ring[] => [[-radius, 0, z + lift, wide], [-radius, y * 0.5, z + lift, wide], ...Array.from({ length: 17 }, (_, i): Ring => { const a = Math.PI - i / 16 * Math.PI; return [Math.cos(a) * radius, y + Math.sin(a) * radius, z + lift, wide] }), [radius, y * 0.5, z + lift, wide], [radius, 0, z + lift, wide]]
  return [
    bar(velvet, line(r, 0.23, 0), { sides: 12, square: 3, ends: 0 }),
    bar(gold, line(r - 0.24, 0.045, 0.08), { sides: 8, ends: 0 }), bar(gold, line(r + 0.24, 0.045, 0.08), { sides: 8, ends: 0 }),
    ...([-1, 1] as const).flatMap((s) => [spun(gold, [[0, 0], [0.42, 0], [0.42, 0.12], [0.32, 0.2], [0.3, 0.32], [0, 0.32]], s * r, 0, z)]),
    ...bulbSpots().map(([x, by, bz]) => ({ hex: gold, shape: turned(ringData(0.17, 0.035, 20, 6), x, by, bz - 0.03, [Math.PI / 2, 0, 0]) })),
  ]
}
export function bulbSpots(): [number, number, number][] {
  return Array.from({ length: 10 }, (_, i) => { const a = Math.PI * (1 - (i + 0.5) / 10); return [Math.cos(a) * arch.r, arch.y + Math.sin(a) * arch.r, arch.z + 0.27] })
}
/** A plump star over the arch: gold when it is earned, plum when it is not. */
export function stars(): { at: [number, number, number]; shape: Shape }[] {
  const outline = Array.from({ length: 10 }, (_, i): [number, number] => { const a = Math.PI / 2 + i / 10 * tau, k = i % 2 ? 0.27 : 0.5; return [Math.cos(a) * k, Math.sin(a) * k] })
  return [-1, 0, 1].map((i) => ({ at: [i * 1.3, arch.y + arch.r + (i ? 0.75 : 1.15), arch.z + 0.4], shape: cutData(outline, 0.2, 0.07) }))
}
export const bulbGlass = (): Piece[] => [pebble('#ffffff', 0, 0, 0, 0.27, 0.27, 0.22, undefined, 16)]
/** A lamp of the show: a turned can with a lens, looking down its own -y. */
export const lampCan = (): Piece[] => [
  spun('#3a3142', [[0, 0.42], [0.1, 0.42], [0.17, 0.34], [0.2, 0.05], [0.24, 0], [0.24, -0.06], [0.19, -0.06], [0.19, 0], [0, 0]]),
  bar('#3a3142', [[-0.24, 0.12, 0, 0.022], [-0.24, 0.5, 0, 0.022], [0, 0.62, 0, 0.022], [0.24, 0.5, 0, 0.022], [0.24, 0.12, 0, 0.022]], { sides: 6 }),
]

/** The round tub an artist stands on. */
export const tub = { radius: 0.62, height: 0.46 } as const
export function tubPieces(): Piece[] {
  const { radius: r, height: h } = tub
  const star = Array.from({ length: 10 }, (_, i): [number, number] => { const a = Math.PI / 2 + i / 10 * tau, k = i % 2 ? 0.05 : 0.11; return [Math.cos(a) * k, Math.sin(a) * k] })
  const side = (y: number) => r * (1.06 - 0.16 * y / h)
  return [
    spun(coral, [[0, h - 0.02], [r * 0.8, h - 0.02], [r * 0.89, 0.03], [r * 1.06, 0.03]].reverse() as [number, number][]),
    ...count(12, (i) => [sheet(i % 2 ? cream : coral, (u, v) => { const y = 0.03 + v * (h - 0.05), [x, z] = round((i + u) / 12 * tau, side(y) + 0.004); return [x, y, z] }, 5, 2, 0.012)]),
    spun(gold, [[0, h], [r * 0.93, h], [r * 0.955, h - 0.014], [r * 0.955, h - 0.046], [r * 0.93, h - 0.06], [r * 0.86, h - 0.06]]),
    spun(gold, [[r * 1.04, 0.07], [r * 1.09, 0.06], [r * 1.1, 0.03], [r * 1.1, 0], [0, 0]]),
    spun('#f3d9b0', [[0, h + 0.006], [r * 0.82, h + 0.006], [r * 0.84, h], [0, h]]),
    ...count(6, (i) => { const a = (i * 2 + 0.5) / 12 * tau, [x, z] = round(a, side(h / 2) + 0.012); return [{ hex: gold, shape: turned(cutData(star, 0.02, 0.006), x, h / 2 - 0.01, z, [0, a, 0]) }] }),
  ]
}
/** One bent scrap of paper. */
export const scrap = (): Piece[] => [sheet('#ffffff', (u, v) => [(u - 0.5) * 0.13, Math.sin(u * Math.PI) * 0.025, (v - 0.5) * 0.08], 4, 1, 0.004)]
