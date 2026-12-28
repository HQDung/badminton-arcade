import { describe, expect, it } from 'vitest'
import { currentLevel, postsOn, standOn, finishLevel, readDoor, unlocked, writeDoor } from './doorSave'

const none = { stars: [], posts: [] }

describe('what the door remembers', () => {
  it('pays 10, 15 or 20 Xu for the first win and 5 after that', () => {
    expect(([1, 2, 3] as const).map((stars) => finishLevel(none, 1, stars).xu)).toEqual([10, 15, 20])
    const { save } = finishLevel(none, 1, 1)
    expect(finishLevel(save, 1, 3)).toEqual({ save: { stars: [3], posts: [] }, xu: 5 })
  })
  it('keeps the best stars', () => {
    expect(finishLevel({ stars: [3], posts: [] }, 1, 1).save).toEqual({ stars: [3], posts: [] })
  })
  it('takes nothing and gives nothing for a door that was lost', () => {
    const save = { stars: [2], posts: [] }
    const end = finishLevel(save, 2, 0)
    expect(end.xu).toBe(0)
    expect(end.save).toBe(save)
  })
  it('opens a level once the one before it has a star', () => {
    expect([1, 2, 3].map((level) => unlocked(none, level))).toEqual([true, false, false])
    expect([1, 2, 3].map((level) => unlocked({ stars: [1], posts: [] }, level))).toEqual([true, true, false])
  })
  it('goes to the highest level that is open', () => {
    expect([[], [1], [3, 2], [3, 3, 3]].map((stars) => currentLevel({ stars, posts: [] }))).toEqual([1, 2, 3, 4])
  })
  it('starts over from a damaged save, and reads back its own', () => {
    for (const raw of [undefined, null, '', '{', '[]', '7', '{"stars":5}']) expect(readDoor(raw)).toEqual(none)
    expect(readDoor('{"stars":[2,"x",3]}')).toEqual({ stars: [2], posts: [] })
    expect(readDoor('{"stars":[2,9]}')).toEqual({ stars: [2], posts: [] })
    expect(readDoor(writeDoor({ stars: [3, 1], posts: [] }))).toEqual({ stars: [3, 1], posts: [] })
  })
  it('remembers who stands where, and keeps that through a win', () => {
    const posts = [{ id: 'ot' as const, x: 400, z: -26, yaw: 1 }, { id: 'sen' as const, x: 397.5, z: -23, yaw: 0 }]
    expect(readDoor(writeDoor({ stars: [2], posts }))).toEqual({ stars: [2], posts })
    expect(finishLevel({ stars: [2], posts }, 2, 3).save).toEqual({ stars: [2, 3], posts })
  })
  it('drops whoever is unknown or nowhere, and keeps however many there are', () => {
    const at = { x: 400, z: -26, yaw: 0 }
    const raw = JSON.stringify({ stars: [1], posts: [{ id: 'nobody', ...at }, { id: 'ot', x: '4', z: 1, yaw: 0 }, null, 7, { id: 'ot', ...at, more: 1 }, { id: 'ot', ...at }, { id: 'sen', x: 1, z: 2 }] })
    expect(readDoor(raw)).toEqual({ stars: [1], posts: [{ id: 'ot', ...at }, { id: 'ot', ...at }] })
    expect(readDoor(JSON.stringify({ stars: [1], posts: Array(60).fill({ id: 'ot', ...at }) })).posts).toHaveLength(60)
    expect(readDoor('{"stars":[1],"posts":"x"}')).toEqual({ stars: [1], posts: [] })
  })
  it('remembers who stands on each map apart', () => {
    const a = { id: 'sen' as const, x: 401, z: -20, yaw: 0 }, b = { id: 'ot' as const, x: 390, z: -40, yaw: 1 }
    const posts = standOn(standOn([], 1, [a]), 2, [b])
    expect([postsOn(posts, 1), postsOn(posts, 2)]).toEqual([[a], [b]])
    expect(postsOn(standOn(posts, 2, []), 1)).toEqual([a])
    expect(readDoor(writeDoor({ stars: [1], posts }))).toEqual({ stars: [1], posts })
  })
})
