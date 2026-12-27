import { expect, it } from 'vitest'
import { makeFishingRun, pondRun } from '../gameplay/fishing'
import {
  aimHoldActive, aimHoldEligible, beginAimHold, castFishing, releaseAimHold, stepFishing,
} from '../gameplay/fishing.hot'
import { cancelFishingHold } from '../gameplay/fishingInput'
import { gear, rodIndex, rodProgress } from '../gameplay/fishingRods'
import { createFishingStore } from '../save/fishingSave'

const unlockedAll = { motor: true, album: 31 }

it('F holds aim up to 1000 ms, auto casts once and locks the angle', () => {
  const run = pondRun(7, unlockedAll, 7, gear(25, 8))
  run.started = false
  expect(aimHoldEligible(run)).toBe(true)
  expect(beginAimHold(run)).toBe(true)
  expect(aimHoldActive(run)).toBe(true)
  expect(run.started).toBe(true)
  expect(run.phase).toBe('aim')
  const locked = run.angle
  run.angle = locked + 0.6
  stepFishing(run, 990)
  expect(run.phase).toBe('aim')
  expect(run.holdAt).toBeDefined()
  expect(run.angle).toBeCloseTo(locked, 9)
  expect(run.castAt).toBe(-Infinity)
  stepFishing(run, 10)
  expect(run.holdAt).toBeUndefined()
  expect(run.phase).toBe('cast')
  expect(run.castAt).toBeGreaterThan(-Infinity)
  const castAt = run.castAt
  stepFishing(run, 500)
  expect(releaseAimHold(run)).toBe(false)
  expect(run.castAt).toBe(castAt)
})

it('F releases early on human let-go and cancels on blur without casting or spending charges', () => {
  const run = pondRun(7, unlockedAll, 7, gear(25, 8))
  expect(beginAimHold(run)).toBe(true)
  stepFishing(run, 50)
  const locked = run.angle
  expect(releaseAimHold(run)).toBe(true)
  expect(run.phase).toBe('cast')
  expect(run.angle).toBeCloseTo(locked, 9)
  expect(run.castAt).toBe(run.motion)

  const cancelled = pondRun(11, unlockedAll, 17, gear(25, 8))
  cancelled.voyage!.charges = 1
  cancelled.magnetCasts = 1
  expect(beginAimHold(cancelled)).toBe(true)
  stepFishing(cancelled, 300)
  cancelFishingHold(cancelled)
  expect(cancelled.phase).toBe('aim')
  expect(cancelled.holdAt).toBeUndefined()
  expect(cancelled.castAt).toBe(-Infinity)
  expect(cancelled.voyage!.charges).toBe(1)
  expect(cancelled.magnetCasts).toBe(1)
  expect(cancelled.magnet).toBe(false)

  const instant = pondRun(7, unlockedAll, 7, gear(25, 8))
  expect(beginAimHold(instant)).toBe(true)
  expect(releaseAimHold(instant)).toBe(true)
  expect(instant.phase).toBe('cast')
})

it('F spends charges and magnet only at the real cast and keeps boss, practice, rehook and Free Fishing unchanged', () => {
  const run = pondRun(11, unlockedAll, 17, gear(25, 8))
  run.voyage!.charges = 1
  run.magnetCasts = 1
  expect(beginAimHold(run)).toBe(true)
  stepFishing(run, 400)
  expect(run.voyage!.charges).toBe(1)
  expect(run.magnetCasts).toBe(1)
  expect(releaseAimHold(run)).toBe(true)
  expect(run.voyage!.charges).toBe(0)
  expect(run.magnetCasts).toBe(0)
  expect(run.magnet).toBe(true)

  const boss = pondRun(11, unlockedAll, 4, gear(25, 8))
  expect(aimHoldEligible(boss)).toBe(false)
  expect(beginAimHold(boss)).toBe(false)
  const practice = pondRun(11, unlockedAll, 7, gear(25, 8))
  practice.practice = true
  expect(beginAimHold(practice)).toBe(false)
  const rehook = pondRun(11, unlockedAll, 20, gear(25, 8))
  rehook.voyage!.rehookUntil = rehook.motion + 1000
  expect(beginAimHold(rehook)).toBe(false)
  const rescue = pondRun(11, unlockedAll, 7, gear(25, 8))
  rescue.phase = 'rescue'
  expect(beginAimHold(rescue)).toBe(false)
  const otherRod = pondRun(11, unlockedAll, 7, gear(25, 0))
  expect(aimHoldEligible(otherRod)).toBe(false)
  expect(beginAimHold(otherRod)).toBe(false)
  const free = makeFishingRun(7, unlockedAll, 'sea', 'bamboo')
  expect(aimHoldEligible(free)).toBe(false)
  expect(beginAimHold(free)).toBe(false)
  expect(castFishing(free)).toBe(true)
})

it('keeps old rodSkin 6 and 7 saves valid and unlocks Hover Carpet at milestone 22', async () => {
  expect(rodIndex(6, 25)).toBe(6)
  expect(rodIndex(7, 25)).toBe(7)
  expect(rodIndex(8, 21)).toBe(0)
  expect(rodIndex(8, 22)).toBe(8)
  expect(rodIndex(9, 30)).toBe(0)
  const store = createFishingStore()
  await store.init({
    load: async () => JSON.stringify({ version: 2, fishing: { pond: Array(120).fill(3), rodProgress: 30, rodSkin: 6 } }),
    save: async () => {},
  })
  expect(store.read().rodSkin).toBe(6)
  expect(rodProgress(Array(120).fill(3))).toBe(30)
})
