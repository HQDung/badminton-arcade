export type PhoLevel = {
  id: number
  served: number
  satisfaction: number
  bonus: number
  arrivalMs: number
  patienceMs: number
}

export const phoLevels: readonly PhoLevel[] = [
  { id: 1, served: 5, satisfaction: 60, bonus: 50, arrivalMs: 34_000, patienceMs: 60_000 },
  { id: 2, served: 8, satisfaction: 70, bonus: 80, arrivalMs: 26_000, patienceMs: 55_000 },
  { id: 3, served: 10, satisfaction: 75, bonus: 120, arrivalMs: 21_000, patienceMs: 50_000 },
  { id: 4, served: 12, satisfaction: 80, bonus: 180, arrivalMs: 17_500, patienceMs: 46_000 },
  { id: 5, served: 15, satisfaction: 85, bonus: 250, arrivalMs: 13_500, patienceMs: 42_000 },
]

export function phoLevelUnlocked(id: number, stars: readonly number[]): boolean {
  return Number.isInteger(id) && id >= 1 && id <= phoLevels.length
    && phoLevels.slice(0, id - 1).every(({ id: previous }) => (stars[previous - 1] ?? 0) > 0)
}

export function phoLevelStars(level: PhoLevel, served: number, satisfaction: number): number {
  if (served < level.served || satisfaction < level.satisfaction) return 0
  return 1 + Number(served >= Math.ceil(level.served * 1.2)) + Number(satisfaction >= Math.min(98, level.satisfaction + 8))
}
