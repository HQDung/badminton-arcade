type Range = readonly [number, number]

type PhoLevelRules = {
  id: number
  bonus: number
  spawnMs: Range
  patienceMs: number
  foodPatienceMs: number
  modifierChance: number
  group: Range
  impatienceLimit?: number
}

export type PhoLevel = PhoLevelRules & (
  | { mode: 'target'; target: number; durationMs: null }
  | { mode: 'timed'; target: number; durationMs: number }
  | { mode: 'rush'; thresholds: readonly [number, number, number]; durationMs: number }
)

export const phoLevels: readonly PhoLevel[] = [
  { id: 1, mode: 'target', target: 5, durationMs: null, spawnMs: [10_000, 12_000], patienceMs: 90_000, foodPatienceMs: 40_000, modifierChance: 0, group: [1, 1], bonus: 50 },
  { id: 2, mode: 'target', target: 8, durationMs: null, spawnMs: [9_000, 11_000], patienceMs: 80_000, foodPatienceMs: 40_000, modifierChance: 0.10, group: [1, 1], bonus: 80 },
  { id: 3, mode: 'timed', target: 10, durationMs: 180_000, spawnMs: [8_000, 10_000], patienceMs: 75_000, foodPatienceMs: 35_000, modifierChance: 0.20, group: [1, 1], bonus: 120 },
  { id: 4, mode: 'timed', target: 10, durationMs: 150_000, spawnMs: [7_000, 9_000], patienceMs: 70_000, foodPatienceMs: 35_000, modifierChance: 0.25, group: [1, 1], bonus: 180 },
  { id: 5, mode: 'rush', thresholds: [5, 8, 12], durationMs: 180_000, spawnMs: [7_000, 9_000], patienceMs: 65_000, foodPatienceMs: 30_000, modifierChance: 0.30, group: [1, 2], bonus: 250 },
  { id: 6, mode: 'target', target: 12, durationMs: null, spawnMs: [8_000, 10_000], patienceMs: 65_000, foodPatienceMs: 30_000, modifierChance: 1, group: [1, 2], bonus: 300 },
  { id: 7, mode: 'timed', target: 12, durationMs: 180_000, spawnMs: [6_000, 8_000], patienceMs: 60_000, foodPatienceMs: 25_000, modifierChance: 0.40, group: [1, 2], bonus: 350 },
  { id: 8, mode: 'target', target: 15, durationMs: null, spawnMs: [5_000, 7_000], patienceMs: 50_000, foodPatienceMs: 25_000, modifierChance: 0.50, group: [1, 2], bonus: 400, impatienceLimit: 3 },
  { id: 9, mode: 'timed', target: 15, durationMs: 180_000, spawnMs: [4_000, 6_000], patienceMs: 45_000, foodPatienceMs: 20_000, modifierChance: 0.60, group: [1, 2], bonus: 450 },
  { id: 10, mode: 'rush', thresholds: [10, 13, 16], durationMs: 180_000, spawnMs: [3_000, 5_000], patienceMs: 40_000, foodPatienceMs: 20_000, modifierChance: 0.70, group: [1, 3], bonus: 500 },
]

export function phoLevelUnlocked(id: number, stars: readonly number[]): boolean {
  return Number.isInteger(id) && id >= 1 && id <= phoLevels.length
    && phoLevels.slice(0, id - 1).every(({ id: previous }) => (stars[previous - 1] ?? 0) > 0)
}

export function phoLevelStars(level: PhoLevel, served: number, satisfaction: number, impatient: number): number {
  if (level.mode === 'rush') return level.thresholds.filter((goal) => served >= goal).length
  if (served < level.target || impatient >= (level.impatienceLimit ?? Infinity)) return 0
  return satisfaction >= 90 && impatient === 0 ? 3 : satisfaction >= 80 ? 2 : 1
}
