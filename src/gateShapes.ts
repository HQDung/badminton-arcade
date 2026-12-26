// The old gate at the end of its bridge, the deck it stands on and what is kept beside
// it, ported from the approved sample (docs/superpowers/specs/2026-12-26-zombie-house-sample/kit.ts).
// The gate faces +z with its middle at 0; `gateScale` brings it to its real size.
import { bar, lanternCage, move, pebble, plate, spun } from './itemShapes'
import type { Piece } from './peopleShapes'
import { flagstone, placed, slabData, type Shape, type Spot } from './roundShapes'

type P = Piece
/** A number from 0 to 1 that is always the same for the same seed. */
export const rand = (s: number) => { const v = Math.sin(s * 127.1 + 11.7) * 43758.5453; return v - Math.floor(v) }
export const both = (make: (s: 1 | -1) => P[]) => [...make(-1), ...make(1)]
export const range = (n: number) => Array.from({ length: n }, (_, i) => i)
const stones = ['#77726c', '#6a6763', '#827b72', '#625f60', '#716d64']
export const oldIron = '#2c2e34'
const iron = oldIron
export const oldStone = (i: number) => stones[Math.floor(rand(i * 3.7) * stones.length)]
const stone = oldStone

export const gateScale = 1.28
export const gateSize = { half: 1.55, spring: 2.75, wide: 2.03 }
/** Half the way between its pillars, at its real size. */
export const archHalf = gateSize.half * gateScale
/** Two pillars of old stone with an arch of cut stones, and stubs of the wall that once stood here. */
export function gateStones(): P[] {
  const { spring, wide } = gateSize, out: P[] = []
  both((s) => {
    out.push(plate('#5d5a5b', s * wide, 0.16, 0, 1.36, 0.32, 1.36), plate('#6a6763', s * wide, 0.38, 0, 1.18, 0.14, 1.18))
    for (const r of range(5)) {
      const y = 0.45 + r * 0.44 + 0.22, k = r * 11 + (s > 0 ? 50 : 0), split = 0.3 + rand(k) * 0.4
      // Two stones to a course, joints never over one another.
      out.push(plate(stone(k), s * wide - 0.48 + split * 0.48, y, 0, split * 0.96 - 0.015, 0.425, 0.96 + rand(k + 1) * 0.05), plate(stone(k + 2), s * wide + split * 0.48, y, 0, (1 - split) * 0.96 - 0.015, 0.425, 0.96 + rand(k + 3) * 0.05))
    }
    out.push(plate('#827b72', s * wide, spring - 0.02, 0, 1.24, 0.2, 1.24), plate('#6a6763', s * wide, spring + 0.1, 0, 1.08, 0.06, 1.08))
    for (const c of range(4)) for (const r of range(4 - c)) out.push(plate(stone(c * 7 + r * 5 + s), s * (2.86 + c * 0.66 + (r % 2) * 0.12), 0.22 + r * 0.42, 0.02, 0.64, 0.4, 0.62 + rand(c + r) * 0.06, [0, 0, (rand(c * 3 + r) - 0.5) * 0.05]))
    return []
  })
  const n = 13
  for (const i of range(n)) {
    const a = (i + 0.5) / n * Math.PI, key = i === (n - 1) / 2, r = key ? 2.1 : wide
    out.push(plate(key ? '#8d857a' : stone(i + 90), Math.cos(a) * r, spring + 0.12 + Math.sin(a) * r, 0, key ? 1.18 : 0.92 + rand(i) * 0.05, Math.PI * wide / n * (key ? 1.12 : 1) + 0.03, key ? 1.08 : 0.92 + rand(i + 4) * 0.06, [0, 0, a]))
  }
  return out
}
/** The leaves, swung toward whoever comes, and the hooks and cages of the two lanterns. */
export function gateIron(): P[] {
  const { wide } = gateSize, out: P[] = []
  // The iron leaves, swung toward whoever comes.
  both((s) => {
    const leaf: P[] = [], w = 1.42
    for (const y of [0.22, 1.35, 2.62]) leaf.push(plate(iron, w / 2, y, 0, w, 0.07, 0.05))
    for (const i of range(8)) { const x = 0.04 + i * (w - 0.08) / 7, top = 2.62 + 0.62 * Math.sin((1 - i / 7) * 0.4 + i / 7 * 1.45); leaf.push(bar(iron, [[x, 0.12, 0, 0.02], [x, top, 0, 0.018]], { sides: 7 }), spun(iron, [[0, 0], [0.045, 0.03], [0.03, 0.09], [0, 0.22]], x, top, 0, 8)) }
    for (const [cx, cy, d] of [[0.36, 0.8, 1], [1.02, 0.8, -1], [0.36, 1.98, -1], [1.02, 1.98, 1]] as const) leaf.push(bar(iron, range(14).map((i) => { const a = i / 13 * 7.5, r = 0.3 - i * 0.018; return [cx + d * Math.cos(a) * r, cy + Math.sin(a) * r, 0.03, 0.015] as const }), { sides: 6, smooth: 1 }))
    // Mirrored by turning: the hinge is at the pillar's inner edge.
    out.push(...move(leaf, s * 1.52, 0, 0.42, s < 0 ? -1.85 : -1.29))
    return []
  })
  both((s) => { out.push(bar(iron, [[s * wide, 2.36, 0.45, 0.03], [s * wide, 2.5, 0.72, 0.026], [s * wide, 2.36, 0.94, 0.02], [s * wide, 2.24, 0.94, 0.014]], { sides: 7, smooth: 3 }), ...move(lanternCage(0.17, 0.46, iron), s * wide, 1.78, 0.94)); return [] })
  return out
}
/** Dry vines up the pillars. */
export function gateVines(): P[] {
  const out: P[] = []
  const twig = (points: [number, number, number][], seed: number) => {
    out.push(bar('#5a4a3a', points.map(([x, y, z], i) => [x, y, z, 0.045 - i * 0.032 / points.length] as const), { sides: 7, smooth: 4 }))
    points.forEach(([x, y, z], i) => { for (const k of range(5)) { const a = rand(seed + i * 9 + k) * 6.28, q = 0.12 + rand(seed + k) * 0.14; out.push(pebble(['#66703c', '#7d7440', '#4f5e38'][(i + k) % 3], x + Math.cos(a) * q, y + (rand(k + i) - 0.5) * 0.34, z + 0.05 + Math.sin(a) * 0.08, 0.17, 0.03, 0.1, [0.6 + a, a, 0.4])) } })
  }
  twig([[-2.75, 0, 0.55], [-2.5, 0.9, 0.56], [-2.15, 1.7, 0.57], [-2.4, 2.5, 0.66], [-2.05, 3.4, 0.56], [-1.55, 4.15, 0.55], [-0.85, 4.75, 0.53]], 3)
  twig([[2.7, 0, 0.55], [2.35, 0.7, 0.57], [2.5, 1.5, 0.57], [2.2, 2.3, 0.58]], 60)
  return out
}
/** Its three lamps: the lanterns, and the worn moon cut into the keystone, which goes out last. */
export function gateLamp(i: 0 | 1 | 2): P[] {
  const { spring, wide } = gateSize
  if (i < 2) return [spun('#ffffff', [[0, 0], [0.09, 0.02], [0.1, 0.2], [0.06, 0.28], [0, 0.29]], (i ? 1 : -1) * wide, 1.84, 0.94, 14)]
  return [0.55, -0.55].map((z) => bar('#ffffff', range(9).map((k) => { const a = -2.2 + k / 8 * 4.4; return [Math.cos(a) * 0.17 - 0.04, spring + 0.14 + 2.1 + Math.sin(a) * 0.17, z, 0.012 + 0.03 * Math.sin(k / 8 * Math.PI), 0.02] as const }), { sides: 8 }))
}
/** Flagstones laid about a place, no two alike. `gaps` is the share that is missing. */
export const flagstones = (x0: number, x1: number, z0: number, z1: number, hexes: readonly string[], step = 1.15, gaps = 0): P[] => {
  const out: P[] = []
  for (let x = x0 + step / 2, i = 0; x < x1; x += step, i++) for (let z = z0 + step / 2, j = 0; z < z1; z += step, j++) {
    const s = i * 31 + j * 7
    if (rand(s + 5) < gaps) continue
    out.push({ hex: hexes[Math.floor(rand(s) * hexes.length)], shape: placed(slabData(flagstone(step * 0.95, step * 0.95, s), 0.05, 0.02), x + (j % 2 ? step * 0.22 : 0), 0, z) })
  }
  return out
}
/** The worn paving it stands on, at its real size. */
export const gateFeet = (): P[] => flagstones(-3.1, 3.1, -1.5, 2.6, ['#6f6a66', '#7d766f', '#625f60'], 0.86)
/** What shows in the arch, with the picture's own corners: a breath of the house, gone at the rim and
 * all but gone above the roof, so that the sea and the sky behind stay in sight. */
