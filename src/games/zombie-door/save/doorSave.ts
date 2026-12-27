// Which levels were held, how well, what that pays, and who stands where round the house.
import { mostPosts } from '../gameplay/guard'
import { parkPlantIds } from '../../../friends'
import { levels } from '../gameplay/levels'
import type { Kept } from '../gameplay/guard'

export type DoorSave = { stars: number[]; posts: Kept[] }

export const doorStorageKey = 'badminton-arcade.door'
const firstWin = [0, 10, 15, 20]
const again = 5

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
  const posts: Kept[] = []
  for (const post of Array.isArray(stood) ? stood as (Partial<Kept> | null)[] : []) {
    const id = parkPlantIds.find((known) => known === post?.id), { x, z, yaw } = post ?? {}
    if (id && [x, z, yaw].every(Number.isFinite) && posts.length < mostPosts) posts.push({ id, x: x!, z: z!, yaw: yaw! })
  }
  return { stars, posts }
}

export const writeDoor = (save: DoorSave): string => JSON.stringify(save)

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
