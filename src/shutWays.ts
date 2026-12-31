// What shuts a way beyond the gate in a level that does not come by it, so that the place looks and
// is walked as if it had never been there: the garden wall runs on, the doors of that wing are shut,
// an alley is fenced off, and in open country trees and rocks grow where the way lay.
// Only numbers, in world metres. No DOM or Babylon.
import { lead, type Land } from './otherMaps.ts'
import type { Point, Rect } from './walkmap'

/** `long` metres along x, or along z when `turned`; a thing that grows has only its half width. */
export type Block = Point & { way: number; half: number } & ({ kind: 'wall' | 'doors' | 'bed' | 'fence'; long: number; turned: boolean } | { kind: Land; long?: undefined; turned?: undefined })
type Laid = { ways: readonly (readonly Point[])[]; areas: readonly { lamp: Point }[] }
type Open = Laid & { solids: readonly Rect[]; water: readonly Rect[]; nests: readonly Point[] }
const X = 400

export const blockBox = ({ x, z, half, long, turned }: Block): Rect => long === undefined ? { x0: x - half, x1: x + half, z0: z - half, z1: z + half }
  : turned ? { x0: x - half, x1: x + half, z0: z - long / 2, z1: z + long / 2 } : { x0: x - long / 2, x1: x + long / 2, z0: z - half, z1: z + half }

const along = (kind: 'wall' | 'doors' | 'bed' | 'fence', way: number, dx: number, z: number, long: number, half: number, turned = false): Block => ({ kind, way, x: X + dx, z, long, half, turned })

/** The garden and the house: the gap in the wall, both doors of the wing, and beds where the way ran. The way through the hall is in every level. */
export const houseBlocks: readonly Block[] = ([[1, -10], [2, 10]] as const).flatMap(([way, dx]) => [
  along('wall', way, dx, -62, 6.6, 0.24), along('doors', way, dx, -30, 3.6, 0.14), along('doors', way, dx, -14, 3.6, 0.14),
  along('bed', way, dx - 2.4, -53, 7, 0.55, true), along('bed', way, dx + 2.4, -53, 7, 0.55, true), along('bed', way, dx, -38.5, 7, 0.55, true),
])
/** The pho street: a fence across the end of each alley that looks to the gate. Its far end stays open, so that whoever stands in it as a level begins is never locked in. */
export const phoBlocks: readonly Block[] = [
  ...([[0, -10], [1, 10]] as const).flatMap(([way, dx]) => [along('fence', way, dx, -49.4, 8, 0.2)]),
  along('fence', 2, -14.6, -17, 14, 0.2, true),
]

/** Metres that stay clear beside every other way, and round a place to hold. */
const clearWay = 4.5, clearLamp = 4.5
function offWay(p: Point, way: readonly Point[]) {
  let best = Infinity
  for (let i = 1; i < way.length; i++) {
    const a = way[i - 1], b = way[i], dx = b.x - a.x, dz = b.z - a.z, t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.z - a.z) * dz) / (dx * dx + dz * dz || 1)))
    best = Math.min(best, Math.hypot(p.x - a.x - dx * t, p.z - a.z - dz * t))
  }
  return best
}
const grows: Partial<Record<number, readonly Land[]>> = { 3: ['tree', 'tree', 'rock'], 4: ['grave', 'grave', 'tree'], 5: ['tree', 'rock'], 6: ['tree'], 7: ['tree'], 9: ['cactus', 'rock', 'palm'], 10: ['bamboo'], 11: ['tree', 'rock'] }
const halves: Partial<Record<Land, number>> = { tree: 0.45, rock: 0.8, grave: 0.6, cactus: 0.6, palm: 0.4, bamboo: 0.6 }

/** Open country: what grows there anyway, thick where the way came in and scattered all along it. */
export function openBlocks(map: number, { ways, areas, solids, water, nests }: Open): readonly Block[] {
  const kinds = grows[map]
  if (!kinds) return []
  return ways.flatMap((way, w) => {
    const out: Block[] = [], whole = [lead(way), ...way]
    const add = (x: number, z: number, kind = kinds[out.length % kinds.length]) => {
      const p = { x, z }, half = halves[kind]!
      if (Math.abs(x - X) > 36 || z < -76 || z > -8) return
      if (ways.some((other, i) => i !== w && offWay(p, [lead(other), ...other]) < clearWay) || areas.some(({ lamp }) => Math.hypot(lamp.x - x, lamp.z - z) < clearLamp)) return
      if (nests.some((nest) => Math.hypot(nest.x - x, nest.z - z) < 2.5) || water.some((r) => x > r.x0 - 1 && x < r.x1 + 1 && z > r.z0 - 1 && z < r.z1 + 1)) return
      if ([...solids, ...out.map(blockBox)].some((r) => Math.hypot(Math.max(r.x0 - x, 0, x - r.x1), Math.max(r.z0 - z, 0, z - r.z1)) < half + 1.1)) return
      out.push({ kind, way: w, x, z, half })
    }
    let left = 1.5, n = 0
    for (let i = 1; i < whole.length; i++) {
      const a = whole[i - 1], b = whole[i], long = Math.hypot(b.x - a.x, b.z - a.z), ux = (b.x - a.x) / (long || 1), uz = (b.z - a.z) / (long || 1)
      for (; left < long; left += 4.6, n++) {
        const x = a.x + ux * left, z = a.z + uz * left
        // Three abreast where it came in, then to and fro across it.
        for (const side of n < 2 ? [0, -2.7, 2.7] : [n % 2 ? 1.1 : -1.1]) add(x - uz * side, z + ux * side)
      }
      left -= long
    }
    // Where it went into the lake the bank closes.
    for (const r of water) for (const z of [r.z0 - 1.2, r.z1 + 1.2]) for (let i = 1; i < way.length; i++) {
      const a = way[i - 1], b = way[i]
      if ((a.z - z) * (b.z - z) >= 0) continue
      const x = a.x + (b.x - a.x) * (z - a.z) / (b.z - a.z)
      if (x > r.x0 && x < r.x1) for (const side of [0, -2.9, 2.9]) add(x + side, z, 'rock')
    }
    return out
  })
}
