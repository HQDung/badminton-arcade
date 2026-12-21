import { createWallet, earn, type Wallet } from './cityGame'
import { phoLevels, phoLevelStars, phoLevelUnlocked } from './phoLevels'
import { phoAverageSatisfaction, type PhoShift } from './phoShift'

export type CityWallet = Wallet & { version: 1; phoStars: readonly number[] }
export type PhoReceipt = { stars: number; bonus: number; best: number }

export function readPhoWallet(raw: string | null): CityWallet {
  let data: unknown
  try { data = raw === null ? null : JSON.parse(raw) } catch { data = null }
  const state = typeof data === 'object' && data !== null && 'version' in data && data.version === 1 ? data : null
  const xu = typeof data === 'number' ? data : state && 'xu' in state ? state.xu : undefined
  const oldStars: unknown[] = state && 'phoStars' in state && Array.isArray(state.phoStars) ? state.phoStars : []
  const phoStars = phoLevels.map((_, index) => {
    const star = oldStars[index]
    return typeof star === 'number' && Number.isInteger(star) && star >= 1 && star <= 3 ? star : 0
  })
  return { ...createWallet(typeof xu === 'number' && Number.isFinite(xu) ? xu : undefined), version: 1, phoStars }
}

export function settlePhoLevel(profile: CityWallet, shift: PhoShift) {
  const { level } = shift
  const previous = profile.phoStars[level.id - 1] ?? 0
  const eligible = shift.finished && !shift.tutorial && !shift.abandoned && phoLevelUnlocked(level.id, profile.phoStars)
  const stars = eligible ? phoLevelStars(level, shift.completed, phoAverageSatisfaction(shift)) : 0
  const bonus = stars > 0 && previous === 0 ? level.bonus : 0
  const best = Math.max(previous, stars)
  if (best === previous) return { profile, receipt: { stars, bonus, best } }
  // A positive best rating is also the first-clear claim marker. The balance
  // and marker are serialized by App in a single synchronous storage write.
  return {
    profile: { ...profile, ...earn(profile, bonus), phoStars: profile.phoStars.map((value, i) => i === level.id - 1 ? best : value) },
    receipt: { stars, bonus, best },
  }
}
