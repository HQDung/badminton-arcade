// The old jungle, map 11: every third zombie climbs down the great tree that reaches over its way, past whoever stands
// further out. The tree is lit for a while before. In its last level it is night, and one carries the lanterns about.
import { lanternSpots, laterMaps } from '../../../otherMaps.ts'
import { ways } from '../../../otherSide.ts'
import type { Guard } from './guard'

/** Seconds a tree is lit before somebody climbs down it. */
export const treeWarn = 5
export const climbsDown = (g: Guard, nth: number) => g.level.map === 11 && !g.level.free && nth % 3 === 2 && perchLeg(g.order[nth]) !== undefined
export const perchLeg = (way: number) => laterMaps[11].perches[way]
export const perchOf = (way: number) => ways[way][perchLeg(way)]
/** Seconds until somebody climbs down the tree of a way, or -1 while that is not soon. Runs every frame. */
export function treeLit(g: Guard, way: number): number {
  if (g.level.map !== 11 || g.level.free || g.phase !== 'wave') return -1
  let left = g.wait
  for (let n = g.sent; n < g.kinds.length && left <= treeWarn; left += g.gaps[++n] ?? Infinity) if (climbsDown(g, n) && g.order[n] === way) return Math.max(0, left)
  return -1
}

/** Metres a lantern lights round it, and how near one stands to take it. */
export const lanternLight = 9
const lanternReach = 1.5
export const newLanterns = (night: boolean | undefined) => night ? lanternSpots.map(({ x, z }) => ({ x, z })) : []
/** Whether somebody carries it. Runs every frame. */
export function carried(g: Guard, lantern: number): boolean {
  for (let i = 0; i < g.people.length; i++) if (g.people[i].bearing === lantern) return true
  return false
}
/** The lantern at hand, or -1. Runs every frame. */
export function lanternNear(g: Guard): number {
  if (g.bearing >= 0) return -1
  for (let i = 0; i < g.lanterns.length; i++) if (!carried(g, i) && (g.lanterns[i].x - g.me.x) * (g.lanterns[i].x - g.me.x) + (g.lanterns[i].z - g.me.z) * (g.lanterns[i].z - g.me.z) < lanternReach * lanternReach) return i
  return -1
}
export function takeLantern(g: Guard): boolean {
  const i = g.carrying || g.me.down ? -1 : lanternNear(g)
  if (i < 0) return false
  g.bearing = i
  return true
}
/** Down where one stands. */
export function setLantern(g: Guard): boolean {
  if (g.bearing < 0) return false
  g.bearing = -1
  return true
}
