import { expect, it } from 'vitest'
import { animalDeed, ghostWatched } from './friendDeeds'
import { emptyFriends, giveHeart, heartsOf, openHearts, type FriendsSave } from './friends'

const open: FriendsSave = { ...openHearts(emptyFriends()), chapter: 16 }
const beast = (more = {}) => ({ id: 'voi' as const, x: 0, z: 0, tame: 0, act: 0, stride: 0, ...more })

it('gives the hearts one at a time, and none before the map is open', () => {
  expect(giveHeart(emptyFriends(), 'animal:voi', 1)).toEqual(emptyFriends())
  expect(heartsOf(giveHeart({ ...open, chapter: 1 }, 'animal:voi', 1), 'animal:voi')).toBe(0)
  expect(giveHeart(open, 'animal:voi', 2)).toBe(open)
  expect(heartsOf(giveHeart(giveHeart(open, 'animal:voi', 1), 'animal:voi', 2), 'animal:voi')).toBe(2)
})

it('a gentle animal: fed, then petted close by, then watched at its own trick', () => {
  const me = { x: 3, z: 0 }
  let save = open
  expect(animalDeed(save, beast(), me)).toBeNull()
  expect(animalDeed(save, beast({ tame: 24 }), { x: 30, z: 0 })).toBeNull()
  expect(animalDeed(save, beast({ tame: 24 }), me)).toEqual({ heart: 1, how: 'fed' })
  save = giveHeart(save, 'animal:voi', 1)
  expect(animalDeed(save, beast({ tame: 10 }), { x: 9, z: 0 })).toBeNull()
  expect(animalDeed(save, beast({ tame: 10 }), me)).toEqual({ heart: 2, how: 'pet' })
  save = giveHeart(save, 'animal:voi', 2)
  expect(animalDeed(save, beast(), me)).toBeNull()
  expect(animalDeed(save, beast({ act: 1 }), me)).toEqual({ heart: 3, how: 'trick' })
  expect(animalDeed(giveHeart(save, 'animal:voi', 3), beast({ act: 1 }), me)).toBeNull()
})

it('a fierce one: its belly is rubbed, and then one walks beside it', () => {
  const lion = (more = {}) => beast({ id: 'sutu' as const, ...more }), me = { x: 3, z: 0 }
  let save = giveHeart(open, 'animal:sutu', 1)
  expect(animalDeed(save, lion({ tame: 10 }), me)).toEqual({ heart: 2, how: 'rub' })
  save = giveHeart(save, 'animal:sutu', 2)
  expect(animalDeed(save, lion({ tame: 10 }), me)).toBeNull()
  expect(animalDeed(save, lion({ tame: 10, stride: 1 }), me)).toEqual({ heart: 3, how: 'walk' })
})

it('a ghost gives a heart for each trick watched to its end', () => {
  expect(heartsOf(ghostWatched(open, 'phong'), 'ghost:phong')).toBe(1)
  expect(heartsOf(ghostWatched(ghostWatched(open, 'phong'), 'phong'), 'ghost:phong')).toBe(2)
  // The spirits count their own tricks, so the third alone is not the first heart's.
  expect(ghostWatched(open, 'do', 3)).toBe(open)
  expect(heartsOf(ghostWatched(open, 'do', 1), 'ghost:do')).toBe(1)
})
