// Which acts were passed, how well, and what that pays.
/** The nights in their order, each with its acts from left to right on the rack. */
export const nights = [['juggling', 'plates', 'chairs'], ['rope', 'spinning', 'hats'], ['trapeze', 'silks', 'seesaw'], ['chest', 'globe', 'hoops'], ['monkey', 'elephant', 'lady'], ['wheel', 'cannon', 'penguins'], ['seals', 'lion', 'strong'], ['doves', 'mirror', 'ostrich'], ['gala']] as const
export type ActId = typeof nights[number][number]
export const actIds: readonly ActId[] = nights.flat()
export type Stars = 1 | 2 | 3
export type CircusSave = { stars: Partial<Record<ActId, Stars>> }

export const circusStorageKey = 'badminton-arcade.circus'
const firstPass = { 1: 10, 2: 15, 3: 20 } as const
const again = 5, grand = 50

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
  return { save: { stars: { ...save.stars, [id]: Math.max(before ?? 0, stars) as Stars } }, xu: before ? again : id === 'gala' ? grand : firstPass[stars] }
}

const passed = (save: CircusSave, night: number) => nights[night].every((id) => save.stars[id])
/** A night opens once every act of the night before it was passed. */
export function nightsOpen(save: CircusSave): number {
  let open = 1
  while (open < nights.length && passed(save, open - 1)) open++
  return open
}
/** One act after the other: each opens once the one before it was passed. What was passed stays open. */
export const isOpen = (save: CircusSave, id: ActId): boolean => !!save.stars[id] || id === actIds[0] || !!save.stars[actIds[actIds.indexOf(id) - 1]]
/** The rack to stand before: the first that still has something to do. */
export const nextNight = (save: CircusSave): number => Math.max(0, nights.findIndex((_, night) => night < nightsOpen(save) && !passed(save, night)))
