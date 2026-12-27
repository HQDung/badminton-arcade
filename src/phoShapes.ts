// The pho street of the other world: narrow shop houses, strings of silk lanterns and the
// broth cart, at their real size. A house has its front at z = 0 and looks to +z. Pure numbers.
import { balcony, cornice, doorLeaf, downpipe, pane, sash, shutters } from './buildingShapes'
import { silkLantern } from './games/cemetery/rendering/cemeteryShapes'
import { awning } from './clubShapes'
import { bar, move, pebble, phoBowl, plate, pot, pottedPlant, spun } from './itemShapes'
import { shade, type Piece } from './peopleShapes'
import { placed, ringData } from './roundShapes'
import { hipRoof } from './sceneryShapes'

const count = (n: number, make: (i: number) => readonly Piece[]) => Array.from({ length: n }, (_, i) => make(i)).flat()
const both = (make: (side: 1 | -1) => readonly Piece[]) => [...make(-1), ...make(1)]
/** What is seen of a thing, and what of it shines. */
export type LitPieces = { still: Piece[]; lit: Piece[] }

const walls = ['#e0b26a', '#cf7f68', '#8fb0a0', '#e2cda4', '#9bb0c0', '#d9a27c'], roofs = ['#9c4a3e', '#86483c', '#a8553f'], leaves = ['#3f7a78', '#6b4b32', '#8c4a3c', '#4f7a55'], cloths = ['#c8453c', '#3f8078', '#d98a3c', '#7a4a6a']
const cream = '#f4e9d2', wood = '#5d3a2c', iron = '#4a4a50'