export function archMist(most: number): Shape & { colors: number[] } {
  const { half, spring } = gateSize, top = spring + 0.12 + half, heart = 2.1
  const edge: Spot[] = [[-half, 0.02], [0, 0.02], [half, 0.02], ...range(25).map((i): Spot => { const a = i / 24 * Math.PI; return [Math.cos(a) * half, spring + 0.12 + Math.sin(a) * half] })]
  const rings = [[0.02, 1], [0.45, 0.96], [0.7, 0.74], [0.88, 0.34], [1, 0]] as const
  const positions: number[] = [], normals: number[] = [], uvs: number[] = [], colors: number[] = [], indices: number[] = [], n = edge.length
  rings.forEach(([far, thick], k) => edge.forEach(([ex, ey], i) => {
    const x = ex * far, y = heart + (ey - heart) * far
    positions.push(x, y, 0)
    normals.push(0, 0, 1)
    uvs.push((x + half) / (2 * half), y / top)
    colors.push(1, 1, 1, thick * most * (1 - 0.8 * Math.max(0, Math.min(1, (y - 1.9) / 0.9))))
    if (!k) return
    const a = (k - 1) * n + i, b = (k - 1) * n + (i + 1) % n
    indices.push(a, b, a + n, b, b + n, a + n)
  }))
  return { positions, normals, uvs, colors, indices }
}

