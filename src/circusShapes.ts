// The circus tent of the city, and the cloth and colours it shares with the hall inside. Pure numbers.
import { circusTent, tent } from './circusLayout'
import { bar, pebble, spun } from './itemShapes'
import { movedPieces, shade, type Piece } from './peopleShapes'
import type { Ring, Shape } from './roundShapes'
import { sheetData } from './sceneryShapes'

export const coral = '#c8503f', cream = '#f6ead2', velvet = '#8f2f3a', gold = '#e7b04e', sand = '#dba765', plum = '#4b2a44'
/** What one sees between the curtains of the door: the dark of the hall. */
export const tentDark = '#33182a'
export const tau = Math.PI * 2
export const count = (n: number, make: (i: number) => Piece[]): Piece[] => Array.from({ length: n }, (_, i) => make(i)).flat()
/** A turned body whose outline may be written from the top or from the bottom: its skin always faces out. */
export const lathe = (hex: string, profile: readonly (readonly [number, number])[], x = 0, y = 0, z = 0, sides?: number): Piece => {
  const turn = profile.reduce((sum, [r, h], i) => { const [r2, h2] = profile[(i + 1) % profile.length]; return sum + r * h2 - r2 * h }, 0)
  return spun(hex, turn < 0 ? [...profile].reverse() : profile, x, y, z, sides)
}
export const sheet = (hex: string, at: Parameters<typeof sheetData>[0], across: number, along: number, thick = 0.03): Piece => ({ hex, shape: sheetData(at, across, along, thick) })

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
  // Parted in the middle on the dark of the hall.
  const velvets = ([-1, 1] as const).flatMap((s) => movedPieces(curtain(1.3, 3.12, s === 1 ? -1 : 1, 0.3, 7), s * 1.24, 0, radius - 0.12))
  const dark = sheet(tentDark, (u, v) => [(u - 0.5) * 2.7, wall * v, radius - 0.32 - Math.sin(u * Math.PI) * 0.5], 10, 2)
  return [...pieces, ...pole, flag, ...posts, ...awning, ...velvets, dark]
}
/** The carpet that leads in, apart from the tent: it lies on the ground and stays when the tent turns see-through. */
export function tentCarpet(): Piece[] {
  const from = tent.radius - 0.75, long = 3.75
  return [sheet(gold, (u, v) => [(u - 0.5) * 1.72, 0.035, from + v * long], 1, 1, 0.03), sheet(velvet, (u, v) => [(u - 0.5) * 1.5, 0.055, from + v * (long - 0.11)], 1, 1, 0.03)]
}
/** The tent as it stands in the city, round its own middle: turned to the avenue and at the size it has there. */
export function standingTent(): { pieces: Piece[]; carpet: Piece[]; bulbs: Shape[] } {
  const { yaw, scale } = circusTent
  const small = (shape: Shape): Shape => ({ ...shape, positions: shape.positions.map((v) => v * scale) })
  const placedAll = (pieces: readonly Piece[]) => movedPieces(pieces.map(({ hex, shape }) => ({ hex, shape: small(shape) })), 0, 0, 0, [0, yaw, 0])
  return { pieces: placedAll(tentPieces()), carpet: placedAll(tentCarpet()), bulbs: placedAll(tentBulbs().map(([x, y, z]) => pebble('#ffd884', x, y, z, 0.15, 0.17, 0.15, undefined, 8))).map(({ shape }) => shape) }
}
/** Where the bulbs of the tent hang: along the eaves and round the door. */
export function tentBulbs(): [number, number, number][] {
  const { radius, wall, gores } = tent, spots: [number, number, number][] = []
  for (let i = 0; i < gores * 4; i++) { const a = (i / 4 - 0.5) / gores * tau, [x, z] = round(a, radius + 0.47); if (Math.abs(x) > 1.9 || z < 0) spots.push([x, wall + 0.02 - 0.16 * Math.abs(Math.sin(i / 4 * Math.PI)), z]) }
  for (let i = 0; i <= 14; i++) spots.push([(i / 14 - 0.5) * 3.4, 2.52 - 0.1 * Math.sin(i / 14 * Math.PI * 3) ** 2, radius + 1.3])
  return spots
}
