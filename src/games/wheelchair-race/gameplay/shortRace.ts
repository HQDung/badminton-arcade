import type { PaceClass } from './raceRules'
import type { RaceMode } from '../modes/raceModes'
import type { RaceTrackId } from '../track/tracks'

export function useShortRaceTrial(requested: boolean, mode: RaceMode, track: RaceTrackId, pace: PaceClass, online = false, laps = 1): boolean {
  return requested && !online && mode === 'quick' && track === 'city' && pace === 'brisk' && laps === 1
}

export function shortRaceStart(length: number): number {
  return length * 0.45
}

export function raceProgressAt(distance: number, finish: number, start: number): number {
  return Math.max(0, Math.min(1, (distance - start) / (finish - start)))
}
