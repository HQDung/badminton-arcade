import type { RaceResult } from '../app/cityRace'

export type QuickRaceFeedback = { kind: 'steady' | 'firstDrift' | 'release' | 'moreBoost' | 'pink'; target: number }

export function quickRacePersonalGoal(result: RaceResult, mode: string, steadyHands = false): QuickRaceFeedback | null {
  if (mode !== 'quick' || result.playerParticipated !== true || result.failed || result.aborted || !Number.isFinite(result.seconds) || result.seconds < 1) return null
  if (steadyHands) return { kind: 'steady', target: Math.floor(result.seconds * 0.99 * 10) / 10 }
  const { drifts, driftBoosts, pinkCarves } = result
  if (![drifts, driftBoosts, pinkCarves].every(value => value !== undefined && Number.isSafeInteger(value) && value >= 0)) return null
  if (driftBoosts! > drifts! || pinkCarves! > drifts!) return null
  if (drifts === 0) return { kind: 'firstDrift', target: 1 }
  if (driftBoosts === 0) return { kind: 'release', target: 1 }
  if (pinkCarves === 0) return { kind: 'pink', target: 1 }
  return { kind: 'moreBoost', target: driftBoosts! + 1 }
}
