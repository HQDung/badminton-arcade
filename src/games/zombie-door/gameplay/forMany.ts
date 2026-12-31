// A level as several people play it. Each further person brings a bigger and closer crowd, from the second level on light as well, and from
// the fourth person on a way and a place more (owner, 2026-12-30), so that nobody stands about.
import type { Level } from './guard.ts'
import { moreWays } from '../../../moreWays.ts'
import { levels } from './levels.ts'

/** The levels a room can play: all there are. */
export const roomLevels: readonly number[] = levels.map(({ id }) => id)
/** For each person beyond the first: how much the crowd grows by, and what is left of the time between two zombies. */
export const more = { crowd: 1 / 3, gap: 0.8 }
/** Light each person beyond the first brings from the second level on (owner, 2026-12-31: 200, it was 100). */
export const share = 200

/** The same from the second level on, less and less towards the last, which are full as they are. */
const grows = { crowd: 0.25, gap: 0.12, until: 34 }
/** How much tougher zombies are, and how much longer guardians rest, for two, three and four people (and whoever comes after them) than for one alone.
 *  Measured with players that play by themselves, so that two hold a level about six times in ten and four about three in four. */
export const crews: Readonly<Record<number, readonly [two: number, three: number, four: number]>> = {
  2: [1.55, 1.79, 2.3], 3: [1.1, 1.31, 1.5],
  4: [2.6, 3.3, 2.1], 5: [1.35, 2, 1.65], 6: [1.21, 1.69, 1.79],
  7: [1.25, 1.7, 2.15], 8: [1.42, 1.85, 2.4], 9: [1.47, 2.06, 2.3],
  10: [1.31, 1.51, 1.84], 11: [1.24, 1.35, 1.51], 12: [1.21, 1.51, 1.6],
  13: [1.02, 1.35, 1.74], 14: [0.99, 1.43, 2], 15: [1.02, 1.15, 1.15],
  16: [0.99, 1.25, 1.42], 17: [0.95, 1.07, 1.28], 18: [0.88, 0.99, 1.12],
  19: [0.91, 1.02, 1.14], 20: [0.86, 0.99, 1.17], 21: [0.75, 0.89, 0.99],
  22: [0.8, 0.94, 1.16], 23: [0.87, 0.97, 1.3], 24: [0.86, 0.97, 1.11],
  25: [0.71, 0.86, 0.94], 26: [0.74, 0.86, 0.97], 27: [0.73, 0.89, 0.86],
  28: [0.5, 0.74, 0.8], 29: [0.62, 0.8, 0.88], 30: [0.63, 0.79, 0.63],
  31: [0.97, 1.14, 1.39], 32: [0.91, 1.08, 1.43], 33: [0.82, 0.99, 1.17],
}
/** Several people get all three ways of the map, however few one alone has, and from the fourth on a way and a place more for each. */
const opened = (level: Level, people: number): Level => {
  const extra = Math.min(moreWays[level.map].length, Math.max(0, people - 3))
  return { ...level, ways: Array.from({ length: 3 + extra }, (_, way) => way), ...extra && { extra } }
}

export function forMany(alone: Level, people: number): Level {
  const extra = Math.max(0, people - 1)
  if (!extra) return alone
  const level = opened(alone, people)
  const late = level.id > 1, left = (grows.until - level.id) / (grows.until - 2)
  const crowded = late ? grows.crowd * left : more.crowd, closer = late ? 1 - grows.gap * left : more.gap, hard = late ? crews[level.id][Math.min(extra, 3) - 1] : 1
  const crowd = Object.fromEntries(Object.entries(level.crowd).map(([kind, count]) => [kind, kind === 'boss' ? count : Math.round(count * (1 + extra * crowded))])) as Level['crowd']
  return {
    ...level, crowd, gap: level.gap * closer ** extra, light: level.light + (late ? extra * share : 0),
    ...late && { thick: level.thick! * (1 + (hard - 1) * 0.7), weary: level.weary! * hard },
  }
}
