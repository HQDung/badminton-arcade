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

const { radius, half, wall, top, dip, front, cap, porch } = tent
/** Strips of cloth all the way round, counted from the door towards +x: along the front, round one end, along the back, round the other. */
const strips = 2 * (front + cap), wide = 2 * half / front
/** A point this far out from the line between the two poles, at a place along the strips; and where on that line it hangs from. */
function rim(place: number, out: number): { x: number; z: number; from: number } {
  const p = ((place % strips) + strips) % strips, f = front / 2
  if (p <= f) return { x: p * wide, z: out, from: p * wide }
  if (p < f + cap) { const [x, z] = round((p - f) / cap * Math.PI, out); return { x: half + x, z, from: half } }
  if (p <= f + cap + front) { const x = half - (p - f - cap) * wide; return { x, z: -out, from: x } }
  if (p < strips - f) { const [x, z] = round(Math.PI + (p - f - cap - front) / cap * Math.PI, out); return { x: x - half, z, from: -half } }
  return { x: (p - strips) * wide, z: out, from: (p - strips) * wide }
}
/** The line the cloth hangs from sinks a little between the poles. */
const ridge = (x: number) => top - dip * (1 - (x / half) ** 2)
/** Cloth pulled up to the poles: flat at the eaves, steep near the top, and hollow between two ropes. */
function roofAt(place: number, v: number, hollow = 0): [number, number, number] {
  const { x, z, from } = rim(place, (radius + 0.34) * (1 - v) + 0.16 * v)
  return [x, wall + (ridge(from) - wall) * v ** 1.5 - hollow * Math.sin(v ** 0.7 * Math.PI), z]
}
const scallop = (u: number) => 0.28 + 0.34 * Math.sin(u * Math.PI)
/** Pieces made for a porch before a wall at z = 0, at the size of the big top and before its wall. */
const atDoor = (pieces: readonly Piece[]): Piece[] => movedPieces(pieces.map(({ hex, shape }) => ({ hex, shape: { ...shape, positions: shape.positions.map((v) => v * porch) } })), 0, 0, radius)

