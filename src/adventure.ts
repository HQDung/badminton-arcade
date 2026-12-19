import { pondStages, regions, regionSize } from './pond.hot'

// Legacy 84-stage route ordering kept solely for backwards-compatible migration of v1 / pre-2B saves.
const legacyChapters = [
  [1, 5, 4], [9, 13, 12], [17, 21, 20], [25, 29, 32],
  [33, 37, 40], [41, 45, 48], [49, 53, 56], [57, 61, 64],
  [65, 69, 68], [73, 77, 76], [81, 85, 92], [89, 97, 100],
] as const
export const legacyRoute84 = legacyChapters.flatMap(([a, b, boss]) => [a, a + 1, a + 2, b, b + 1, b + 2, boss])
const legacyRouteSet = new Set(legacyRoute84)
const legacyHiddenSet = new Set(
  Array.from({ length: 100 }, (_, i) => i + 1).filter(id => !legacyRouteSet.has(id)),
)
const legacyDeferredBossSet = new Set([4, 12, 20, 68])

export const areaSize = 8
export const route = Array.from({ length: pondStages.length }, (_, i) => i + 1)
export const stages = pondStages
export const totalBosses = stages.filter(stage => stage.boss).length

export const areas = Array.from({ length: Math.ceil(route.length / areaSize) }, (_, i) => {
  const start = i * areaSize + 1
  const count = Math.min(areaSize, route.length - i * areaSize)
  const first = regions[i * 2]
  const second = count > regionSize ? regions[i * 2 + 1] : undefined
  return {
    name: second ? `${first.name} → ${second.name}` : first.name,
    spot: first.spot,
    start,
    count,
  }
})

export function stageRegionName(id: number) {
  const level = pondStages[id - 1]
  if (level?.coast) return level.coast.name
  return regions[Math.floor((id - 1) / regionSize)]?.name ?? ''
}

export const stageNumber = (id: number) => (Number.isInteger(id) && id >= 1 && id <= route.length ? id : 0)
export const areaOf = (id: number) => {
  const n = stageNumber(id)
  return n > 0 ? Math.floor((n - 1) / areaSize) : -1
}

// Each Boss is one rod milestone (30 milestones across 120 stages).
export const rewardStages = route.filter(id => Boolean(pondStages[id - 1]?.boss))
export const activeCoasts = route.filter(id => id > 16 && id % regionSize === 1)
export type CoastRarity = 'Common' | 'Rare' | 'Legendary'

// Tiered by progression across the active coastal stages (Common / Rare / Legendary).
export function coastRarity(id: number): CoastRarity {
  const index = activeCoasts.indexOf(id)
  if (index >= 16) return 'Legendary'
  if (index >= 8) return 'Rare'
  return 'Common'
}

export const visibleStars = (pond: readonly number[]) => route.map(id => pond[id - 1] ?? 0)

function isLegacySkippedGap(pond: readonly number[], id: number, legacyPond?: readonly number[]) {
  if (legacyHiddenSet.has(id)) {
    for (let k = id + 1; k <= Math.min(route.length, id + 4); k++) {
      if ((pond[k - 1] ?? 0) > 0) return true
    }
    return false
  }
  if (legacyDeferredBossSet.has(id)) {
    for (let k = id + 1; k <= Math.min(route.length, id + 3); k++) {
      if ((pond[k - 1] ?? 0) > 0) return true
    }
    if (legacyPond && (legacyPond[id - 2] ?? 0) > 0 && !(pond[id - 1] ?? 0)) return true
  }
  return false
}

export function canPlay(pond: readonly number[], id: number, legacyPond?: readonly number[]) {
  const i = route.indexOf(id)
  if (i < 0) return false
  if (i === 0 || !!pond[id - 1] || !!pond[route[i - 1] - 1]) return true
  const oldIdx = legacyRoute84.indexOf(id)
  if (oldIdx > 0 && pond[legacyRoute84[oldIdx - 1] - 1]) {
    if (legacyPond && legacyPond[legacyRoute84[oldIdx - 1] - 1]) return true
    if (pond.some((stars, idx) => idx + 1 > id && stars > 0)) return true
  }
  return false
}

export function bonusStages(pond: readonly number[], legacyPond?: readonly number[]) {
  return route.filter(id => !(pond[id - 1] ?? 0) && isLegacySkippedGap(pond, id, legacyPond) && canPlay(pond, id, legacyPond))
}

export function nextAdventure(pond: readonly number[], legacyPond?: readonly number[]) {
  for (const id of route) {
    if (!pond[id - 1] && !isLegacySkippedGap(pond, id, legacyPond)) {
      return id
    }
  }
  for (const count of [1, 2]) {
    const i = route.findIndex(id => pond[id - 1] === count)
    if (i >= 0) return route[i]
  }
  return route[route.length - 1]
}
