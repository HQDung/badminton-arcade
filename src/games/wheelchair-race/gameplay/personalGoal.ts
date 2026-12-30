import type { RaceResult } from '../app/cityRace'

export function quickRacePersonalGoal(result: RaceResult, mode: string): number | null {
  if (mode !== 'quick' || result.playerParticipated !== true || result.failed || result.aborted || !Number.isFinite(result.seconds) || result.seconds < 1) return null
  // Use whole tenths so the displayed target is always faster than the run.
  return (Math.round(result.seconds * 10) - 1) / 10
}