export function tentPieces(): Piece[] {
  const pieces = count(strips, (i) => {
    const hex = i % 2 ? cream : coral, along = (u: number) => i + u - 0.5
    // Guy ropes hold the two ends and the back; the front is left free for people.
    const { z } = rim(along(0), radius), tied = z < radius * 0.8
    return [
      sheet(hex, (u, v) => roofAt(along(u), v, 0.24 * Math.sin(u * Math.PI)), 6, 16, 0.03),
      // The hanging edge: one round scallop for each strip, with a gold hem.
      sheet(i % 2 ? coral : cream, (u, v) => { const { x, z } = rim(along(u), radius + 0.36 + v * 0.03); return [x, wall + 0.02 - v * scallop(u), z] }, 10, 3, 0.02),
      sheet(gold, (u, v) => { const { x, z } = rim(along(u), radius + 0.405); return [x, wall + 0.03 - scallop(u) - v * 0.06, z] }, 10, 1, 0.012),
      ...(i ? [sheet(hex, (u, v) => { const { x, z } = rim(along(u), radius - 0.04 + 0.06 * Math.cos(u * tau * 2)); return [x, wall * v, z] }, 16, 2, 0.03)] : []),
      // A seam rope over every rib, and its peg.
      bar(shade(coral, 0.72), Array.from({ length: 9 }, (_, k): Ring => { const [x, y, z] = roofAt(along(0), k / 8); return [x, y + 0.035, z, 0.032] }), { sides: 6 }),
      ...(tied ? (() => { const a = rim(along(0), radius + 0.38), b = rim(along(0), radius + 0.86); return [bar('#d8c29a', [[a.x, wall, a.z, 0.02], [b.x, 0.1, b.z, 0.02]], { sides: 6 }), bar('#7a5236', [[b.x, -0.05, b.z, 0.06], [b.x + (b.x - a.x) * 0.12, 0.3, b.z + (b.z - a.z) * 0.12, 0.042]], { sides: 8 })] })() : []),
    ]
  })
  // The cloth is laced together along the top, over the rope between the poles.
  const lace = bar(gold, Array.from({ length: 13 }, (_, k): Ring => { const x = (k / 6 - 1) * half; return [x, ridge(x) + 0.02, 0, 0.19, 0.15] }), { sides: 10 })
  const poles = ([-1, 1] as const).flatMap((s) => [
    ...movedPieces([lathe(gold, [[0, -0.3], [0.27, -0.24], [0.23, 0], [0.08, 0.14], [0.055, 1.6], [0, 1.62]]), pebble(gold, 0, 1.7, 0, 0.24, 0.24, 0.24)], s * half, top, 0),
    // Both flags stream with the same wind.
    sheet(s < 0 ? coral : gold, (u, v) => [s * half + 0.06 + u * 1.5, top + 1.05 + (v - 0.5) * 0.72 * (1 - u * 0.75) + Math.sin(u * 5) * 0.05, Math.sin(u * 5.6) * 0.13], 14, 5, 0.018),
  ])
  // The way in: two turned posts, a striped awning and the velvet.
  const post = 1.62, out = 1.35
  const posts = ([-1, 1] as const).flatMap((s) => [
    spun(cream, [[0, 0], [0.17, 0], [0.17, 0.09], [0.1, 0.16], [0.085, 1.2], [0.1, 1.28], [0.085, 1.36], [0.075, 2.72], [0.13, 2.82], [0.13, 2.9], [0, 2.9]], s * post, 0, out),
    pebble(gold, s * post, 3.0, out, 0.24, 0.24, 0.24),
    // One ribbon wound up the whole post.
    bar(coral, Array.from({ length: 49 }, (_, k): Ring => { const a = k / 48 * tau * 5, y = 0.22 + k / 48 * 2.46, r = (y < 1.2 ? 0.1 - (y - 0.16) * 0.014 : 0.088 - (y - 1.36) * 0.007) - 0.002; return [s * post + Math.cos(a) * r, y, out + Math.sin(a) * r, 0.03, 0.012] }), { sides: 6, smooth: 1 }),
  ])
  const awning = count(9, (i) => {
    const hex = i % 2 ? cream : coral, x = (u: number) => (i + u) / 9 * (post * 2 + 0.3) - post - 0.15
    return [
      sheet(hex, (u, v) => [x(u), 3.08 - 0.3 * v - 0.04 * Math.sin(v * Math.PI), v * 1.55], 3, 8, 0.03),
      sheet(hex, (u, v) => [x(u), 2.79 - v * (0.12 + 0.13 * Math.sin(u * Math.PI)), 1.56], 6, 2, 0.02),
    ]
  })
  // Parted in the middle on the dark of the hall, wide enough to walk through.
  const velvets = ([-1, 1] as const).flatMap((s) => movedPieces(curtain(1.3, 3.2, s === 1 ? -1 : 1, 0.62, 7), s * 1.24, 0, 0.12))
  // The dark, and its own floor, so that no paving shows past the end of the carpet.
  const hollow = (u: number) => 0.12 + Math.sin(u * Math.PI) ** 0.5 * 0.95
  const dark = [
    sheet(tentDark, (u, v) => [(u - 0.5) * 2.7, 3.3 * v, -hollow(u)], 14, 2),
    sheet(tentDark, (u, v) => [(u - 0.5) * 2.7, 0.02, 0.1 - v * (hollow(u) + 0.12)], 14, 2, 0.02),
  ]
  return [...pieces, lace, ...poles, ...atDoor([...posts, ...awning, ...velvets, ...dark])]
}
/** The carpet that leads in, apart from the tent: it lies on the ground and stays when the tent turns see-through. */
export function tentCarpet(): Piece[] {
  const from = radius - 1.05, long = 3.85
  return [sheet(gold, (u, v) => [(u - 0.5) * 2.2, 0.035, from + v * long], 1, 1, 0.03), sheet(velvet, (u, v) => [(u - 0.5) * 1.95, 0.055, from + v * (long - 0.13)], 1, 1, 0.03)]
}
/** The tent as it stands in the city, round its own middle and with its door to the lane. */
export function standingTent(): { pieces: Piece[]; carpet: Piece[]; bulbs: Shape[] } {
  const turned = (pieces: readonly Piece[]) => movedPieces(pieces, 0, 0, 0, [0, circusTent.yaw, 0])
  return { pieces: turned(tentPieces()), carpet: turned(tentCarpet()), bulbs: turned(tentBulbs().map(([x, y, z]) => pebble('#ffd884', x, y, z, 0.19, 0.22, 0.19, undefined, 12))).map(({ shape }) => shape) }
}
/** Where the bulbs of the tent hang: along the eaves, up to both poles and round the door. */
export function tentBulbs(): [number, number, number][] {
  const spots: [number, number, number][] = []
  for (let i = 0; i < strips * 4; i++) { const { x, z } = rim(i / 4 - 0.5, radius + 0.5); if (Math.abs(x) > 2.5 || z < 0) spots.push([x, wall + 0.02 - 0.2 * Math.abs(Math.sin(i / 4 * Math.PI)), z]) }
  // Up the two seams of the front that meet at the poles.
  for (const place of [-front / 2, front / 2]) for (let i = 1; i < 12; i++) { const [x, y, z] = roofAt(place, i / 12); spots.push([x, y + 0.13, z + 0.04]) }
  for (let i = 0; i <= 16; i++) spots.push([(i / 16 - 0.5) * 3.4 * porch, (2.52 - 0.1 * Math.sin(i / 16 * Math.PI * 3) ** 2) * porch, radius + 1.62 * porch])
  return spots
}
