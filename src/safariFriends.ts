// The plants of the safari as friends: where the mother tree of each stands, and
// what is to be done there. Pure rules: no DOM, no Babylon.
import { canBefriend, chapterOfFriend, friends, heartsOf, type FriendId, type FriendsSave } from './friends'
import { animalKinds, type AnimalId } from './safariKinds'
import { habitats, type FloraId, type Land } from './safariLand'

// Their friend's name, and the plant of the island that it is.
export const flora = {
  acacia: 'acacia', co: 'co', baobab: 'baobab', hoa: 'hoa', oaihuong: 'oaihuong', anhdao: 'anhdao', xrong: 'xrong', bui: 'bui', lau: 'lau', duoc: 'duoc',
  rung: 'rung', duongxi: 'duongxi', tre: 'tre', mo: 'mo', nam: 'nam', thong: 'thong', dua: 'cau', chay: 'chay',
} as const satisfies Record<string, FloraId>
export type SafariPlantId = keyof typeof flora
export const safariPlantIds = friends.filter((friend) => friend.kind === 'plant' && friend.home !== 'park').map((friend) => friend.id.slice(6) as SafariPlantId)
const friendOf = (id: SafariPlantId): FriendId => `plant:${id}`

export type Mothers = Record<SafariPlantId, { x: number; z: number }>
/** The one of its kind nearest the middle of where it lives. */
export function mothers(land: Land): Mothers {
  return Object.fromEntries(safariPlantIds.map((id) => {
    const home = friends.find((friend) => friend.id === friendOf(id))!.home, middle = habitats.find((habitat) => habitat.id === home)!
    const { count, data } = land.plants.find((plant) => plant.kind === flora[id])!
    let best = 0, near = Infinity
    for (let i = 0; i < count * 6; i += 6) {
      const far = Math.hypot(data[i] - middle.x, data[i + 2] - middle.z)
      if (far < near) { near = far; best = i }
    }
    return [id, { x: data[best], z: data[best + 2] }]
  })) as Mothers
}

/** How close one has to stand. */
export const pickReach = 3.5, animalReach = 4.5

/** The plant to befriend just here. Any one of its kind will do, as with the animals (owner, 2027-01-02: one tree among ninety alike was
 *  never found); the one somebody is looking for comes before whatever else grows beside it. */
export type Plant = { id: SafariPlantId; x: number; z: number }
export function nearPlant(land: Land, x: number, z: number, wanted: (id: SafariPlantId) => boolean, sought?: string | null, reach = pickReach): Plant | null {
  let best = null as Plant | null, near = reach
  for (const id of safariPlantIds) {
    if (!wanted(id)) continue
    const { count, data } = land.plants.find((plant) => plant.kind === flora[id])!, first = friendOf(id) === sought
    for (let i = 0; i < count * 6; i += 6) {
      const far = Math.hypot(data[i] - x, data[i + 2] - z)
      if (far > reach || (!first && far > near)) continue
      if (first && best?.id === id && far > near) continue
      near = far
      best = { id, x: data[i], z: data[i + 2] }
    }
    if (first && best?.id === id) return best
  }
  return best
}

export type Beast = { id: AnimalId; x: number; z: number; tame: number }
/** The nearest animal that can be befriended just now: a fierce one only once it has eaten. */
export function nearAnimal<T extends Beast>(save: FriendsSave, animals: readonly T[], me: { x: number; z: number }): T | null {
  let best: T | null = null, near = animalReach
  for (const animal of animals) {
    const far = Math.hypot(animal.x - me.x, animal.z - me.z)
    if (far > near || (animalKinds[animal.id].fierce && animal.tame <= 0) || !canBefriend(save, `animal:${animal.id}`)) continue
    near = far
    best = animal
  }
  return best
}

/** Where a golden mark hangs: over every mother that still has a heart to give. */
export const seedMarks = (all: Mothers, save: FriendsSave) => safariPlantIds
  .filter((id) => { const friend = friendOf(id), hearts = heartsOf(save, friend); return save.open && hearts < 3 && (hearts > 0 || chapterOfFriend({ id: friend }) <= save.chapter) }).map((id) => all[id])
