import type { Opponent } from '../gameplay/rally'
import type { SoloMatchSnapshot } from '../gameplay/soloMatch'

export const careerStorageKey = 'badminton-arcade.career-v1'
export type CareerStats = { matches: number; wins: number }
export type CareerProgress = { kiki: CareerStats; bruno: CareerStats }

export function emptyCareer(): CareerProgress {
  return { kiki: { matches: 0, wins: 0 }, bruno: { matches: 0, wins: 0 } }
}

export function readCareer(raw: string | null): CareerProgress {
  if (!raw) return emptyCareer()
  try {
    const parsed: unknown = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return emptyCareer()
    const source = parsed as Record<string, unknown>
    const readStats = (value: unknown): CareerStats => {
      if (!value || typeof value !== 'object' || Array.isArray(value)) return { matches: 0, wins: 0 }
      const stats = value as Record<string, unknown>
      const count = (n: unknown) => typeof n === 'number' && Number.isSafeInteger(n) && n >= 0 ? n : 0
      const matches = count(stats.matches)
      return { matches, wins: Math.min(matches, count(stats.wins)) }
    }
    return { kiki: readStats(source.kiki), bruno: readStats(source.bruno) }
  } catch {
    return emptyCareer()
  }
}

/** One completion per started Match. Persistence failures keep the current session usable. */
export function createCareerTracker(raw: string | null, save: (raw: string) => void) {
  let progress = readCareer(raw)
  let active: Opponent | undefined
  const accounted = new WeakSet<SoloMatchSnapshot>()
  return {
    get progress() { return progress },
    start(opponent?: Opponent) { active = opponent },
    cancel() { active = undefined },
    finish(state: SoloMatchSnapshot): CareerProgress | undefined {
      if (!active || state.phase !== 'finished' || !state.winner || state.rally.opponent !== active || accounted.has(state)) return
      accounted.add(state)
      const opponent = active
      active = undefined
      const stats = progress[opponent]
      const matches = Math.min(Number.MAX_SAFE_INTEGER, stats.matches + 1)
      const wins = Math.min(matches, stats.wins + (state.winner === 'player' ? 1 : 0))
      progress = { ...progress, [opponent]: { matches, wins } }
      try { save(JSON.stringify(progress)) } catch { /* Keep the in-memory progress. */ }
      return progress
    },
  }
}
