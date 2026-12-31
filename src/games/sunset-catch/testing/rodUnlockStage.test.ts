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

it('keeps Pirate Cannon (#6) at 20 and Seagull Squadron (#7) at 25 with Hover Carpet removed', () => {
  expect(rods).toHaveLength(8)
  expect(rodCells[6]).toBe(25)
  expect(rodCells[7]).toBe(26)
  expect(rodRequirements[6]).toBe(20)
  expect(rodRequirements[7]).toBe(25)
  expect(gear(19, 6).rodId).toBe(0)
  expect(gear(20, 6).rodId).toBe(6)
  expect(gear(24, 7).rodId).toBe(0)
  expect(gear(25, 7).rodId).toBe(7)
  expect(gear(25, 8).rodId).toBe(0)
  expect(nextRod([], 15)).toContain('Pirate Cannon · 15/20')
  expect(nextRod([], 19)).toContain('Pirate Cannon · 19/20')
  expect(nextRod([], 20)).toContain('Seagull Squadron · 20/25')
  expect(nextRod([], 22)).toContain('Seagull Squadron · 22/25')
  expect(rodPassiveInfo(6, 'vi').name).toBe('Pirate Cannon')
  expect(rodPassiveInfo(6, 'vi').short).toBe('Pháo')
  expect(rodPassiveInfo(7, 'vi').short).toBe('Hải âu')
})
