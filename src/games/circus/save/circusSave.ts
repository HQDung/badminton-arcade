// Which level of each act was passed, and what that pays. The grand show has no levels: its number is its stars.
/** The nights in their order, each with its acts from left to right on the rack. */
export const nights = [['juggling', 'plates', 'chairs'], ['rope', 'spinning', 'hats'], ['trapeze', 'silks', 'seesaw'], ['chest', 'globe', 'hoops'], ['monkey', 'elephant', 'lady'], ['wheel', 'cannon', 'penguins'], ['seals', 'lion', 'strong'], ['doves', 'mirror', 'ostrich'], ['bubble', 'rabbits', 'giraffe'], ['pairs', 'drums', 'beams'], ['gala']] as const
export type ActId = typeof nights[number][number]
export const actIds: readonly ActId[] = nights.flat()
export type Stars = 1 | 2 | 3
/** The highest level passed of each act. */
export type CircusSave = { levels: Partial<Record<ActId, Stars>> }

export const circusStorageKey = 'badminton-arcade.circus'
const firstPass = { 1: 10, 2: 15, 3: 20 } as const
const again = 5, grand = 50

export function readCircus(raw: string | null | undefined): CircusSave {
  const levels: CircusSave['levels'] = {}
  try {
    const from = JSON.parse(raw || '{}') as { levels?: Record<string, unknown>; stars?: Record<string, unknown> } | null
    for (const id of actIds) {
      const got = from?.levels?.[id]
      if (got === 1 || got === 2 || got === 3) { levels[id] = got; continue }
      // From before there were levels: whatever its stars, the act was passed once.
      const old = from?.stars?.[id]
      if (old === 1 || old === 2 || old === 3) levels[id] = id === 'gala' ? old : 1
    }
  } catch { /* Broken: never played. */ }
  return { levels }
}

export const writeCircus = (save: CircusSave): string => JSON.stringify(save)

export function finishAct(save: CircusSave, id: ActId, level: Stars): { save: CircusSave; xu: number } {
  const before = save.levels[id] ?? 0, xu = id === 'gala' ? before ? again : grand : level > before ? firstPass[level] : again
  return { save: { levels: { ...save.levels, [id]: Math.max(before, level) as Stars } }, xu }
}

/** The level a costume puts on: the first not yet passed. */
export const nextLevel = (save: CircusSave, id: ActId): Stars => id === 'gala' ? 1 : ((save.levels[id] ?? 0) % 3 + 1) as Stars

const passed = (save: CircusSave, night: number) => nights[night].every((id) => save.levels[id])
/** A night opens once every act of the night before it was passed. */
export function nightsOpen(save: CircusSave): number {
  let open = 1
  while (open < nights.length && passed(save, open - 1)) open++
  return open
}
/** One act after the other: each opens once the one before it was passed. What was passed stays open. */
export const isOpen = (save: CircusSave, id: ActId): boolean => !!save.levels[id] || id === actIds[0] || !!save.levels[actIds[actIds.indexOf(id) - 1]]
/** The rack to stand before: the first that still has something to do. */
export const nextNight = (save: CircusSave): number => Math.max(0, nights.findIndex((_, night) => night < nightsOpen(save) && !passed(save, night)))
