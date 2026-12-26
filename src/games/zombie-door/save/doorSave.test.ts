import { describe, expect, it } from 'vitest'
import { finishLevel, readDoor, unlocked, writeDoor } from './doorSave'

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
  it('starts over from a damaged save, and reads back its own', () => {
    for (const raw of [undefined, null, '', '{', '[]', '7', '{"stars":5}']) expect(readDoor(raw)).toEqual(none)
    expect(readDoor('{"stars":[2,"x",3]}')).toEqual({ stars: [2] })
    expect(readDoor('{"stars":[2,9]}')).toEqual({ stars: [2] })
    expect(readDoor(writeDoor({ stars: [3, 1] }))).toEqual({ stars: [3, 1] })
  })
})
