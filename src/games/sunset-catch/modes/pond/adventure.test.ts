import { expect, it } from 'vitest'
import { activeCoasts, areaSize, areas, bonusStages, canPlay, coastRarity, nextAdventure, rewardStages, route, stageNumber, stages, totalBosses, visibleStars } from './adventure'
import { nextRod, gear, rodProgress } from '../../gameplay/fishingRods'
import { createFishingStore, webStorage, youtubeStorage } from '../../save/fishingSave'

it('has 15 eight-stop chapters, 30 bosses, and every rehook encounter', () => {
  expect(areaSize).toBe(8)
  expect(areas).toHaveLength(15)
  expect(areas[14].count).toBe(8)
  expect(route).toHaveLength(120)
  expect(new Set(route).size).toBe(120)
  expect(totalBosses).toBe(30)
  stages.forEach((level, i) => expect(!!level.boss).toBe((i + 1) % 4 === 0))
  expect(route.filter((_, i) => stages[i].boss && stages[i].coast?.rehook)).toEqual([20, 48, 56, 68, 76, 92, 100, 112, 116, 120])
  expect(rewardStages).toEqual(Array.from({ length: 30 }, (_, i) => (i + 1) * 4))
})

it('unlocks rods by distinct boss milestones while advancing through the 120-stage route', () => {
  const pond = Array(120).fill(0)
  for (const stage of route) {
    expect(nextAdventure(pond)).toBe(stage)
    expect(canPlay(pond, stage)).toBe(true)
    pond[stage - 1] = 3
    const count = rodProgress(pond)
    expect(gear(count, 1).rodId).toBe(Number(stage >= 4))
    expect(gear(count, 5).rodId).toBe(stage >= 60 ? 5 : 0)
  }
  expect(visibleStars(pond).reduce((a, b) => a + b)).toBe(360)
})

it('backs up v1 and preserves archived stars', async () => {
  const pond = Array(120).fill(0)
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
  expect(canPlay(pond, 12)).toBe(true)
})

it('preserves completed stages through repeated cloud and local upgrades', async () => {
  const pond = Array(120).fill(3)
  let raw = JSON.stringify({ version: 1, fishing: { pond } })
  const adapter = { load: async () => raw, save: async (s: string) => { raw = s } }
  for (let i = 0; i < 2; i++) {
    const store = createFishingStore()
    await store.init(adapter)
    const save = store.read()
    expect(visibleStars(save.pond!)).toEqual(Array(120).fill(3))
    expect(save.pond).toEqual(pond)
    expect(gear(save.rodProgress!, 5).rodId).toBe(5)
    store.update({ best: i + 1 })
    await store.flush()
  }
})

it('shows route numbers, 26 active coasts including Phase 5A species, and never suggests Stage 0', () => {
  expect(nextRod([], 0)).toContain('Stage 4')
  expect(nextRod([], 1)).toContain('Stage 16')
  expect(nextRod([], 15)).toContain('Pirate Cannon · 15/20')
  expect(nextRod([], 19)).toContain('Pirate Cannon · 19/20')
  expect(nextRod([], 20)).toContain('Seagull Squadron · 20/25')
  expect(nextRod([], 24)).toContain('Seagull Squadron · 24/25')
  for (const count of [25, 30]) {
    expect(nextRod([], count)).toBe('All Adventure styles unlocked')
    expect(nextRod([], count)).not.toContain('Stage 0')
  }
  expect(nextRod(Array(120).fill(3), 10)).not.toContain('Stage 0')
  expect(new Set(activeCoasts.map(id => stages[stageNumber(id) - 1].coast!.species)).size).toBe(26)
  expect(activeCoasts.map(id => stages[stageNumber(id) - 1].coast!.species)).toContain('Glow Squid')
  expect(activeCoasts.map(id => stages[stageNumber(id) - 1].coast!.species)).toContain('Halo Grunt')
  const rarities = activeCoasts.map(id => coastRarity(id))
  expect(rarities).toHaveLength(26)
  expect(new Set(rarities)).toEqual(new Set(['Common', 'Rare', 'Legendary']))
  expect(coastRarity(activeCoasts[0])).toBe('Common')
  expect(coastRarity(activeCoasts[8])).toBe('Rare')
  expect(coastRarity(activeCoasts[16])).toBe('Legendary')
})

