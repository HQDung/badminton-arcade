// Everyone who can be befriended in the city and taken through the door, and how
// near they are to the player. Pure rules: no DOM, no Babylon.
import { ghostIds } from './games/cemetery/gameplay/cemeteryGhosts'
import { spiritIds } from './games/cemetery/gameplay/cemeterySpirits'
import { animalIds, animalKinds } from './safariKinds'
import type { HabitatId } from './safariLand'

export type FriendKind = 'plant' | 'animal' | 'ghost'
export type FriendId = `${FriendKind}:${string}`
export type FriendHome = 'park' | 'cemetery' | HabitatId
export type Friend = { id: FriendId; kind: FriendKind; home: FriendHome }

export const parkPlantIds = ['duaHau', 'ot', 'sauRieng', 'chuoi', 'chomChom', 'sen'] as const
export type ParkPlantId = typeof parkPlantIds[number]
export const plantFriend = (id: ParkPlantId): FriendId => `plant:${id}`

const safariPlants: readonly (readonly [string, HabitatId])[] = [
  ['acacia', 'savan'], ['co', 'savan'], ['baobab', 'savan'], ['hoa', 'hoa'], ['oaihuong', 'hoa'], ['anhdao', 'hoa'],
  ['xrong', 'samac'], ['bui', 'samac'], ['lau', 'dam'], ['duoc', 'dam'], ['rung', 'rung'], ['duongxi', 'rung'],
  ['tre', 'rung'], ['mo', 'rung'], ['nam', 'dem'], ['thong', 'tuyet'], ['dua', 'bien'], ['chay', 'lua'],
]

export const friends: readonly Friend[] = [
  ...parkPlantIds.map((id): Friend => ({ id: plantFriend(id), kind: 'plant', home: 'park' })),
  ...safariPlants.map(([id, home]): Friend => ({ id: `plant:${id}`, kind: 'plant', home })),
  ...animalIds.map((id): Friend => ({ id: `animal:${id}`, kind: 'animal', home: animalKinds[id].home })),
  ...[...ghostIds, ...spiritIds].map((id): Friend => ({ id: `ghost:${id}`, kind: 'ghost', home: 'cemetery' })),
]

/** The chặng a friend can be made in. Each opens with the last level of the one before. */
export type Chapter = 1 | 2 | 3 | 4 | 5
export const chapterEnds = [3, 8, 12, 16] as const
export const chapterOf = (stars: readonly number[]): Chapter => 1 + chapterEnds.filter((level) => (stars[level - 1] ?? 0) > 0).length as Chapter
const parkChapter: Record<ParkPlantId, Chapter> = { duaHau: 1, chuoi: 1, sen: 1, ot: 2, chomChom: 2, sauRieng: 3 }
// A region of the safari opens with its animals and its plants together.
const regionChapter: Record<HabitatId, Chapter> = { savan: 2, hoa: 2, dam: 3, samac: 3, bien: 3, rung: 4, dem: 4, tuyet: 5, lua: 5 }
export function chapterOfFriend({ id, kind, home }: Friend): Chapter {
  if (home === 'park') return parkChapter[id.slice(6) as ParkPlantId]
  if (home !== 'cemetery') return regionChapter[home]
  // The six soft ghosts first, then the spirits four at a time.
  const spirit = kind === 'ghost' ? (spiritIds as readonly string[]).indexOf(id.slice(6)) : -1
  return spirit < 0 ? 2 : 3 + Math.floor(spirit / 4) as Chapter
}

export type FriendCopy = { name: string; skill: string; effect: string; levels: readonly [string, string, string] }

export type Hearts = 0 | 1 | 2 | 3
export type FriendsSave = {
  // The door has been held once, so hearts and the book are shown.
  open: boolean
  hearts: Partial<Record<FriendId, 1 | 2 | 3>>
  // Games finished in the city since then.
  plays: number
  // What `plays` was when each plant was watered.
  watered: Partial<Record<FriendId, number>>
  /** The chặng open now, as the door's save tells; not kept here. */
  chapter: Chapter
}

export const friendsStorageKey = 'badminton-arcade.friends'
export const emptyFriends = (): FriendsSave => ({ open: false, hearts: {}, plays: 0, watered: {}, chapter: 1 })

const record = (value: unknown): Record<string, unknown> =>
  value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {}
const count = (value: unknown): value is number => Number.isInteger(value) && (value as number) >= 0

/** `held`: the door has been held before, as its own save tells, so the garden is open whatever this one says. */
export function readFriends(raw: string | null | undefined, held = false, chapter: Chapter = 1): FriendsSave {
  const save = { ...emptyFriends(), open: held, chapter }
  let from: Record<string, unknown>
  try {
    from = record(JSON.parse(raw || '{}'))
  } catch {
    return save
  }
  save.open = held || from.open === true
  if (count(from.plays)) save.plays = from.plays
  const hearts = record(from.hearts), watered = record(from.watered)
  for (const { id } of friends) {
    const have = hearts[id], at = watered[id]
    if (have === 1 || have === 2 || have === 3) save.hearts[id] = have
    // A count that was lost must not leave the plant waiting for all those games again.
    if (count(at)) save.watered[id] = Math.min(at, save.plays)
  }
  return save
}

export const writeFriends = ({ chapter: _, ...kept }: FriendsSave): string => JSON.stringify(kept)

export const heartsOf = (save: FriendsSave, id: FriendId): Hearts => save.hearts[id] ?? 0

export const openHearts = (save: FriendsSave): FriendsSave => save.open ? save : { ...save, open: true }

export const countPlay = (save: FriendsSave): FriendsSave => save.open ? { ...save, plays: save.plays + 1 } : save

export type PlantStep = 'closed' | 'locked' | 'shake' | 'water' | 'wait' | 'please' | 'done'

export function plantStep(save: FriendsSave, plant: ParkPlantId): PlantStep {
  if (!save.open) return 'closed'
  const id = plantFriend(plant), hearts = heartsOf(save, id)
  if (hearts === 0) return parkChapter[plant] > save.chapter ? 'locked' : 'shake'
  if (hearts === 1) return 'water'
  if (hearts === 3) return 'done'
  return save.plays > (save.watered[id] ?? 0) ? 'please' : 'wait'
}

const give = (save: FriendsSave, id: FriendId, hearts: 1 | 2 | 3): FriendsSave =>
  ({ ...save, hearts: { ...save.hearts, [id]: hearts } })

export const shakePlant = (save: FriendsSave, plant: ParkPlantId): FriendsSave =>
  plantStep(save, plant) === 'shake' ? give(save, plantFriend(plant), 1) : save

export function waterPlant(save: FriendsSave, plant: ParkPlantId): FriendsSave {
  if (plantStep(save, plant) !== 'water') return save
  const id = plantFriend(plant)
  return { ...give(save, id, 2), watered: { ...save.watered, [id]: save.plays } }
}

export const pleasePlant = (save: FriendsSave, plant: ParkPlantId): FriendsSave =>
  plantStep(save, plant) === 'please' ? give(save, plantFriend(plant), 3) : save
