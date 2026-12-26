// Which levels were held, how well, and what that pays.
export type DoorSave = { stars: number[] }

export const doorStorageKey = 'badminton-arcade.door'
const firstWin = [0, 10, 15, 20]
const again = 5

export function readDoor(raw: string | null | undefined): DoorSave {
  let from: unknown
  try {
    from = (JSON.parse(raw || '{}') as { stars?: unknown } | null)?.stars
  } catch {
    from = null
  }
  const stars: number[] = []
  // Levels are held in order, so whatever follows a bad entry is not to be trusted.
  for (const held of Array.isArray(from) ? from : []) {
    if (held !== 1 && held !== 2 && held !== 3) break
    stars.push(held)
  }
  return { stars }
}

export const writeDoor = (save: DoorSave): string => JSON.stringify(save)

export const unlocked = (save: DoorSave, level: number): boolean => level === 1 || (save.stars[level - 2] ?? 0) > 0

export function finishLevel(save: DoorSave, level: number, stars: 0 | 1 | 2 | 3): { save: DoorSave; xu: number } {
  if (!stars) return { save, xu: 0 }
  const before = save.stars[level - 1] ?? 0
  const next = save.stars.slice()
  next[level - 1] = Math.max(before, stars)
  return { save: { stars: next }, xu: before ? again : firstWin[stars] }
}
