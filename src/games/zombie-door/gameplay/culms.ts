// The tall bamboo of map 10: whoever stands beside one may bring it down across the way. It hits whoever is
// under it, lies there and slows whoever climbs over it, and stands again after the next rush.
// In the last level the storm brings it down, one after the other, on zombies and guardians alike, and it stays down.
import { culmLong, laterMaps } from '../../../otherMaps.ts'
import { shutNow } from '../../../otherSide.ts'
import type { Guard } from './guard'

export { culmLong }
export const culms = laterMaps[10].culms
/** Half the width of what it covers, seconds it takes to fall, what it does to a zombie, and how much of their speed whoever climbs over it keeps. */
export const culmWide = 1.3, culmFalls = 0.55, culmHurts = 4, culmStuns = 2.5, culmSlows = 0.45
/** How near one stands to bring one down. */
export const culmReach = 1.9
/** In the storm: seconds before the first one is lit, between two of them, and how long one is lit before it comes down. */
export const gustFirst = 7, gustEvery = 8, gustWarn = 5
/** One that stands. */
export const upright = -1

export const newCulms = (map: number): number[] => map === 10 ? culms.map(() => upright) : []
/** The order the storm takes them in: never two of one way running. */
export const gustOrder: readonly number[] = [1, 5, 7, 2, 4, 8, 0, 3, 6]

/** The one at hand that can be brought down, or -1. Runs every frame. */
export function culmNear(g: Guard): number {
  for (let i = 0; i < g.culms.length; i++) {
    const x = culms[i].x - g.me.x, z = culms[i].z - g.me.z
    if (culmStands(g, i) && x * x + z * z < culmReach * culmReach) return i
  }
  return -1
}
/** Whether one stands at a way that is open. */
export const culmStands = (g: Guard, i: number) => g.culms[i] === upright && !shutNow().includes(culms[i].way)

export function fell(g: Guard): boolean {
  const i = g.phase === 'wave' ? culmNear(g) : -1
  if (i < 0) return false
  g.culms[i] = 0
  return true
}
/** The one the storm is about to bring down, or -1. */
export function gustNext(g: Guard): number {
  if (!g.level.windy || g.phase !== 'wave') return -1
  const nth = Math.floor((g.blown - gustFirst) / gustEvery), into = g.blown - gustFirst - nth * gustEvery
  if (nth < 0 || nth >= gustOrder.length || into >= gustWarn) return -1
  return g.culms[gustOrder[nth]] === upright ? gustOrder[nth] : -1
}
/** Whether a point lies under one as it is down. */
export function underCulm(i: number, x: number, z: number): boolean {
  const { dx, dz } = culms[i], ax = x - culms[i].x, az = z - culms[i].z, on = ax * dx + az * dz
  return on > 0.2 && on < culmLong && Math.abs(ax * dz - az * dx) < culmWide
}
