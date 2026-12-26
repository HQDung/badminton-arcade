// Everyone who can be befriended in the city and taken through the door, and how
// near they are to the player. Pure rules: no DOM, no Babylon.
import { ghostIds } from './cemeteryGhosts'
import { spiritIds } from './cemeterySpirits'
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
}

export const friendsStorageKey = 'badminton-arcade.friends'
export const emptyFriends = (): FriendsSave => ({ open: false, hearts: {}, plays: 0, watered: {} })

const record = (value: unknown): Record<string, unknown> =>
  value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {}
const count = (value: unknown): value is number => Number.isInteger(value) && (value as number) >= 0

/** `held`: the door has been held before, as its own save tells, so the garden is open whatever this one says. */
export function readFriends(raw: string | null | undefined, held = false): FriendsSave {
  const save = { ...emptyFriends(), open: held }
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

export const writeFriends = (save: FriendsSave): string => JSON.stringify(save)

export const heartsOf = (save: FriendsSave, id: FriendId): Hearts => save.hearts[id] ?? 0

export const openHearts = (save: FriendsSave): FriendsSave => save.open ? save : { ...save, open: true }

export const countPlay = (save: FriendsSave): FriendsSave => save.open ? { ...save, plays: save.plays + 1 } : save

export type PlantStep = 'closed' | 'shake' | 'water' | 'wait' | 'please' | 'done'

export function plantStep(save: FriendsSave, plant: ParkPlantId): PlantStep {
  if (!save.open) return 'closed'
  const id = plantFriend(plant), hearts = heartsOf(save, id)
  if (hearts === 0) return 'shake'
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
