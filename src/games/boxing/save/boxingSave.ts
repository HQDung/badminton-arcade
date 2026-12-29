// Local persistence for "Đấm vào mồm" (Jawbreaker Ring). No DOM/Babylon.
export const boxingStorageKey = 'badminton-arcade.boxing.v1'

export type BoxingSave = {
  wins: number
  matches: number
  totalKos: number
  currentStreak: number
  bestStreak: number
}

export const emptyBoxingSave = (): BoxingSave => ({
  wins: 0,
  matches: 0,
  totalKos: 0,
  currentStreak: 0,
  bestStreak: 0,
})

export function readBoxingSave(raw: string | null): BoxingSave {
  if (!raw) return emptyBoxingSave()
  try {
    const parsed = JSON.parse(raw) as Partial<BoxingSave>
    return {
      wins: Math.max(0, Number(parsed.wins) || 0),
      matches: Math.max(0, Number(parsed.matches) || 0),
      totalKos: Math.max(0, Number(parsed.totalKos) || 0),
      currentStreak: Math.max(0, Number(parsed.currentStreak) || 0),
      bestStreak: Math.max(0, Number(parsed.bestStreak) || 0),
    }
  } catch {
    return emptyBoxingSave()
  }
}

export function recordBoxingMatch(save: BoxingSave, won: boolean, kos: number): BoxingSave {
  const currentStreak = won ? save.currentStreak + 1 : 0
  return {
    wins: save.wins + (won ? 1 : 0),
    matches: save.matches + 1,
    totalKos: save.totalKos + Math.max(0, kos),
    currentStreak,
    bestStreak: Math.max(save.bestStreak, currentStreak),
  }
}