export const shopHigh = (seed: number) => 6.3 + seed * 7 % 5 * 0.28
export function shopHouse(w: number, d: number, seed: number): LitPieces {
  const h = shopHigh(seed), wall = walls[seed % 6], leaf = leaves[seed % 4], cloth = cloths[(seed * 3 + 1) % 4], still: Piece[] = [], lit: Piece[] = [], open = seed % 3 !== 1
  still.push(
    plate(wall, 0, h / 2, -d / 2, w - 0.06, h, d), plate(shade(wall, 0.72), 0, 0.2, -d / 2, w, 0.4, d + 0.1), ...both((s) => [plate(shade(wall, 1.1), s * (w / 2 - 0.16), h / 2 + 0.2, 0.02, 0.26, h - 0.4, 0.12)]),
    ...move([cornice(w - 0.1, cream, 0.16, 0.2)], 0, 3.32, 0.06), ...move([cornice(w, cream, 0.22, 0.26)], 0, h - 0.1, 0.06), ...move(hipRoof(w + 0.5, d + 0.7, 1.5, roofs[seed % 3]), 0, h, -d / 2),
  )
  // Downstairs: a shop with its lights on, or folding doors shut for the night.
  if (open) {
    const side = seed % 2 ? 1 : -1, wide = w - 2.1
    still.push(...move(sash(wide, 1.5, wood, cream, 3), -side * 0.75, 1.55, 0), ...move(doorLeaf(0.95, 2.25, leaf, '#e8b23f'), side * (w / 2 - 0.85), 0.04, 0.04), plate('#b9a58c', side * (w / 2 - 0.85), 0.05, 0.35, 1.2, 0.1, 0.5))
    lit.push(...move([pane('#ffffff', wide, 1.5)], -side * 0.75, 1.55, 0))
  } else still.push(...count(4, (i) => move(doorLeaf((w - 1) / 4 - 0.04, 2.45, i % 2 ? leaf : shade(leaf, 0.9), '#e8b23f', i % 2 ? 1 : -1), ((i + 0.5) / 4 - 0.5) * (w - 1), 0.04, 0.03)))
  if (seed % 4 !== 3) still.push(...awning(w - 0.5, 2.98, 0.05, 1.15, 0.42, [cloth, cream], 7))
  // Upstairs: a balcony with a pot of green, one window lit and one shut.
  const up = 3.48, pair = w > 4.4 ? [-w * 0.24, w * 0.24] : [0]
  pair.forEach((x, i) => {
    if ((seed + i) % 2) still.push(...move(shutters(cream, leaf, shade(leaf, 0.8), 1, 1.6), x, up + 1.3, 0.03))
    else { still.push(...move(sash(0.95, 1.6, wood, cream), x, up + 1.3, 0)); lit.push(...move([pane('#ffffff', 0.95, 1.6)], x, up + 1.3, 0)) }
  })
  if (seed % 5 !== 2) still.push(...move(balcony(w - 0.7, 0.75, shade(wall, 0.85), iron), 0, up, 0.05), ...move(pottedPlant(0.17, 0.55), (seed % 2 ? 1 : -1) * (w / 2 - 0.75), up, 0.38))
  // The sign over the shop says it with a picture.
  if (seed % 4 !== 1) still.push(...move(sign(seed, cloth), (seed % 2 ? -1 : 1) * (w / 2 - 0.35), 2.75, 0.08))
  still.push(...move(downpipe(h - 0.3, '#a89f92'), w / 2 - 0.03, 0, 0.02))
  return { still, lit }
}
/** A round board on an iron arm, with a bowl, a cup or a lantern on both faces. */
const sign = (seed: number, cloth: string): Piece[] => [
  bar(iron, [[0, 0.42, 0, 0.022], [0, 0.42, 1.15, 0.018]], { sides: 6 }), ...[0.4, 0.98].map((z) => bar(iron, [[0, 0.42, z, 0.012], [0, 0.26, z, 0.012]], { sides: 5 })),
  pebble(shade(cloth, 0.85), 0, -0.1, 0.69, 0.07, 0.78, 0.78, undefined, 20), pebble(cream, 0, -0.1, 0.69, 0.09, 0.64, 0.64, undefined, 20),
  ...both((s) => seed % 2 ? [pebble(cloth, s * 0.05, -0.18, 0.69, 0.05, 0.2, 0.42), bar('#c98a4b', [[s * 0.07, -0.06, 0.6, 0.012], [s * 0.07, 0.12, 0.84, 0.01]], { sides: 5 })] : [pebble(cloth, s * 0.05, -0.1, 0.69, 0.05, 0.34, 0.3), pebble('#e8b23f', s * 0.05, -0.3, 0.69, 0.05, 0.1, 0.08)]),
]

/** A sagging string `long` metres along x at height `y`, with a silk lantern about every 1.7 metres. */
export function lanternString(long: number, y: number, seed: number): { still: Piece[]; red: Piece[]; gold: Piece[] } {
  const n = Math.max(2, Math.round(long / 1.7) - 1), sag = (u: number) => y - (1 - (u * 2 - 1) ** 2) * long * 0.06
  const still: Piece[] = [bar('#4a3a34', Array.from({ length: 13 }, (_, i) => [(i / 12 - 0.5) * long, sag(i / 12), 0, 0.016] as const), { sides: 5 })], red: Piece[] = [], gold: Piece[] = []
  for (let i = 0; i < n; i++) {
    const u = (i + 1) / (n + 1), { frame, silk } = silkLantern('#ffffff', '#6b3a2c', '#e0b04a', '#4a3a34')
    still.push(...move(frame, (u - 0.5) * long, sag(u) - 0.68, 0, 0, 0.95))
    ;((i + seed) % 3 === 1 ? gold : red).push(...move(silk, (u - 0.5) * long, sag(u) - 0.68, 0, 0, 0.95))
  }
  return { still, red, gold }
}

