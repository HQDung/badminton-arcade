import { afterAll, expect, it } from 'vitest'
import { emptyFriends } from '../../../friends'
import { useMap } from '../../../otherSide'
import { canStand, createGuard, goodSpot, needsFriend } from './guard'
import { levels, matesFor } from './levels'

afterAll(() => useMap(1))

it('every level asks for a friend first, has one to give, and a good spot for it', () => {
  for (const level of levels) {
    const g = createGuard(level, matesFor(emptyFriends(), level.id)), spot = goodSpot(g)
    expect(needsFriend(g), `level ${level.id}`).toBe(true)
    expect(spot, `level ${level.id}`).not.toBeNull()
    expect(canStand(g, spot!.x, spot!.z)).toBe(true)
  }
})
