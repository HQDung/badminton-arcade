import { expect, it } from 'vitest'
import { activeCoasts, areaSize, areas, canPlay, coastRarity, nextAdventure, rewardStages, route, stageNumber, stages, visibleStars } from './adventure'
import { nextRod, gear, rodProgress } from './fishingRods'
import { createFishingStore } from './fishingSave'

it('has 12 seven-stop areas and every rehook encounter', () => {
  expect(areas).toHaveLength(12)
  expect(route).toHaveLength(84)
  expect(new Set(route).size).toBe(84)
  stages.forEach((level,i) => expect(!!level.boss).toBe((i+1)%areaSize === 0))
  expect(route.filter((_,i) => stages[i].boss && stages[i].coast?.rehook)).toEqual([20,48,56,68,76,92,100])
  expect(rewardStages.map(stageNumber)).toEqual([3,7,10,14,17,21,24,28,31,35,38,42,45,49,52,56,59,63,66,70,73,77,80,84])
})

it('unlocks rods by distinct milestones while advancing through the route', () => {
  const pond = Array(100).fill(0)
  for (const stage of route) {
    expect(nextAdventure(pond)).toBe(stage)
    expect(canPlay(pond, stage)).toBe(true)
    pond[stage - 1] = 3
    const count = rodProgress(pond)
    expect(gear(count, 1).rodId).toBe(Number(stageNumber(stage) >= 3))
    expect(gear(count, 5).rodId).toBe(stageNumber(stage) >= 52 ? 5 : 0)
  }
  expect(visibleStars(pond).reduce((a,b) => a+b)).toBe(252)
})

it('backs up v1 and preserves archived stars', async () => {
  const pond = Array(100).fill(0)
  pond[7] = 3
  pond[2] = 2
  pond[11] = 1
  let raw = JSON.stringify({ version: 1, fishing: { pond } })
  const adapter = { load: async () => raw, save: async (s: string) => { raw = s } }
  const store = createFishingStore()
  await store.init(adapter)
  store.update({ best: 42 })
  await store.flush()
  expect(JSON.parse(raw).version).toBe(2)
  const next = createFishingStore()
  await next.init(adapter)
  expect(next.read()).toEqual(store.read())
  expect(next.read().legacyAdventure?.pond).toEqual(pond)
  expect(canPlay(pond,12)).toBe(true)
})

it('preserves completed and archived stages through repeated cloud and local upgrades', async () => {
  const pond = Array(100).fill(3)
  let raw = JSON.stringify({ version: 1, fishing: { pond } })
  const adapter = { load: async () => raw, save: async (s: string) => { raw = s } }
  for (let i = 0; i < 2; i++) {
    const store = createFishingStore()
    await store.init(adapter)
    const save = store.read()
    expect(visibleStars(save.pond!)).toEqual(Array(84).fill(3))
    expect(save.pond).toEqual(pond)
    expect(gear(save.rodProgress!, 5).rodId).toBe(5)
    store.update({ best: i + 1 })
    await store.flush()
  }
})

it('shows route numbers, including old unlock floors, and only reachable coasts', () => {
  expect(nextRod([], 0)).toContain('Stage 3')
  expect(nextRod([], 1)).toContain('Stage 17')
  expect(nextRod([], 15)).toContain('All Adventure styles')
  expect(new Set(activeCoasts.map(id => stages[stageNumber(id) - 1].coast!.species)).size).toBe(20)
  const rarities = activeCoasts.map(id => coastRarity(id))
  expect(rarities).toHaveLength(20)
  expect(new Set(rarities)).toEqual(new Set(['Common', 'Rare', 'Legendary']))
  expect(coastRarity(activeCoasts[0])).toBe('Common')
  expect(coastRarity(activeCoasts[8])).toBe('Rare')
  expect(coastRarity(activeCoasts[16])).toBe('Legendary')
})
