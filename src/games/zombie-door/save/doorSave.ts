// Which levels were held, how well, what that pays, and who stands where round the house.
import type { FighterId } from '../../../friends'
import { skills } from '../gameplay/skills'
import { levels } from '../gameplay/levels'
import type { Kept } from '../gameplay/guard'
import type { MapId } from '../../../otherSide'

/** Who stands where, and on which map when it is not the first. */
export type Stood = Kept & { map?: Exclude<MapId, 1> }
export type DoorSave = { stars: number[]; posts: Stood[] }

export const doorStorageKey = 'badminton-arcade.door'
const firstWin = [0, 10, 15, 20]
const again = 5
const lastMap = levels[levels.length - 1].map

/** Until 2026-12-30 maps 2 to 5 had four or five levels. Which level of then is which one now, the first first; the others are gone. */
const levelsThen = [1, 2, 3, 4, 6, 8, 9, 11, 12, 13, 15, 16, 17, 18, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31, 32]
/** The save says so once it counts the levels as they are now. */
const countedAnew = 3
/** What an older save becomes: the door with every star of the levels that are still there, and the bites of a lost level with the one
 *  that takes its place, or null when there is nothing to change. Both at once, for the bites do not say how they count. */
export function renumber(door: string | null | undefined, bites: string | null | undefined): { door: string; bites: string } | null {
  let from: { stars?: unknown; levels?: unknown } | null, bitten: unknown
  try { from = JSON.parse(door || 'null') } catch { return null }
  if (!from || typeof from !== 'object' || from.levels === countedAnew) return null
  try { bitten = JSON.parse(bites || '[]') } catch { bitten = [] }
  const stars = readDoor(door).stars
  return {
    door: JSON.stringify({ ...from, stars: levelsThen.slice(0, levelsThen.filter((level) => level <= stars.length).length).map((level) => stars[level - 1]), levels: countedAnew }),
    bites: JSON.stringify((Array.isArray(bitten) ? bitten : []).map((bite) => Number.isInteger(bite?.level) ? { ...bite, level: 1 + Math.min(levelsThen.length - 1, levelsThen.filter((level) => level < bite.level).length) } : bite)),
  }
}

export function readDoor(raw: string | null | undefined): DoorSave {
  let read: { stars?: unknown; posts?: unknown } | null
  try {
    read = JSON.parse(raw || '{}')
  } catch {
    read = null
  }
  const from = read?.stars, stood = read?.posts
  const stars: number[] = []
  // Levels are held in order, so whatever follows a bad entry is not to be trusted.
  for (const held of Array.isArray(from) ? from : []) {
    if (held !== 1 && held !== 2 && held !== 3) break
    stars.push(held)
  }
  const posts: Stood[] = []
  for (const post of Array.isArray(stood) ? stood as (Partial<Stood> | null)[] : []) {
    const id = typeof post?.id === 'string' && Object.hasOwn(skills, post.id) ? post.id as FighterId : undefined, { x, z, yaw, map } = post ?? {}
    if (id && [x, z, yaw].every(Number.isFinite)) posts.push({ id, x: x!, z: z!, yaw: yaw!, ...(Number.isInteger(map) && map! >= 2 && map! <= lastMap && { map }) })
  }
  return { stars, posts }
}

export const postsOn = (posts: readonly Stood[], map: MapId): Kept[] => posts.filter((post) => (post.map ?? 1) === map).map(({ id, x, z, yaw }) => ({ id, x, z, yaw }))
/** Who stands on one map now, and whoever stands on the others as before. */
export const standOn = (posts: readonly Stood[], map: MapId, kept: readonly Kept[]): Stood[] => [...posts.filter((post) => (post.map ?? 1) !== map), ...kept.map((post) => map === 1 ? post : { ...post, map })]

export const writeDoor = (save: DoorSave): string => JSON.stringify({ ...save, levels: countedAnew })

export const unlocked = (save: DoorSave, level: number): boolean => level === 1 || (save.stars[level - 2] ?? 0) > 0

/** The one that waits beyond the gate: the highest that is open. */
export const currentLevel = (save: DoorSave): number => levels.reduce((best, { id }) => unlocked(save, id) ? id : best, 1)

export function finishLevel(save: DoorSave, level: number, stars: 0 | 1 | 2 | 3): { save: DoorSave; xu: number } {
  if (!stars) return { save, xu: 0 }
  const before = save.stars[level - 1] ?? 0
  const next = save.stars.slice()
  next[level - 1] = Math.max(before, stars)
  return { save: { ...save, stars: next }, xu: before ? again : firstWin[stars] }
}