const deckWoods = ['#8a6f5c', '#7f6654', '#94775f', '#77604f']
/** Planks across x from z0 to z1, with beams under them and posts in the water. */
export function plankDeck(w: number, long: number, seed = 0): P[] {
  const n = Math.round(long / 0.4)
  return [...range(n).map((i) => plate(deckWoods[Math.floor(rand(i + seed) * 4)], (rand(i * 2 + seed) - 0.5) * 0.05, -0.04, (i + 0.5) * long / n - long / 2, w + (rand(i * 5 + seed) - 0.5) * 0.1, 0.08, long / n - 0.025)),
    ...both((s) => [plate('#5a473b', s * (w / 2 - 0.2), -0.2, 0, 0.2, 0.24, long)]),
    ...both((s) => range(Math.max(2, Math.round(long / 4) + 1)).map((i) => bar('#4f4036', [[s * (w / 2 - 0.12), -2.2, -long / 2 + 0.3 + i * (long - 0.6) / Math.max(1, Math.round(long / 4)), 0.15], [s * (w / 2 - 0.12), 0.02, -long / 2 + 0.3 + i * (long - 0.6) / Math.max(1, Math.round(long / 4)), 0.13]], { sides: 10 })))]
}
/** Posts with a sagging rope between them, along z. */
export function ropeRail(long: number): P[] {
  const n = Math.max(1, Math.round(long / 2.4)), at = (i: number) => -long / 2 + i * long / n
  return [...range(n + 1).flatMap((i) => [bar('#6b5344', [[0, -0.1, at(i), 0.075], [0, 1.02, at(i), 0.065]], { sides: 10 }), pebble('#5a473b', 0, 1.06, at(i), 0.19, 0.12, 0.19)]),
    ...[0.52, 0.92].flatMap((y) => range(n).map((i) => bar('#b49a72', range(7).map((k) => [0, y - Math.sin(k / 6 * Math.PI) * 0.11, at(i) + k / 6 * long / n, 0.022] as const), { sides: 6, smooth: 1 })))]
}
export const oldLamp = (): P[] => [plate('#4d4a4b', 0, 0.1, 0, 0.42, 0.2, 0.42), bar(iron, [[0, 0.15, 0, 0.055], [0, 2.7, 0, 0.04]], { sides: 9 }), bar(iron, [[0, 2.62, 0, 0.03], [0, 2.95, 0.12, 0.028], [0, 2.95, 0.4, 0.024], [0, 2.8, 0.46, 0.015]], { sides: 7, smooth: 3 }), ...move(lanternCage(0.17, 0.46, iron), 0, 2.32, 0.46)]
export const oldLampLight = (): P[] => [spun('#ffffff', [[0, 0], [0.09, 0.02], [0.1, 0.2], [0.06, 0.28], [0, 0.29]], 0, 2.38, 0.46, 14)]

