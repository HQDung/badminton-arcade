import { describe, expect, it } from 'vitest'
import { currentLevel, finishLevel, readDoor, renumber, unlocked, writeDoor } from './doorSave'

const none = { stars: [] }

describe('what the door remembers', () => {
  it('pays 10, 15 or 20 Xu for the first win and 5 after that', () => {
    expect(([1, 2, 3] as const).map((stars) => finishLevel(none, 1, stars).xu)).toEqual([10, 15, 20])
    const { save } = finishLevel(none, 1, 1)
    expect(finishLevel(save, 1, 3)).toEqual({ save: { stars: [3] }, xu: 5 })
  })
  it('keeps the best stars', () => {
    expect(finishLevel({ stars: [3] }, 1, 1).save).toEqual({ stars: [3] })
  })
  it('takes nothing and gives nothing for a door that was lost', () => {
    const save = { stars: [2] }
    const end = finishLevel(save, 2, 0)
    expect(end.xu).toBe(0)
    expect(end.save).toBe(save)
  })
  it('opens a level once the one before it has a star', () => {
    expect([1, 2, 3].map((level) => unlocked(none, level))).toEqual([true, false, false])
    expect([1, 2, 3].map((level) => unlocked({ stars: [1] }, level))).toEqual([true, true, false])
  })
  it('goes to the highest level that is open', () => {
    expect([[], [1], [3, 2], [3, 3, 3]].map((stars) => currentLevel({ stars }))).toEqual([1, 2, 3, 4])
  })
  it('starts over from a damaged save, and reads back its own', () => {
    for (const raw of [undefined, null, '', '{', '[]', '7', '{"stars":5}']) expect(readDoor(raw)).toEqual(none)
    expect(readDoor('{"stars":[2,"x",3]}')).toEqual({ stars: [2] })
    expect(readDoor('{"stars":[2,9]}')).toEqual({ stars: [2] })
    expect(readDoor(writeDoor({ stars: [3, 1] }))).toEqual({ stars: [3, 1] })
  })
  it('remembers nobody who was put down, not even from an older save', () => {
    expect(readDoor(JSON.stringify({ stars: [1], posts: [{ id: 'ot', x: 400, z: -26, yaw: 1 }] }))).toEqual({ stars: [1] })
  })
  it('counts an older save anew, where maps two to five had four or five levels', () => {
    const now = (stars: number[], bites: unknown[] = []) => renumber(JSON.stringify({ stars }), JSON.stringify(bites))!
    const held = (count: number) => readDoor(now(Array(count).fill(2)).door).stars.length
    // The last level of every map stays the last one of it, so that no map or guardian is shut again.
    expect([0, 3, 4, 5, 6, 7, 8, 12, 16, 20, 23, 26, 29, 32].map(held)).toEqual([0, 3, 4, 4, 5, 5, 6, 9, 12, 15, 18, 21, 24, 27])
    // The stars go along with their level: 5 and 7 are gone.
    expect(readDoor(now([1, 1, 1, 1, 3, 2, 3, 1]).door).stars).toEqual([1, 1, 1, 1, 2, 1])
    // Whoever was bitten waits for the level that took the place of the lost one.
    expect(JSON.parse(now([1], [{ level: 1, who: ['a'] }, { level: 7, who: ['b'] }, { level: 8, who: ['c'] }, { level: 32, who: ['d'] }]).bites).map((bite: { level: number }) => bite.level)).toEqual([1, 6, 6, 27])
  })
  it('counts nothing twice, and leaves a door alone that is new or damaged', () => {
    const { door, bites } = renumber(JSON.stringify({ stars: Array(12).fill(3) }), null)!
    expect(renumber(door, bites)).toBeNull()
    expect(renumber(writeDoor({ stars: Array(12).fill(3) }), null)).toBeNull()
    for (const raw of [null, undefined, '', '{', '7']) expect(renumber(raw, null)).toBeNull()
  })
})
