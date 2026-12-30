import { existsSync } from 'node:fs'
import { expect, it } from 'vitest'
import { chapterEnds, chapterOfFriend, friends } from '../../../friends'
import { levels } from '../gameplay/levels'
import { along, bands, high, levelMaps, mapOf, openMaps, spots, walkOn, wide } from './levelPath'

it('has the levels of every chặng on one map each, the first at the bottom', () => {
  expect(levelMaps.slice(0, -1).map((map) => map.levels.at(-1))).toEqual(chapterEnds.slice(0, 10))
  expect(levelMaps.flatMap((map) => map.levels)).toEqual(Array.from({ length: levels.length }, (_, i) => i + 1))
  for (let level = 2; level <= levels.length; level++) expect(spots[level][1]).toBeLessThan(spots[level - 1][1])
  expect([mapOf(3), mapOf(4), mapOf(33)]).toEqual([0, 1, 10])
  // Three levels on every map (owner, 2026-12-30), the same in the game and on the picture.
  for (const [k, map] of levelMaps.entries()) expect(levels.filter((level) => level.map === k + 1).map(({ id }) => id)).toEqual(map.levels)
  for (const map of levelMaps) expect(map.levels).toHaveLength(3)
})

it('keeps every level inside the picture and inside its own map, a thumb apart', () => {
  for (let level = 1; level <= levels.length; level++) {
    const [x, y] = spots[level], [top, foot] = bands[mapOf(level)]
    expect(x).toBeGreaterThan(60); expect(x).toBeLessThan(wide - 60)
    expect(y).toBeGreaterThan(top + 40); expect(y).toBeLessThan(foot - 40)
    if (level > 1) expect(spots[level - 1][1] - y).toBeGreaterThan(80)
  }
  expect(bands[0][1]).toBe(high)
  expect(bands.at(-1)![0]).toBe(0)
})

it('the way runs from one level to the next', () => {
  for (let level = 1; level < levels.length; level++) {
    expect(along(level, 0)).toEqual([...spots[level]])
    expect(along(level, 1)).toEqual([...spots[level + 1]])
  }
})

it('puts friends on the map of the chặng that brings them', () => {
  levelMaps.forEach((map, k) => {
    expect(map.friends.length).toBeLessThanOrEqual(map.levels.length)
    for (const id of map.friends) expect(chapterOfFriend(friends.find((friend) => friend.id === id)!), id).toBe(k + 1)
  })
})

it('opens a map with its first level, once that level is built', () => {
  expect(openMaps([], 20)).toBe(1)
  expect(openMaps([3, 3, 3], 3)).toBe(1)
  expect(openMaps([3, 3, 3], 6)).toBe(2)
  expect(openMaps([3, 3, 3, 1, 1, 1], 20)).toBe(3)
})

it('walks on only from a level held for the first time, and only to one that is built', () => {
  expect(walkOn([], 1, levels.length)).toBe(1)
  expect(walkOn([2], 1, levels.length)).toBeNull()
  expect(walkOn([2, 2], 3, 3)).toBeNull()
})

it('has every picture the map is made of', () => {
  for (const name of ['scene', 'cloud0', 'cloud1', 'cloud2', 'cloud3', 'done', 'now', 'shut', 'me']) expect(existsSync(`src/assets/door/levels/${name}.webp`), name).toBe(true)
})
