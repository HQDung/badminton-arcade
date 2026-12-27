// The plants of the safari as friends: where the mother tree of each stands, and
// what is to be done there. Pure rules: no DOM, no Babylon.
import { chapterOfFriend, friends, heartsOf, type FriendId, type FriendsSave } from './friends'
import { habitats, type FloraId, type Land } from './safariLand'

// Their friend's name, and the plant of the island that it is.
const flora = {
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

/** How close one has to stand to pick, and how close food has to fall to call a helper. */
export const pickReach = 3.5, callReach = 8
export function nearMother(all: Mothers, x: number, z: number, wanted: (id: SafariPlantId) => boolean, reach = pickReach): SafariPlantId | null {
  return safariPlantIds.find((id) => Math.hypot(all[id].x - x, all[id].z - z) <= reach && wanted(id)) ?? null
}

export type SeedStep = 'locked' | 'pick' | 'call' | 'wait' | 'gold' | 'done'
export function seedStep(save: FriendsSave, id: SafariPlantId): SeedStep {
  const friend = friendOf(id), hearts = heartsOf(save, friend)
  if (!save.open || (!hearts && chapterOfFriend({ id: friend }) > save.chapter)) return 'locked'
  if (hearts === 3) return 'done'
  if (hearts === 2) return save.plays > (save.watered[friend] ?? 0) ? 'gold' : 'wait'
  return hearts ? 'call' : 'pick'
}

/** One heart more, if there is something to be had just now. */
export function takeSeed(save: FriendsSave, id: SafariPlantId): FriendsSave {
  const step = seedStep(save, id), friend = friendOf(id)
  if (step !== 'pick' && step !== 'call' && step !== 'gold') return save
  const hearts = step === 'pick' ? 1 : step === 'call' ? 2 : 3
  return { ...save, hearts: { ...save.hearts, [friend]: hearts }, watered: hearts === 2 ? { ...save.watered, [friend]: save.plays } : save.watered }
}

/** Where a golden seed hangs: over every mother that has something to give now or later. */
export const seedMarks = (all: Mothers, save: FriendsSave) => safariPlantIds.filter((id) => { const step = seedStep(save, id); return step !== 'locked' && step !== 'done' }).map((id) => all[id])