it('passes all 5 Phase 2B save migration & route continuity profiles idempotently on webStorage & youtubeStorage', async () => {
  // Profile 1: Fresh player starts at ID 1 and unlocks strictly 1..100.
  const fresh = Array(100).fill(0)
  expect(nextAdventure(fresh)).toBe(1)
  expect(canPlay(fresh, 1)).toBe(true)
  expect(canPlay(fresh, 2)).toBe(false)
  expect(canPlay(fresh, 4)).toBe(false)
  expect(canPlay(fresh, 8)).toBe(false)

  // Profile 2: Cleared IDs 1-3 on old 84-stage route -> continues at ID 5, ID 4 playable as bonus.
  const old1to3 = Array(100).fill(0)
  old1to3[0] = old1to3[1] = old1to3[2] = 3
  let cloudRaw = JSON.stringify({ version: 2, fishing: { pond: old1to3, rodProgress: 0 } })
  const cloudAdapter = youtubeStorage({
    loadData: async () => cloudRaw,
    saveData: async data => { cloudRaw = data },
  })
  const cloudStore1 = createFishingStore()
  await cloudStore1.init(cloudAdapter)
  cloudStore1.update({ best: 100 })
  await cloudStore1.flush()
  const cloudStore2 = createFishingStore()
  await cloudStore2.init(cloudAdapter)
  expect(cloudStore2.read()).toEqual(cloudStore1.read())
  const p2Save = cloudStore2.read()
  expect(canPlay(p2Save.pond!, 5, p2Save.legacyAdventure?.pond)).toBe(true)
  expect(canPlay(p2Save.pond!, 4, p2Save.legacyAdventure?.pond)).toBe(true)
  expect(nextAdventure(p2Save.pond!, p2Save.legacyAdventure?.pond)).toBe(5)

  // Profile 3: Completed 84-stage route (pond[99] > 0, 16 hidden IDs stay 0) -> stays at 100 with 16 bonus stages, never pushed to ID 8.
  const old84 = Array(100).fill(0)
  const hidden16 = new Set([8, 16, 24, 28, 36, 44, 52, 60, 72, 80, 84, 88, 93, 94, 95, 96])
  for (let id = 1; id <= 100; id++) if (!hidden16.has(id)) old84[id - 1] = 3
  const mem = new Map<string, string>()
  const origLs = globalThis.localStorage
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => mem.set(k, v) },
  })
  try {
    await webStorage.save(JSON.stringify({ version: 2, fishing: { pond: old84, rodProgress: 24, rodSkin: 5 } }))
    const webStore1 = createFishingStore()
    await webStore1.init(webStorage)
    webStore1.update({ best: 200 })
    await webStore1.flush()
    const webStore2 = createFishingStore()
    await webStore2.init(webStorage)
    expect(webStore2.read()).toEqual(webStore1.read())
    const p3 = webStore2.read()
    for (const h of hidden16) expect(p3.pond![h - 1]).toBe(0)
    expect(nextAdventure(p3.pond!, p3.legacyAdventure?.pond)).toBe(101)
    expect(bonusStages(p3.pond!, p3.legacyAdventure?.pond)).toHaveLength(13)
    expect(bonusStages(p3.pond!, p3.legacyAdventure?.pond)).toContain(8)
    for (let id = 101; id <= 120; id++) expect(p3.pond![id - 1] ?? 0).toBe(0)

    // Completed 100-stage profile upgrades idempotently to 120 and opens ID 101 immediately without gifting gap stars.
    const old100 = Array(100).fill(3)
    await webStorage.save(JSON.stringify({ version: 2, fishing: { pond: old100, rodProgress: 25, rodSkin: 5 } }))
    const web100a = createFishingStore()
    await web100a.init(webStorage)
    const web100b = createFishingStore()
    await web100b.init(webStorage)
    expect(web100b.read()).toEqual(web100a.read())
    expect(web100b.read().pond).toHaveLength(120)
    expect(web100b.read().pond!.slice(100)).toEqual(Array(20).fill(0))
    expect(nextAdventure(web100b.read().pond!, web100b.read().legacyAdventure?.pond)).toBe(101)
    expect(canPlay(web100b.read().pond!, 101, web100b.read().legacyAdventure?.pond)).toBe(true)
    expect(canPlay(web100b.read().pond!, 102, web100b.read().legacyAdventure?.pond)).toBe(false)
  } finally {
    Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: origLs })
  }

  // Profile 4: Archived stars + mid-chapter progress -> preserves stars, no duplicate rewards, resumes mid-chapter (not max ID).
  const archived = Array(100).fill(0)
  archived[0] = 3; archived[1] = 2; archived[2] = 1; archived[3] = 1; archived[15] = 3
  const p4Store = createFishingStore()
  await p4Store.init({ load: async () => JSON.stringify({ version: 2, fishing: { pond: archived } }), save: async () => {} })
  expect(p4Store.read().pond![15]).toBe(3)
  expect(p4Store.read().rodProgress).toBe(2)
  expect(nextAdventure(p4Store.read().pond!, p4Store.read().legacyAdventure?.pond)).toBe(5)

  // Profile 5: Rod progress 24 / 25 -> preserves gear & never emits Stage 0.
  for (const count of [24, 25]) {
    const p5Store = createFishingStore()
    await p5Store.init({ load: async () => JSON.stringify({ version: 2, fishing: { pond: old84, rodProgress: count, rodSkin: 5 } }), save: async () => {} })
    expect(p5Store.read().rodProgress).toBe(count)
    expect(gear(p5Store.read().rodProgress!, p5Store.read().rodSkin).rodId).toBe(5)
    const label = nextRod(p5Store.read().pond!, p5Store.read().rodProgress!)
    if (count < 25) expect(label).toContain(`Seagull Squadron · ${count}/25`)
    else expect(label).toBe('All Adventure styles unlocked')
  }
})
