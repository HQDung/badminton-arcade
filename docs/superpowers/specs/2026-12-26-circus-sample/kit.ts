// Every thing of the circus in its real shape: the tent, the ring, the stand, the trapeze.
// Built things stand on y = 0. Pure numbers.
import { bar, pebble, spun } from '../../../../src/itemShapes'
import { shade, type Piece } from '../../../../src/peopleShapes'
import { placed, ringData, type Ring, type Shape } from '../../../../src/roundShapes'
import { sheetData } from '../../../../src/sceneryShapes'
import { cutData } from '../../../../src/squareShapes'

export const coral = '#c8503f', cream = '#f6ead2', velvet = '#8f2f3a', gold = '#e7b04e', sand = '#dba765', plum = '#4b2a44'
const tau = Math.PI * 2
const count = (n: number, make: (i: number) => Piece[]): Piece[] => Array.from({ length: n }, (_, i) => make(i)).flat()
const sheet = (hex: string, at: Parameters<typeof sheetData>[0], across: number, along: number, thick = 0.03): Piece => ({ hex, shape: sheetData(at, across, along, thick) })
const turned = (shape: Shape, x: number, y: number, z: number, turn: readonly [number, number, number] = [0, 0, 0]) => placed(shape, x, y, z, turn)

/** A point on a circle; 0 faces +z, a quarter turn is +x. */
export const round = (angle: number, r: number): [number, number] => [Math.sin(angle) * r, Math.cos(angle) * r]

/** A curtain that hangs in folds from y = high, gathered at x = 0 when `open` is 1. */
export function curtain(width: number, high: number, side: 1 | -1, open = 0, folds = 7, hex = velvet, fold = 0.05): Piece[] {
  const wide = width * (1 - open * 0.72), deep = fold + open * 0.05
  return [
    sheet(hex, (u, v) => {
      // Tied back a third of the way up, it swells above the cord and falls straight below it.
      const tied = open * 0.35 * Math.exp(-(((v - 0.36) / 0.16) ** 2))
      return [side * wide * u * (1 - tied), high * v, Math.sin(u * folds * Math.PI) * deep * (1 - tied * 0.6)]
    }, folds * 6, 12, 0.02),
    sheet(gold, (u, v) => [side * wide * u, 0.02 + v * 0.1, Math.sin(u * folds * Math.PI) * deep + 0.022], folds * 6, 1, 0.012),
    ...(open ? [bar(gold, Array.from({ length: 7 }, (_, i): Ring => [side * wide * (i / 6) * (1 - open * 0.35), high * 0.36, 0.1 + Math.sin(i / 6 * Math.PI) * 0.03, 0.028]), { sides: 8 })] : []),
  ]
}

// --- The tent from outside ---
export const tent = { radius: 6, wall: 3.2, top: 8, gores: 16 } as const

