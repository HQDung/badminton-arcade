// Everyone who can be befriended in the city and taken through the door, and how
// near they are to the player. Pure rules: no DOM, no Babylon.
import { ghostIds } from './games/cemetery/gameplay/cemeteryGhosts.ts'
import { spiritIds } from './games/cemetery/gameplay/cemeterySpirits.ts'
import { animalIds, animalKinds } from './safariKinds.ts'
import type { HabitatId } from './safariLand'

export type FriendKind = 'plant' | 'animal' | 'ghost'
export type FriendId = `${FriendKind}:${string}`
export type FriendHome = 'park' | 'cemetery' | HabitatId
export type Friend = { id: FriendId; kind: FriendKind; home: FriendHome }

export const parkPlantIds = ['duaHau', 'ot', 'sauRieng', 'chuoi', 'chomChom', 'sen'] as const
export type ParkPlantId = typeof parkPlantIds[number]
export const plantFriend = (id: ParkPlantId): FriendId => `plant:${id}`
/** Who stands guard: the six park plants by their own short names, everybody else as the book knows them. */
export type FighterId = ParkPlantId | FriendId
export const fighterOf = (id: FriendId): FighterId => parkPlantIds.find((plant) => id === `plant:${plant}`) ?? id
export const friendOf = (id: FighterId): FriendId => id.includes(':') ? id as FriendId : plantFriend(id as ParkPlantId)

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

/** Who comes with each map, the first map first: a few of every sort (docs/superpowers/specs/2026-12-27-many-maps-design.md). */
export const mapFriends: readonly (readonly FriendId[])[] = [
  ['plant:duaHau', 'plant:chuoi', 'plant:sen', 'animal:cuu', 'ghost:phong'],
  ['plant:ot', 'plant:chomChom', 'animal:trau', 'animal:cay', 'ghost:nhai'],
  ['plant:lau', 'plant:duoc', 'animal:hama', 'animal:honghac', 'ghost:do'],
  ['plant:nam', 'animal:tete', 'ghost:den', 'ghost:chuong', 'ghost:giay'],
  ['plant:acacia', 'plant:co', 'animal:voi', 'animal:vang', 'ghost:luoi'],
  ['plant:hoa', 'plant:oaihuong', 'animal:nai', 'animal:cong', 'ghost:dinh'],
  ['plant:anhdao', 'plant:sauRieng', 'animal:huou', 'ghost:thay', 'ghost:em'],
  ['plant:dua', 'animal:casau', 'animal:ruabien', 'ghost:non', 'ghost:gieng'],
  ['plant:xrong', 'plant:bui', 'animal:lacda', 'animal:dadieu', 'ghost:chui'],
  ['plant:tre', 'plant:duongxi', 'animal:gautruc', 'animal:gaudo', 'ghost:bong'],
  ['plant:rung', 'plant:mo', 'animal:khi', 'animal:vooc', 'animal:heovoi'],
  ['animal:okapi', 'animal:saola', 'animal:ho', 'ghost:domdom', 'ghost:trang'],
  ['animal:haicau', 'animal:chuottui', 'animal:sutu', 'ghost:ruoc'],
  ['plant:thong', 'animal:canhcut', 'animal:denui', 'animal:gaunau'],
  ['plant:baobab', 'animal:gautrang', 'animal:hotrang', 'animal:baotuyet'],
  ['plant:chay', 'animal:rongdat', 'animal:ruadat', 'animal:tegiac', 'ghost:nhang'],
]

/** The map a friend can be made from. Each opens with the last level of the one before. */
export type Chapter = number
/** Every map has this many levels (owner, 2026-12-30). */
export const levelsEach = 3
export const chapterEnds: readonly number[] = mapFriends.slice(1).map((_, i) => (i + 1) * levelsEach)
export const chapterOf = (stars: readonly number[]): Chapter => 1 + chapterEnds.filter((level) => (stars[level - 1] ?? 0) > 0).length
export const chapterOfFriend = ({ id }: Pick<Friend, 'id'>): Chapter => 1 + mapFriends.findIndex((list) => list.includes(id))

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
/** The melon is a friend from the very first day (owner, 2026-12-30): nobody has to make it, only to win it more hearts. */
export const emptyFriends = (): FriendsSave => ({ open: false, hearts: { 'plant:duaHau': 1 }, plays: 0, watered: {}, chapter: 1 })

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
  if (hearts === 0) return chapterOfFriend({ id }) > save.chapter ? 'locked' : 'shake'
  if (hearts === 1) return 'water'
  if (hearts === 3) return 'done'
  return save.plays > (save.watered[id] ?? 0) ? 'please' : 'wait'
}

/** One heart more for a safari plant, an animal or a ghost: the first as soon as its map is open, each
 *  further one after another game has been finished. */
export function befriend(save: FriendsSave, id: FriendId): FriendsSave {
  const hearts = heartsOf(save, id)
  if (!save.open || hearts === 3 || (!hearts && chapterOfFriend({ id }) > save.chapter) || (hearts && save.plays <= (save.watered[id] ?? 0))) return save
  return { ...give(save, id, hearts + 1 as 1 | 2 | 3), watered: { ...save.watered, [id]: save.plays } }
}
export const canBefriend = (save: FriendsSave, id: FriendId): boolean => befriend(save, id) !== save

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

/** Every guardian one has, for a room: which of them suit a level is the room's to say. */
export const broughtBy = ({ hearts }: Pick<FriendsSave, 'hearts'>): { id: FighterId; hearts: 1 | 2 | 3 }[] =>
  friends.flatMap(({ id }) => hearts[id] ? [{ id: fighterOf(id), hearts: hearts[id] as 1 | 2 | 3 }] : [])
