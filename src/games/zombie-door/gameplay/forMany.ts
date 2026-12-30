// A level as several people play it. The first level gets a bigger and closer crowd for each further person; from the second on the
// levels are made for several (owner, 2026-12-30): the crowd stays as it is for one, and each further person brings light along.
import type { Level } from './guard.ts'
import { levels } from './levels.ts'

/** The levels a room can play: all there are. */
export const roomLevels: readonly number[] = levels.map(({ id }) => id)
/** For each person beyond the first: how much the crowd grows by, and what is left of the time between two zombies. */
export const more = { crowd: 1 / 3, gap: 0.8 }
/** Light each person beyond the first brings from the second level on. */
export const share = 100

export function forMany(level: Level, people: number): Level {
  const extra = Math.max(0, people - 1)
  if (!extra) return level
  if (level.id > 1) return { ...level, light: level.light + extra * share }
  const crowd = Object.fromEntries(Object.entries(level.crowd).map(([kind, count]) => [kind, Math.round(count * (1 + extra * more.crowd))])) as Level['crowd']
  return { ...level, gap: level.gap * more.gap ** extra, crowd }
}
