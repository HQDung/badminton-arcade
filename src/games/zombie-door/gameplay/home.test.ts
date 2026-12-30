import { expect, it } from 'vitest'
import { fighterOf, friends, chapterOfFriend } from '../../../friends'
import { atHome, restOf } from './guard'
import { levels, matesFor } from './levels'

const on = (map: number) => levels.find((level) => level.map === map)!

it('brings a friend back far faster on the map it was met on', () => {
  for (const { id } of friends) {
    const fighter = fighterOf(id), home = chapterOfFriend({ id }), away = on(home === 1 ? 2 : 1)
    // Maps 9 to 16 have friends in the book but no ground to fight on yet.
    if (fighter === 'sen' || !levels.some((level) => level.map === home)) continue
    expect(atHome(fighter, on(home)), id).toBe(true)
    expect(atHome(fighter, away), id).toBe(false)
    expect(restOf(fighter, on(home)), id).toBeCloseTo(restOf(fighter, away) / (away.weary ?? 1) * (on(home).weary ?? 1) * 0.35 / 1.5)
  }
})

// The lotus is where the light comes from: it keeps the level's own pace.
it('leaves the lotus as it is', () => {
  expect(atHome('sen', on(1))).toBe(false)
  expect(restOf('sen', on(1))).toBe(on(1).lotus)
})

it('lists those who suit the map first', () => {
  const save = { open: true, plays: 0, watered: {}, chapter: 8, hearts: Object.fromEntries(friends.map(({ id }) => [id, 1])) } as never
  const level = on(2), order = matesFor(save, level.id).map(({ id }) => atHome(id, level))
  expect(order).toContain(true)
  expect(order).toEqual([...order].sort((a, b) => Number(b) - Number(a)))
})
