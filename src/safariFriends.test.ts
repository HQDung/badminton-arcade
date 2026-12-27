import { expect, it } from 'vitest'
import { countPlay, emptyFriends, friends, heartsOf, openHearts, type FriendsSave } from './friends'
import { mothers, nearMother, safariPlantIds, seedStep, takeSeed } from './safariFriends'
import { safariLand } from './safariLand'

const open: FriendsSave = { ...openHearts(emptyFriends()), chapter: 16 }

it('has a mother tree for every plant of the safari, each in its own spot', () => {
  const land = safariLand(), all = mothers(land)
  expect(safariPlantIds).toEqual(friends.filter((f) => f.kind === 'plant' && f.home !== 'park').map((f) => f.id.slice(6)))
  expect(Object.keys(all).sort()).toEqual([...safariPlantIds].sort())
  const spots = Object.values(all).map(({ x, z }) => `${x.toFixed(1)},${z.toFixed(1)}`)
  expect(new Set(spots).size).toBe(spots.length)
  expect(nearMother(all, all.tre.x + 1, all.tre.z, () => true)).toBe('tre')
  expect(nearMother(all, all.tre.x + 9, all.tre.z, (id) => id === 'tre')).toBeNull()
})

it('gives a heart for the seed, one for food thrown by the tree, and the last for the golden seed after a game', () => {
  expect(seedStep({ ...open, chapter: 1 }, 'acacia')).toBe('locked')
  expect(seedStep(emptyFriends(), 'acacia')).toBe('locked')
  let save = open
  const step = () => seedStep(save, 'acacia')
  expect(step()).toBe('pick')
  save = takeSeed(save, 'acacia')
  expect([heartsOf(save, 'plant:acacia'), step()]).toEqual([1, 'call'])
  save = takeSeed(save, 'acacia')
  expect([heartsOf(save, 'plant:acacia'), step()]).toEqual([2, 'wait'])
  expect(takeSeed(save, 'acacia')).toBe(save)
  save = countPlay(save)
  expect(step()).toBe('gold')
  save = takeSeed(save, 'acacia')
  expect([heartsOf(save, 'plant:acacia'), step()]).toEqual([3, 'done'])
})
