import { rewardStages, stageNumber } from './adventure'

export const rods = ['Bamboo Classic', 'Big Crane', 'Grabby Hand', 'Frogzilla', 'Alien Abduction', 'Claw Machine'] as const
export const rodCells = [6, 7, 8, 9, 10, 11] as const
// Distinct adventure rewards, including bosses. Star upgrades never count twice.
export const rodRequirements = [0, 1, 5, 8, 12, 15] as const
export function rodIndex(value: unknown, count: number) {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0 && value < rods.length && count >= rodRequirements[value] ? value : 0
}

export function rodProgress(pond: readonly number[], legacyCount = 0) {
  return Math.max(legacyCount, rewardStages.filter(stage => pond[stage - 1]).length)
}

export function gear(count: number, skin = 0) {
  const rodId = rodIndex(skin, count)
  return { count, rodId, rod: rods[rodId], rodCell: rodCells[rodId] }
}
export type Gear = ReturnType<typeof gear>

export function nextRod(pond: readonly number[], count: number) {
  const i = rodRequirements.findIndex(n => n > count)
  if (i < 0) return 'All Adventure styles unlocked'
  const needed = rodRequirements[i]
  const target = rewardStages.filter(id => !pond[id - 1])[needed - 1 - rodProgress(pond)]
  return rods[i] + ' · ' + count + '/' + needed + ' reward stages · Stage ' + stageNumber(target)
}
