import type { FishingRun } from './fishing.hot'
import { coasts, voyageStages, type Tool, type Coast } from './voyage'

export const regions = [
  { name: 'Lotus Pond', spot: 'pond', pace: 1 },
  { name: 'Sunset Sea', spot: 'sea', pace: 1.12 },
  { name: 'Wild River', spot: 'river', pace: 1.36 },
  { name: 'Night Bay', spot: 'night', pace: 1.24 },
  ...coasts,
] as const
export const regionSize = 4

export type Stage = {
  coast?: Coast
  tool?: Tool
  name: string
  goal: string
  metric: 'minnow' | 'puffer' | 'gold' | 'combo' | 'perfect' | 'fish' | 'boss' | 'task'
  target: number
  seconds: number
  tip: string
  hazard?: 'bomb' | 'boot' | 'tire' | 'can'
  bonus?: 'shield' | 'chest' | 'clock' | 'magnet'
  boss?: 'grouper' | 'tuna' | 'shark'
  pulls?: number
  // [cycle length, start of fish surge] in milliseconds for alternating pulls.
  rhythm?: readonly [number, number, number, number]
}

export const pondStages: readonly Stage[] = [
  { name: 'First cast', goal: 'Catch striped fish', metric: 'minnow', target: 3, seconds: 35, tip: 'Aim ahead. Tap when a ring appears.' },
  { name: 'Puff patrol', goal: 'Catch pufferfish', metric: 'puffer', target: 2, seconds: 35, hazard: 'bomb', tip: 'Avoid bombs (−4s). Tap mid-cast to recall.' },
  { name: 'The thief', goal: 'Fish in a row', metric: 'combo', target: 3, seconds: 40, hazard: 'boot', bonus: 'chest', tip: 'Misses break the chain. Boot steals rod. Chest +5s.' },
  { name: 'Giant Koi', goal: 'Land the Giant Koi', metric: 'boss', target: 1, seconds: 32, boss: 'grouper', rhythm: [2150, 820, 1760, 470], hazard: 'bomb', tip: 'Hold on green. Release on red. Make two clean pulls.' },

  { name: 'Gold rush', goal: 'Golden fish', metric: 'gold', target: 2, seconds: 40, hazard: 'bomb', bonus: 'shield', tip: 'Catch the blue shield to block one bomb.' },
  { name: 'Dead centre', goal: 'Perfect catches', metric: 'perfect', target: 2, seconds: 42, hazard: 'can', bonus: 'clock', tip: 'Tap on the green ring for Perfect. Clock +5s.' },
  { name: 'High tide', goal: 'Catch fish', metric: 'fish', target: 6, seconds: 38, hazard: 'boot', bonus: 'magnet', tip: 'The magnet widens your next cast. Avoid the boot.' },
  { name: 'Giant Grouper', goal: 'Land the grouper', metric: 'boss', target: 1, seconds: 30, boss: 'grouper', pulls: 3, rhythm: [2250, 880, 1740, 410], hazard: 'tire', tip: 'Three clean pulls. Watch for a short second pull.' },

  { name: 'Rapids', goal: 'Catch pufferfish', metric: 'puffer', target: 3, seconds: 42, hazard: 'tire', bonus: 'clock', tip: 'Lead fast fish. Tires take longer to reel in.' },
  { name: 'Slipstream', goal: 'Fish in a row', metric: 'combo', target: 3, seconds: 46, hazard: 'bomb', bonus: 'shield', tip: 'Misses reset your chain. Shield blocks one bomb.' },
  { name: 'Flash flood', goal: 'Golden fish', metric: 'gold', target: 3, seconds: 48, hazard: 'boot', bonus: 'shield', tip: 'Shield stops the thief. Gold fish dart upstream.' },
  { name: 'River Beast', goal: 'Land River Beast', metric: 'boss', target: 1, seconds: 28, boss: 'tuna', pulls: 3, rhythm: [1670, 390, 2090, 740], hazard: 'boot', tip: 'Three pulls. The beast changes rhythm as it turns.' },

  { name: 'Starlight', goal: 'Perfect catches', metric: 'perfect', target: 3, seconds: 45, hazard: 'bomb', bonus: 'clock', tip: 'Green ring = Perfect. Each Perfect gives +1s.' },
  { name: 'Moon shoal', goal: 'Catch fish', metric: 'fish', target: 6, seconds: 44, hazard: 'boot', bonus: 'magnet', tip: 'Catch five in a row to reel twice as fast for 5s.' },
  { name: 'Last light', goal: 'Fish in a row', metric: 'combo', target: 4, seconds: 50, hazard: 'bomb', bonus: 'chest', tip: 'Keep your streak. Treasure buys 5 extra seconds.' },
  { name: 'Disco Shark', goal: 'Land Disco Shark', metric: 'boss', target: 1, seconds: 26, boss: 'shark', pulls: 4, rhythm: [2000, 800, 1600, 400], hazard: 'bomb', tip: 'Four pulls. Follow the beat and lift on red.' },
  ...voyageStages,
]

export function pullCount(run: FishingRun) {
  return pondStages[run.stage - 1]?.pulls ?? 2
}

export function pondCount(run: FishingRun) {
  const metric = pondStages[run.stage - 1]?.metric
  switch (metric) {
    case 'task': return run.voyage!.progress
    case 'boss': return Number(run.bossLanded)
    case 'perfect': return run.perfects
    case 'combo': return run.combo + (run.stage === 67 ? run.voyage!.progress : 0)
    case 'fish': return run.voyage ? run.voyage.landings : run.count.minnow + run.count.puffer + run.count.gold
    default: return metric ? run.count[metric] : 0
  }
}

export function starTime(run: FishingRun, stars: 2 | 3) {
  if (!run.voyage) return stars === 2 ? 5 : 12
  const level = pondStages[run.stage - 1]
  return Math.ceil(level.seconds * (stars === 2 ? 0.25 : level.boss ? 0.48 : 0.55))
}

export function precisionStars(stage: number) {
  const level = pondStages[stage - 1]
  return stage >= 49 && level?.metric === 'fish' ? Math.ceil(level.target * 0.75) : 0
}

export function pondStars(run: FishingRun) {
  if (!run.stage || pondCount(run) < pondStages[run.stage - 1].target) return 0
  const left = run.limit - run.elapsed
  const clean = !run.lostGrip && !run.slips && !run.voyage?.errors
  if (left < starTime(run, 2) * 1000) return 1
  const perfects = precisionStars(run.stage)
  return 2 + Number((left >= starTime(run, 3) * 1000 && clean) || (perfects > 0 && run.perfects >= perfects))
}

// Prioritize unfinished stages, then the lowest star rating in route order.
export function suggestedStage(badges: readonly number[]) {
  for (let rating = 0; rating < 3; rating++) {
    const index = badges.indexOf(rating)
    if (index >= 0) return index + 1
  }
  return pondStages.length
}

export function recall(run: FishingRun) {
  if (!run.stage || run.phase !== 'cast') return false
  run.phase = 'reel'
  return true
}

export function tugGoal(run: FishingRun) {
  return run.stage && run.feedback === 'octopus' ? 5 : 3
}
