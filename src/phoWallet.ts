import { createWallet, earn, type Wallet } from './cityGame'
import { phoLevels, phoLevelStars, phoLevelUnlocked } from './phoLevels'
import { phoAverageSatisfaction, type PhoShift } from './phoShift'

export const phoProgressKey = 'badminton-arcade.pho-progress'

export type CityWallet = Wallet & { version: 2; phoStars: readonly number[]; phoScores: readonly number[] }
export type PhoReceipt = { stars: number; bonus: number; best: number; bestScore: number }

function readLevelRecords(state: object | null, key: 'phoStars' | 'phoScores', limit: number): number[] {
  const field: unknown = state && (state as Record<string, unknown>)[key]
  return phoLevels.map((_, index) => {
    const value: unknown = Array.isArray(field) ? field[index] : undefined
    return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 && value <= limit ? value : 0
  })
}

export function readPhoWallet(raw: string | null, progress?: string | null): CityWallet {
  let data: unknown
  try { data = raw === null ? null : JSON.parse(raw) } catch { data = null }
  const state = typeof data === 'object' && data !== null && 'version' in data && (data.version === 1 || data.version === 2) ? data : null
  const xu = typeof data === 'number' ? data : state && 'xu' in state ? state.xu : undefined
  let records = state
  if (progress) {
    try {
      const saved: unknown = JSON.parse(progress)
      if (typeof saved === 'object' && saved !== null && 'version' in saved && saved.version === 2) records = saved
    } catch { /* Fall back to the old combined save. */ }
  }
  return {
    ...createWallet(typeof xu === 'number' && Number.isFinite(xu) ? xu : undefined), version: 2,
    phoStars: readLevelRecords(records, 'phoStars', 3), phoScores: readLevelRecords(records, 'phoScores', Number.MAX_SAFE_INTEGER),
  }
}

export function settlePhoLevel(profile: CityWallet, shift: PhoShift) {
  const { level } = shift
  const index = level.id - 1
  const previous = profile.phoStars[index] ?? 0
  const previousScore = profile.phoScores[index] ?? 0
  const eligible = shift.finished && !shift.tutorial && shift.closing !== null && shift.closing !== 'quit' && phoLevelUnlocked(level.id, profile.phoStars)
  const cleared = eligible && (shift.closing === 'goal' || (level.mode === 'rush' && shift.closing === 'expiry'))
  const stars = cleared ? phoLevelStars(level, shift.completed, phoAverageSatisfaction(shift), shift.impatient) : 0
  const bonus = stars > 0 && previous === 0 ? level.bonus : 0
  const best = Math.max(previous, stars)
  const bestScore = eligible ? Math.max(previousScore, shift.completed) : previousScore
  const receipt: PhoReceipt = { stars, bonus, best, bestScore }
  if (best === previous && bestScore === previousScore) return { profile, receipt }
  // A positive star rating doubles as the claim marker, including for V1 saves.
  return {
    profile: {
      ...profile, ...earn(profile, bonus),
      phoStars: profile.phoStars.map((value, i) => i === index ? best : value),
      phoScores: profile.phoScores.map((value, i) => i === index ? bestScore : value),
    },
    receipt,
  }
}