/** The bell on the porch of the house on the other side, hanging from y = 0.45, with its rope. */
export const bell = (): P[] => [spun('#c99a3f', [[0, 0.44], [0.035, 0.437], [0.075, 0.42], [0.115, 0.385], [0.142, 0.33], [0.156, 0.25], [0.168, 0.16], [0.187, 0.09], [0.215, 0.035], [0.243, 0.008], [0.252, -0.004], [0.245, -0.016], [0.225, -0.018], [0.205, -0.004], [0.185, 0.035], [0.165, 0.1], [0.14, 0.19], [0.09, 0.27], [0, 0.3]], 0, 0, 0, 24), pebble('#7a5a2a', 0, 0.01, 0, 0.09, 0.11, 0.09), bar('#7a5a2a', [[0, 0.3, 0, 0.014], [0, 0.03, 0, 0.014]], { sides: 6 }), bar('#b49a72', [[0, 0, 0, 0.012], [0.01, -0.42, 0, 0.012]], { sides: 6 }), pebble('#b49a72', 0.01, -0.45, 0, 0.06, 0.09, 0.06)]
/** A low shelf of books, one for every place friends live, with their own book open on top. */
export const bookShelf = (): P[] => [...both((s) => [plate('#5b4334', s * 0.72, 0.95, 0, 0.08, 1.9, 0.36)]), ...[0.08, 0.55, 1.02, 1.49, 1.9].map((y) => plate('#7a5a3e', 0, y, 0, 1.5, 0.06, 0.36)), plate('#4a382d', 0, 0.98, -0.16, 1.4, 1.84, 0.03),
  ...[0.12, 0.59, 1.06].flatMap((y, row) => range(9).map((i) => { const h = 0.27 + rand(i + row * 9) * 0.1; return plate(['#8e4f4a', '#4f6f6c', '#b98a3e', '#6a5f7a', '#6f7d4a', '#cdbf9f'][(i * 5 + row) % 6], -0.6 + i * 0.145, y + h / 2, 0.02, 0.115, h, 0.24) }))]
/** A shoot in a pot: a friend who has not come along yet. */
export const shoot = (): P[] => [bar('#57a548', [[0, 0, 0, 0.04], [0.02, 0.5, 0, 0.03]]), ...range(6).map((i) => {
  const a = i * 2.39996, y = 0.1 + i * 0.09, long = 0.44
  return bar(['#3f8a3c', '#57a548', '#6fba52'][i % 3], [[0, y, 0, 0.02, 0.02], [Math.sin(a) * long * 0.5, y + long * 0.5, Math.cos(a) * long * 0.5, 0.1, 0.025], [Math.sin(a) * long, y + long * 0.25, Math.cos(a) * long, 0.02, 0.02]], { sides: 10, smooth: 4 })
})]