export function tentPieces(): Piece[] {
  const { radius, wall, top, gores } = tent, share = tau / gores
  /** Cloth pulled up to the pole: flat at the eaves, steep near the top, and hollow between two ropes. */
  const roof = (i: number) => (u: number, v: number): [number, number, number] => {
    const r = (radius + 0.32) * (1 - v) + 0.16 * v, a = (i + u - 0.5) * share
    const [x, z] = round(a, r)
    return [x, wall + (top - wall) * v ** 1.55 - 0.16 * Math.sin(u * Math.PI) * Math.sin(v ** 0.7 * Math.PI), z]
  }
  const pieces = count(gores, (i) => {
    const hex = i % 2 ? cream : coral, door = i === 0
    return [
      sheet(hex, roof(i), 6, 14, 0.03),
      // The hanging edge: one round scallop for each gore, with a gold hem.
      sheet(i % 2 ? coral : cream, (u, v) => { const [x, z] = round((i + u - 0.5) * share, radius + 0.34 + v * 0.03); return [x, wall + 0.02 - v * (0.2 + 0.26 * Math.sin(u * Math.PI)), z] }, 10, 3, 0.02),
      sheet(gold, (u, v) => { const [x, z] = round((i + u - 0.5) * share, radius + 0.385); return [x, wall + 0.03 - (0.2 + 0.26 * Math.sin(u * Math.PI)) - v * 0.045, z] }, 10, 1, 0.012),
      ...(door ? [] : [sheet(hex, (u, v) => { const [x, z] = round((i + u - 0.5) * share, radius - 0.03 + 0.05 * Math.cos(u * tau * 2)); return [x, wall * v, z] }, 16, 2, 0.03)]),
      // A seam rope over every rib, and its peg.
      bar(shade(coral, 0.72), Array.from({ length: 8 }, (_, k): Ring => { const [x, y, z] = roof(i)(0, k / 7); return [x, y + 0.03, z, 0.024] }), { sides: 6 }),
      ...(i > 1 ? (() => { const a = (i - 0.5) * share, [x0, z0] = round(a, radius + 0.36), [x1, z1] = round(a, radius + 1.5); return [bar('#d8c29a', [[x0, wall, z0, 0.016], [x1, 0.1, z1, 0.016]], { sides: 6 }), bar('#7a5236', [[x1, -0.05, z1, 0.05], [x1 + (x1 - x0) * 0.1, 0.24, z1 + (z1 - z0) * 0.1, 0.035]], { sides: 8 })] })() : []),
    ]
  })
  const pole = [spun(gold, [[0, top - 0.25], [0.2, top - 0.2], [0.17, top], [0.06, top + 0.1], [0.045, top + 1.2], [0, top + 1.22]]), pebble(gold, 0, top + 1.28, 0, 0.17, 0.17, 0.17)]
  const flag = sheet(coral, (u, v) => [0.05 + u * 0.95, top + 0.72 + (v - 0.5) * 0.46 * (1 - u * 0.75) + Math.sin(u * 5) * 0.035, Math.sin(u * 5.6) * 0.09], 14, 5, 0.018)
  // The way in: two turned posts, a small striped awning and the velvet.
  const front = radius + 0.55, wide = 1.62
  const posts = ([-1, 1] as const).flatMap((s) => [
    spun(cream, [[0, 0], [0.17, 0], [0.17, 0.09], [0.1, 0.16], [0.085, 1.2], [0.1, 1.28], [0.085, 1.36], [0.075, 2.72], [0.13, 2.82], [0.13, 2.9], [0, 2.9]], s * wide, 0, front + 0.5),
    pebble(gold, s * wide, 3.0, front + 0.5, 0.24, 0.24, 0.24),
    // One ribbon wound up the whole post.
    bar(coral, Array.from({ length: 49 }, (_, k): Ring => { const a = k / 48 * tau * 5, y = 0.22 + k / 48 * 2.46, r = (y < 1.2 ? 0.1 - (y - 0.16) * 0.014 : 0.088 - (y - 1.36) * 0.007) - 0.002; return [s * wide + Math.cos(a) * r, y, front + 0.5 + Math.sin(a) * r, 0.03, 0.012] }), { sides: 6, smooth: 1 }),
  ])
  const awning = count(9, (i) => {
    const hex = i % 2 ? cream : coral, x = (u: number) => (i + u) / 9 * (wide * 2 + 0.3) - wide - 0.15
    return [
      sheet(hex, (u, v) => [x(u), 3.08 - 0.3 * v - 0.04 * Math.sin(v * Math.PI), front - 0.6 + v * 1.3], 3, 8, 0.03),
      sheet(hex, (u, v) => [x(u), 2.79 - v * (0.12 + 0.13 * Math.sin(u * Math.PI)), front + 0.71], 6, 2, 0.02),
    ]
  })
  return [...pieces, ...pole, flag, ...posts, ...awning]
}
/** Where the bulbs of the tent hang: along the eaves and round the door. */
export function tentBulbs(): [number, number, number][] {
  const { radius, wall, gores } = tent, spots: [number, number, number][] = []
  for (let i = 0; i < gores * 4; i++) { const a = (i / 4 - 0.5) / gores * tau, [x, z] = round(a, radius + 0.47); if (Math.abs(x) > 1.9 || z < 0) spots.push([x, wall + 0.02 - 0.16 * Math.abs(Math.sin(i / 4 * Math.PI)), z]) }
  for (let i = 0; i <= 14; i++) spots.push([(i / 14 - 0.5) * 3.4, 2.52 - 0.1 * Math.sin(i / 14 * Math.PI * 3) ** 2, radius + 1.3])
  return spots
}