/** The broth cart, 2.4 long: the great pot, bowls under glass and a red roof. One stands before it at -z. */
export const phoCart = (): Piece[] => [
  ...count(4, (i) => [plate(i % 2 ? '#9a5f3c' : '#a86a44', 0, 0.36 + i * 0.16, -0.5, 2.1, 0.15, 0.06), plate(i % 2 ? '#a86a44' : '#9a5f3c', 0, 0.36 + i * 0.16, 0.5, 2.1, 0.15, 0.06)]), ...both((s) => [plate('#8c5536', s * 1.03, 0.6, 0, 0.06, 0.66, 1)]),
  plate('#c98a4b', 0, 0.97, 0, 2.4, 0.09, 1.25), plate('#6b4230', 0, 0.28, 0, 2, 0.08, 0.95),
  ...both((s) => [{ hex: '#4a3a34', shape: placed(ringData(0.29, 0.03, 24), s * 0.62, 0.32, -0.58, [Math.PI / 2, 0, 0]) }, pebble('#c8453c', s * 0.62, 0.32, -0.6, 0.13, 0.13, 0.09),
    ...count(8, (i) => { const a = i * Math.PI / 4; return [bar('#b77a4c', [[s * 0.62, 0.32, -0.58, 0.018], [s * 0.62 + Math.cos(a) * 0.29, 0.32 + Math.sin(a) * 0.29, -0.58, 0.014]], { sides: 6 })] })]),
  ...both((s) => both((t) => [bar(wood, [[s * 1.12, 0, t * 0.55, 0.045], [s * 1.12, 2.35, t * 0.55, 0.038]], { sides: 9 })])),
  ...move(hipRoof(2.9, 1.9, 0.6, '#c8453c'), 0, 2.33, 0), ...move(awning(2.6, 2.4, -0.5, 1.1, 0.24, ['#c8453c', cream], 9), 0, 0, 0, Math.PI),
  // The pot, its ladle, and the bowls that wait.
  ...move(pot(0.42, 0.72, '#b9c2c6', true), 0.62, 1.01, 0), bar('#d9dde0', [[0.75, 1.72, 0.05, 0.05], [0.86, 1.95, 0.12, 0.014], [0.98, 2.15, 0.18, 0.014]], { sides: 7 }),
  ...both((s) => [bar(wood, [[-0.52 + s * 0.5, 1, -0.38, 0.024], [-0.52 + s * 0.5, 1.55, -0.38, 0.024]], { sides: 6 }), bar(wood, [[-0.52 + s * 0.5, 1, 0.3, 0.024], [-0.52 + s * 0.5, 1.55, 0.3, 0.024]], { sides: 6 })]), plate('#a86a44', -0.52, 1.56, -0.04, 1.12, 0.05, 0.8), plate('#c98a4b', -0.52, 1.27, 0.08, 1, 0.03, 0.5),
  ...count(3, (i) => move(phoBowl(0.15), -0.85 + i * 0.33, 1.02, -0.22)), ...count(3, (i) => move(phoBowl(0.14), -0.85 + i * 0.33, 1.29, 0.08)), ...count(2, (i) => move(phoBowl(0.2), -0.75 + i * 0.46, 1.59, 0)),
  ...count(5, (i) => [pebble(i % 2 ? '#6f9c4b' : '#58873c', 0.06 + i * 0.035, 1.07, -0.42 + (i % 2) * 0.06, 0.16, 0.09, 0.12)]),
]
/** A low table with two bowls on it and three red stools round it. */
export const phoTable = (): Piece[] => [
  spun('#d9a56c', [[0, 0.62], [0.46, 0.62], [0.5, 0.65], [0.46, 0.69], [0, 0.69]], 0, 0, 0, 24), ...count(3, (i) => { const a = i * Math.PI * 2 / 3; return [bar('#8d6240', [[Math.sin(a) * 0.36, 0, Math.cos(a) * 0.36, 0.03], [Math.sin(a) * 0.2, 0.63, Math.cos(a) * 0.2, 0.034]], { sides: 7 })] }),
  ...move(phoBowl(0.17), -0.17, 0.69, 0.04), ...move(phoBowl(0.16), 0.2, 0.69, -0.1),
]
