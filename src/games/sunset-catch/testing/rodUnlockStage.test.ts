import { expect, it } from 'vitest'
import { gear, nextRod, rodCells, rodPassiveInfo, rodRequirements, rodUnlockStage, rods } from '../gameplay/fishingRods'
import { rewardStages } from '../modes/pond/adventure'

it('uses actual remaining rewards before, at and after every unlock', () => {
  for (let skin = 1; skin < rodRequirements.length; skin++) {
    const n = rodRequirements[skin]
    expect(rodUnlockStage([], 0, skin)).toBe(rewardStages[n - 1])
    expect(rodUnlockStage([], n - 1, skin)).toBe(rewardStages[0])
    expect(rodUnlockStage([], n, skin)).toBe(0)
    expect(rodUnlockStage([], n + 1, skin)).toBe(0)
    const badges: number[] = []; badges[rewardStages[0] - 1] = 1
    expect(rodUnlockStage(badges, n - 1, skin)).toBe(rewardStages[1])
  }
})

it('opens Hover Carpet (#8) at 22 while keeping Pirate Cannon (#6) at 20 and Seagull Squadron (#7) at 25', () => {
  expect(rods).toHaveLength(9)
  expect(rodCells[6]).toBe(25)
  expect(rodCells[7]).toBe(26)
  expect(rodCells[8]).toBe(39)
  expect(rodRequirements[6]).toBe(20)
  expect(rodRequirements[7]).toBe(25)
  expect(rodRequirements[8]).toBe(22)
  expect(gear(19, 6).rodId).toBe(0)
  expect(gear(20, 6).rodId).toBe(6)
  expect(gear(24, 7).rodId).toBe(0)
  expect(gear(25, 7).rodId).toBe(7)
  expect(gear(21, 8).rodId).toBe(0)
  expect(gear(22, 8).rodId).toBe(8)
  expect(nextRod([], 15)).toContain('Pirate Cannon · 15/20')
  expect(nextRod([], 19)).toContain('Pirate Cannon · 19/20')
  expect(nextRod([], 20)).toContain('Hover Carpet · 20/22')
  expect(nextRod([], 21)).toContain('Hover Carpet · 21/22')
  expect(nextRod([], 22)).toContain('Seagull Squadron · 22/25')
  expect(rodPassiveInfo(6, 'vi').name).toBe('Pirate Cannon')
  expect(rodPassiveInfo(6, 'vi').short).toBe('Pháo')
  expect(rodPassiveInfo(7, 'vi').short).toBe('Hải âu')
  expect(rodPassiveInfo(8, 'vi').short).toBe('Thảm bay')
})
