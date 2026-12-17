import { pondStages, regions, regionSize } from './pond.hot'

// Source IDs stay stable for saves, fish behaviour, artwork and boss timing.
const chapters = [
  [1, 5, 4], [9, 13, 12], [17, 21, 20], [25, 29, 32],
  [33, 37, 40], [41, 45, 48], [49, 53, 56], [57, 61, 64],
  [65, 69, 68], [73, 77, 76], [81, 85, 92], [89, 97, 100],
]
export const areaSize = 7
export const areas = chapters.map(([, , boss]) => regions[boss / regionSize - 1])
export const route = chapters.flatMap(([a, b, boss]) => [a,a+1,a+2,b,b+1,b+2,boss])
export const stages = route.map(id => pondStages[id - 1])
export const stageNumber = (id: number) => route.indexOf(id) + 1
export const areaOf = (id: number) => Math.floor(route.indexOf(id) / areaSize)
export const rewardStages = chapters.flatMap(([a,,boss]) => [a + 2, boss])
export const activeCoasts = route.filter(id => id > 16 && id % regionSize === 1)
export type CoastRarity = 'Common' | 'Rare' | 'Legendary'
// Tiered by route progression across the 20 coastal stages (matches Arcade's 3 tiers).
export function coastRarity(id: number): CoastRarity {
  const index = activeCoasts.indexOf(id)
  if (index >= 16) return 'Legendary'
  if (index >= 8) return 'Rare'
  return 'Common'
}
export const visibleStars = (pond: readonly number[]) => route.map(id => pond[id - 1] ?? 0)
export function canPlay(pond: readonly number[], id: number) {
  const i = route.indexOf(id)
  return i >= 0 && (i === 0 || !!pond[id - 1] || !!pond[route[i - 1] - 1])
}
export function nextAdventure(pond: readonly number[]) {
  const stars = visibleStars(pond)
  for (const count of [0,1,2]) {
    const i = stars.indexOf(count)
    if (i >= 0) return route[i]
  }
  return route[route.length - 1]
}
