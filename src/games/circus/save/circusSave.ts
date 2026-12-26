// Which acts were passed, how well, and what that pays.
export const actIds = ['juggling', 'plates', 'chairs'] as const
export type ActId = typeof actIds[number]
export type Stars = 1 | 2 | 3
export type CircusSave = { stars: Partial<Record<ActId, Stars>> }

export const circusStorageKey = 'badminton-arcade.circus'
const firstPass = { 1: 10, 2: 15, 3: 20 } as const
const again = 5

export function readCircus(raw: string | null | undefined): CircusSave {
  const stars: CircusSave['stars'] = {}
  try {
    const from = (JSON.parse(raw || '{}') as { stars?: Record<string, unknown> } | null)?.stars
    for (const id of actIds) {
      const got = from?.[id]
      if (got === 1 || got === 2 || got === 3) stars[id] = got
    }
  } catch { /* Broken: never played. */ }
  return { stars }
}

export const writeCircus = (save: CircusSave): string => JSON.stringify(save)

export function finishAct(save: CircusSave, id: ActId, stars: Stars): { save: CircusSave; xu: number } {
  const before = save.stars[id]
  return { save: { stars: { ...save.stars, [id]: Math.max(before ?? 0, stars) as Stars } }, xu: before ? again : firstPass[stars] }
}
