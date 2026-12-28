// Where everything on the level map lies, in points of a picture 390 wide. The picture itself
// (scripts/level-map) is drawn from these numbers, so the levels always lie on its path.
import type { FriendId } from '../../../friends'

type Spot = readonly [number, number]
export const wide = 390
/** The maps from the bottom up, each with a few of the friends its chặng brings, one beside a level. */
export const levelMaps: readonly { levels: readonly number[]; friends: readonly FriendId[]; low: number; high: number }[] = [
  { levels: [1, 2, 3], friends: ['plant:duaHau', 'plant:chuoi', 'plant:sen'], low: 165, high: 95 },
  { levels: [4, 5, 6, 7, 8], friends: ['plant:ot', 'plant:chomChom', 'animal:trau', 'animal:cay', 'ghost:nhai'], low: 120, high: 70 },
  { levels: [9, 10, 11, 12], friends: ['plant:lau', 'plant:duoc', 'animal:hama', 'ghost:do'], low: 120, high: 75 },
  { levels: [13, 14, 15, 16], friends: ['plant:nam', 'animal:tete', 'ghost:den', 'ghost:chuong'], low: 130, high: 80 },
  { levels: [17, 18, 19, 20], friends: ['plant:acacia', 'animal:voi', 'animal:vang', 'ghost:luoi'], low: 125, high: 90 },
  { levels: [21, 22, 23], friends: ['plant:hoa', 'animal:cong', 'ghost:dinh'], low: 130, high: 95 },
  { levels: [24, 25, 26], friends: ['plant:sauRieng', 'animal:huou', 'ghost:em'], low: 120, high: 90 },
  { levels: [27, 28, 29], friends: ['plant:dua', 'animal:casau', 'ghost:non'], low: 120, high: 90 },
  { levels: [30, 31, 32], friends: ['plant:xrong', 'animal:lacda', 'ghost:chui'], low: 120, high: 190 },
]
const step = 116
export const high = levelMaps.reduce((sum, map) => sum + map.low + map.high + (map.levels.length - 1) * step, 0)
/** Top and foot of every map. */
export const bands: Spot[] = []
/** The middle of every level, by its number. */
export const spots: Spot[] = []
let y = high
for (const map of levelMaps) {
  const foot = y
  y -= map.low
  map.levels.forEach((level, i) => {
    if (i) y -= step
    spots[level] = [Math.round(195 + Math.sin(level * 1.12 + 0.4) * 82), y]
  })
  y -= map.high
  bands.push([y, foot])
}

export const mapOf = (level: number): number => levelMaps.findIndex((map) => map.levels.includes(level))
/** The bend from a level to the next: two ends and what pulls between them. */
export function bend(level: number): [Spot, Spot, Spot, Spot] {
  const [ax, ay] = spots[level], [bx, by] = spots[level + 1], pull = (ay - by) / 2
  return [[ax, ay], [ax, ay - pull], [bx, by + pull], [bx, by]]
}
export function along(level: number, t: number): [number, number] {
  const u = 1 - t, share = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t], points = bend(level)
  const sum = (axis: 0 | 1) => points.reduce((all, point, i) => all + point[axis] * share[i], 0)
  return [sum(0), sum(1)]
}

/** How many maps lie clear: a map opens with its first level, once that level has been built. */
export const openMaps = (stars: readonly number[], built: number): number =>
  levelMaps.filter(({ levels: [first] }) => first <= built && (first === 1 || (stars[first - 2] ?? 0) > 0)).length
/** The level whose way on is drawn now: only the first time it is held, and only if there is somewhere to go. */
export const walkOn = (stars: readonly number[], level: number, built: number): number | null =>
  stars[level - 1] || level >= built ? null : level
