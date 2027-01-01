import { expect, it } from 'vitest'
import { makeFishingRun } from './fishing'
import { fishLanded, finishTrip, objectives, readJournal, spots } from './fishingJournal'
import { createFishingStore } from '../save/fishingSave'

it('keeps route records separate and adds catches across completed trips', () => {
  const run = makeFishingRun(42, undefined, 'pond')
  run.count.minnow = 1
  run.count.whale = 1
  run.count.boot = 2
  const first = finishTrip(readJournal(), run)
  const second = finishTrip(first, run)
  expect(first.counts.minnow).toBe(1)
  expect(second.counts.minnow).toBe(2)
  expect(second.marks.slice(0, 3)).toEqual([1, 1, 0])
  expect(spots.flatMap(spot => objectives(second, spot))).toHaveLength(12)
})

it('restores progress through the save adapter, and a save with daily tasks is read without them', async () => {
  const run = makeFishingRun(12)
  run.count.minnow = 6
  run.count.puffer = 2
  run.bestCombo = 5
  run.score = 1200
  const journal = finishTrip(readJournal(), run)
  expect(objectives(journal, 'sea').every(task => task.done)).toBe(true)
  let saved = ''
  const adapter = { load: async () => saved || null, save: async (value: string) => { saved = value } }
  const store = createFishingStore()
  await store.init(adapter)
  store.update({ journal })
  await store.flush()
  const restored = createFishingStore()
  await restored.init(adapter)
  expect(restored.read().journal).toEqual(journal)
  const old = { ...journal, day: 20000, daily: [1, 2, 3], medals: 4 }
  expect(readJournal(old)).toEqual(journal)
})

it('counts landed fish across combo breaks, excluding debris, bonuses and whale photos', () => {
  const run = makeFishingRun(42)
  Object.assign(run.count, { minnow: 1, whale: 1, shield: 1, boot: 2 })
  expect(fishLanded(run)).toBe(1)
  run.combo = 0
  run.count.gold++
  expect(fishLanded(run)).toBe(2)
  run.count.shark++
  expect(fishLanded(run)).toBe(3)
  expect(fishLanded(makeFishingRun(43))).toBe(0)
})