// --- The ring and the hall ---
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

// --- The trapeze ---
export const rig = { x: 2.4, y: 6, rope: 2.2 } as const
/** The beam the bars hang from, held by wires from the crown. */
export function rigPieces(): Piece[] {
  const long = rig.x + 0.6
  return [
    ...([-0.13, 0.13] as const).map((z) => bar('#d9cdbb', [[-long, rig.y + 0.12, z, 0.035], [long, rig.y + 0.12, z, 0.035]], { sides: 8 })),
    bar('#d9cdbb', [[-long, rig.y + 0.36, 0, 0.035], [long, rig.y + 0.36, 0, 0.035]], { sides: 8 }),
    ...count(12, (i) => { const x = -long + i / 12 * long * 2, half = long / 12; return ([-0.13, 0.13] as const).map((z) => bar('#b7a894', [[x, rig.y + 0.12, z, 0.016], [x + half, rig.y + 0.36, 0, 0.016], [x + half * 2, rig.y + 0.12, z, 0.016]], { sides: 6, smooth: 0 })) }),
    ...([-1, 1] as const).flatMap((s) => [bar('#b7a894', [[s * long * 0.8, rig.y + 0.36, 0, 0.012], [s * 0.7, 11.4, -0.3, 0.012]], { sides: 6 }), pebble(gold, s * long, rig.y + 0.2, 0, 0.16, 0.34, 0.36)]),
  ]
}
/** One trapeze round its hanging point: two ropes and a wrapped bar. */
export function trapezePieces(): Piece[] {
  const half = 0.36, y = -rig.rope
  return [
    ...([-1, 1] as const).flatMap((s) => [bar('#f2e4c4', [[0, 0, s * half, 0.017], [0, y, s * half, 0.017]], { sides: 7 }), pebble(gold, 0, y, s * half, 0.09, 0.09, 0.09)]),
  ]
}
export const trapezeBar = (): Piece[] => [bar('#ffffff', [[0, -rig.rope, -0.44, 0.03], [0, -rig.rope, 0.44, 0.03]], { sides: 10 })]

export const netHeight = 0.95
/** The safety net: thin cords between four poles, sagging in the middle. */
export function netPieces(): Piece[] {
  const long = 4.1, deep = 1.25, dip = (x: number, z: number) => netHeight - 0.2 * (1 - (x / long) ** 2) * (1 - (z / deep) ** 2)
  const cord = '#e9dcc0', pieces: Piece[] = []
  for (let i = 0; i <= 30; i++) { const x = -long + i / 30 * long * 2; pieces.push(bar(cord, Array.from({ length: 5 }, (_, k): Ring => { const z = -deep + k / 4 * deep * 2; return [x, dip(x, z), z, 0.009] }), { sides: 5, smooth: 1 })) }
  for (let i = 0; i <= 9; i++) { const z = -deep + i / 9 * deep * 2; pieces.push(bar(cord, Array.from({ length: 13 }, (_, k): Ring => { const x = -long + k / 12 * long * 2; return [x, dip(x, z), z, 0.009] }), { sides: 5, smooth: 1 })) }
  for (const z of [-deep, deep]) pieces.push(bar(coral, [[-long, netHeight, z, 0.026], [long, netHeight, z, 0.026]], { sides: 7 }))
  for (const x of [-long, long]) {
    pieces.push(bar(coral, [[x, netHeight, -deep, 0.026], [x, netHeight, deep, 0.026]], { sides: 7 }))
    for (const z of [-deep, deep]) pieces.push(spun(cream, [[0, 0], [0.12, 0], [0.12, 0.05], [0.045, 0.1], [0.045, netHeight + 0.05], [0, netHeight + 0.05]], x, 0, z), pebble(gold, x, netHeight + 0.09, z, 0.13, 0.13, 0.13))
  }
  return pieces
}
/** One bent scrap of paper. */
export const scrap = (): Piece[] => [sheet('#ffffff', (u, v) => [(u - 0.5) * 0.13, Math.sin(u * Math.PI) * 0.025, (v - 0.5) * 0.08], 4, 1, 0.004)]
