import { expect, it } from 'vitest'
import { befriend, countPlay, emptyFriends, friends, heartsOf, openHearts, type FriendsSave } from './friends'
import { mothers, nearAnimal, nearMother, safariPlantIds, seedMarks } from './safariFriends'
import { safariLand } from './safariLand'

const open: FriendsSave = { ...openHearts(emptyFriends()), chapter: 16 }

it('has a mother tree for every plant of the safari, each in its own spot', () => {
  const all = mothers(safariLand())
  expect(safariPlantIds).toEqual(friends.filter((f) => f.kind === 'plant' && f.home !== 'park').map((f) => f.id.slice(6)))
  expect(Object.keys(all).sort()).toEqual([...safariPlantIds].sort())
  expect(new Set(Object.values(all).map(({ x, z }) => `${x.toFixed(1)},${z.toFixed(1)}`)).size).toBe(safariPlantIds.length)
  expect(nearMother(all, all.tre.x + 1, all.tre.z, () => true)).toBe('tre')
  expect(nearMother(all, all.tre.x + 9, all.tre.z, (id) => id === 'tre')).toBeNull()
  expect(seedMarks(all, open)).toHaveLength(safariPlantIds.length)
  expect(seedMarks(all, emptyFriends())).toHaveLength(0)
})

it('befriends anyone the same way: one heart at once, each further one after a game', () => {
  expect(befriend(emptyFriends(), 'animal:voi')).toEqual(emptyFriends())
  expect(heartsOf(befriend({ ...open, chapter: 1 }, 'animal:voi'), 'animal:voi')).toBe(0)
  let save = befriend(open, 'ghost:phong')
  expect(heartsOf(save, 'ghost:phong')).toBe(1)
  expect(befriend(save, 'ghost:phong')).toBe(save)
  save = befriend(countPlay(save), 'ghost:phong')
  save = befriend(countPlay(save), 'ghost:phong')
  expect(heartsOf(save, 'ghost:phong')).toBe(3)
  expect(befriend(countPlay(save), 'ghost:phong').hearts).toEqual(save.hearts)
})

it('offers the nearest animal in reach, a fierce one only once it has eaten', () => {
  const beast = (id: 'voi' | 'sutu', x: number, tame = 0) => ({ id, x, z: 0, tame }), me = { x: 0, z: 0 }
  expect(nearAnimal(open, [beast('voi', 9)], me)).toBeNull()
  expect(nearAnimal(open, [beast('sutu', 1), beast('voi', 3)], me)?.id).toBe('voi')
  expect(nearAnimal(open, [beast('sutu', 1, 20), beast('voi', 3)], me)?.id).toBe('sutu')
})
