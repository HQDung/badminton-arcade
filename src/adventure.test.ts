import { expect, it } from 'vitest'
import { areaSize, areas, canPlay, nextAdventure, rewardStages, route, stageNumber, stages, visibleStars } from './adventure'
import { autoEquip, awardCharm, gear, type Loadout } from './fishingCharms'
import { createFishingStore } from './fishingSave'

it('has 12 seven-stop areas and every rehook encounter', () => {
  expect(areas).toHaveLength(12)
  expect(route).toHaveLength(84)
  expect(new Set(route).size).toBe(84)
  stages.forEach((level,i) => expect(!!level.boss).toBe((i+1)%areaSize === 0))
  expect(route.filter((_,i) => stages[i].boss && stages[i].coast?.rehook)).toEqual([20,48,56,68,76,92,100])
  expect(rewardStages.map(stageNumber)).toEqual([3,7,10,14,17,21,24,28,31,35,38,42,45,49,52,56,59,63,66,70,73,77,80,84,84])
})

it('unlocks slots at 3, 10 and 21 and both final rewards exactly once', () => {
  let pond = Array(100).fill(0)
  let ids: Loadout = []
  for (const stage of route) {
    const n = stageNumber(stage)
    expect(nextAdventure(pond)).toBe(stage)
    expect(canPlay(pond, stage)).toBe(true)
    const result = awardCharm(pond, ids, stage, 3)
    ids = result.adventureLoadout
    pond = result.pond
    expect(ids.length).toBe([3,10,21].filter(i => i <= n).length)
    if (n === 84) {
      expect(result.prizes).toEqual([24,25])
      expect(gear(result.ranks).rod).toBe('Legendary Rod')
      expect(awardCharm(pond,ids,stage,3).prizes).toEqual([])
    }
  }
  expect(visibleStars(pond).reduce((a,b) => a+b)).toBe(252)
})

it('backs up v1, restores archived gold, grants new rewards and preserves intentional gaps', async () => {
  const pond = Array(100).fill(0)
  pond[7] = 3
  pond[2] = 2
  pond[11] = 1
  let raw = JSON.stringify({ version: 1, fishing: { pond, adventureLoadout: [2,null] } })
  const adapter = { load: async () => raw, save: async (s: string) => { raw = s } }
  const store = createFishingStore()
  await store.init(adapter)
  expect(store.read().ranks?.slice(0,3)).toEqual([2,3,1])
  expect(store.read().adventureLoadout).toEqual([2,null])
  store.update({ best: 42 })
  await store.flush()
  expect(JSON.parse(raw).version).toBe(2)
  const next = createFishingStore()
  await next.init(adapter)
  expect(next.read()).toEqual(store.read())
  expect(next.read().legacyAdventure?.pond).toEqual(pond)
  expect(canPlay(pond,12)).toBe(true)
})

it('auto equips relevant pairs without mutating the loadout', () => {
  const kit = gear([1,1,1],[1,2])
  expect(autoEquip(kit,20)).toEqual([1,3])
  expect(autoEquip(kit,19)).toEqual([1,2])
  expect(kit.ids).toEqual([1,2])
  const all = gear(Array(25).fill(1))
  expect(autoEquip(all,100)).toEqual(expect.arrayContaining([14,23]))
  expect(autoEquip(all,19)).toContain(8)
})

it('preserves completed and archived stages through repeated cloud and local upgrades', async () => {
  const pond = Array(100).fill(3)
  let raw = JSON.stringify({ version: 1, fishing: { pond, adventureLoadout: [25, null, 23] } })
  const adapter = { load: async () => raw, save: async (s: string) => { raw = s } }
  for (let i = 0; i < 2; i++) {
    const store = createFishingStore()
    await store.init(adapter)
    const save = store.read()
    expect(visibleStars(save.pond!)).toEqual(Array(84).fill(3))
    expect(save.pond).toEqual(pond)
    expect(save.ranks).toEqual(Array(25).fill(3))
    expect(save.adventureLoadout).toEqual([25,null,23])
    store.update({ best: i + 1 })
    await store.flush()
  }
})
