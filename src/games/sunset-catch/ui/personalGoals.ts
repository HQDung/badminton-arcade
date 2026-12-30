import type { FishingRun } from '../gameplay/fishing.hot'
import { pondCount, pondStages } from '../modes/pond/pond.hot'

// Early pond levels have complete fish and cast counters; later modes have
// different objectives, so their catches cannot safely be compared here.
export function fishingPersonalGoals(run: FishingRun, stars: number) {
  const stage = pondStages[run.stage - 1]
  if (!stage || run.stage > 16 || stage.boss || run.voyage) return null
  const fish = run.count.minnow + run.count.puffer + run.count.gold
  const played = run.started && fish > 0
  const won = stars > 0 && played && pondCount(run) >= stage.target
  const clean = run.statMisses === 0 && run.statRecalls === 0 && run.statHazards === 0 && run.statWrongTarget === 0
  const noMiss = won && run.statMisses === 0
  const perfectRun = won && clean && run.perfects === fish
  const goal = !run.started ? null : run.statMisses > 0
    ? { kind: 'misses' as const, target: run.statMisses - 1 }
    : played && run.perfects < fish ? { kind: 'perfects' as const, target: run.perfects + 1 } : null
  return { noMiss, perfectRun, goal }
}
