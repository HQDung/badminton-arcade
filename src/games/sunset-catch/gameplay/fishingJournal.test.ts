import { expect, it } from 'vitest'
import { makeFishingRun } from './fishing'
import { fishLanded, finishTrip, localDay, objectives, readJournal, spots } from './fishingJournal'
import { createFishingStore } from '../save/fishingSave'

it('keeps route records separate and adds catches across completed trips', () => {
  const run = makeFishingRun(42, undefined, 'pond')
  run.count.minnow = 1
  run.count.whale = 1
  run.count.boot = 2
  const first = finishTrip(readJournal(), run, 20)
  const second = finishTrip(first, run, 20)
  expect(first.counts.minnow).toBe(1)
  expect(second.counts.minnow).toBe(2)
  expect(second.daily[0]).toBe(2)
  expect(second.marks.slice(0, 3)).toEqual([1, 1, 0])
  expect(spots.flatMap(spot => objectives(second, 20, spot))).toHaveLength(12)
})

it('awards one medal a day and restores progress through the save adapter', async () => {
  const run = makeFishingRun(12)
  run.count.minnow = 6
  run.count.puffer = 2
  run.bestCombo = 5
  run.score = 1200
  const day = localDay(new Date(2026, 11, 31, 23, 59))
  expect(localDay(new Date(2027, 0, 1))).toBe(day + 1)
  const first = finishTrip(readJournal(), run, day)
  const journal = finishTrip(first, run, day)
  expect(journal.medals).toBe(1)
  expect(objectives(journal, day + 1).every(task => !task.done)).toBe(true)
  expect(objectives(journal, day + 1, 'sea').every(task => task.done)).toBe(true)
  let saved = ''
  const adapter = { load: async () => saved || null, save: async (value: string) => { saved = value } }
  const store = createFishingStore()
  await store.init(adapter)
  store.update({ journal })
  await store.flush()
  const restored = createFishingStore()
  await restored.init(adapter)
  expect(restored.read().journal).toEqual(journal)
  expect(finishTrip(journal, run, day + 1).medals).toBe(2)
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
