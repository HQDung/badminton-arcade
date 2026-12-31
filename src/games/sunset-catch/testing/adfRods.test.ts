import { expect, it } from 'vitest'
import { makeFishingRun, pondRun } from '../gameplay/fishing'
import { aimHoldEligible, beginAimHold, castFishing } from '../gameplay/fishing.hot'
import { gear, rodIndex, rodProgress } from '../gameplay/fishingRods'
import { createFishingStore } from '../save/fishingSave'

const unlockedAll = { motor: true, album: 31 }

it('disables Hover Carpet aim hold for all rods and modes', () => {
  const migrated = pondRun(7, unlockedAll, 7, gear(25, 8))
  expect(migrated.gear?.rodId).toBe(0)
  expect(aimHoldEligible(migrated)).toBe(false)
  expect(beginAimHold(migrated)).toBe(false)

  const bamboo = pondRun(11, unlockedAll, 7, gear(25, 0))
  expect(aimHoldEligible(bamboo)).toBe(false)
  expect(beginAimHold(bamboo)).toBe(false)

  const free = makeFishingRun(7, unlockedAll, 'sea', 'bamboo')
  expect(aimHoldEligible(free)).toBe(false)
  expect(beginAimHold(free)).toBe(false)
  expect(castFishing(free)).toBe(true)
})

it('migrates old rodSkin 8 saves to Bamboo Classic (0) and preserves progress and endlessBest', async () => {
  expect(rodIndex(6, 25)).toBe(6)
  expect(rodIndex(7, 25)).toBe(7)
  expect(rodIndex(8, 21)).toBe(0)
  expect(rodIndex(8, 22)).toBe(0)
  expect(rodIndex(8, 30)).toBe(0)
  expect(rodIndex(9, 30)).toBe(0)

  const pond = Array(120).fill(3)
  const store = createFishingStore()
  await store.init({
    load: async () => JSON.stringify({
      version: 2,
      fishing: {
        pond,
        rodProgress: 30,
        rodSkin: 8,
        best: 420,
        endlessBest: {
          personal: { score: 1500, wave: 4, bosses: 1, weekCode: 'EA1-2026W52', rodId: 8 },
          weekly: [{ score: 1500, wave: 4, bosses: 1, weekCode: 'EA1-2026W52', rodId: 8 }],
        },
      },
    }),
    save: async () => {},
  })
  const saved = store.read()
  expect(saved.rodSkin).toBe(0)
  expect(saved.rodProgress).toBe(30)
  expect(saved.best).toBe(420)
  expect(saved.pond).toEqual(pond)
  expect(saved.endlessBest?.personal).toEqual({ score: 1500, wave: 4, bosses: 1, weekCode: 'EA1-2026W52', rodId: 0 })
  expect(saved.endlessBest?.weekly).toEqual([{ score: 1500, wave: 4, bosses: 1, weekCode: 'EA1-2026W52', rodId: 0 }])
  expect(rodProgress(pond)).toBe(30)
})
