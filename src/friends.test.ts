import { describe, expect, it } from 'vitest'
import { friendCopyEn } from './friendCopy.en'
import { friendCopyVi } from './friendCopy.vi'
import {
  countPlay, emptyFriends, friends, heartsOf, openHearts, parkPlantIds, plantFriend, plantStep, pleasePlant, readFriends, shakePlant,
  waterPlant, writeFriends,
} from './friends'

describe('friends', () => {
  it('lists every friend once, with a skill of its own in both languages', () => {
    expect(friends).toHaveLength(77)
    expect(new Set(friends.map((f) => f.id)).size).toBe(77)
    expect(['plant', 'animal', 'ghost'].map((k) => friends.filter((f) => f.kind === k).length)).toEqual([24, 35, 18])
    for (const copy of [friendCopyEn, friendCopyVi]) {
      expect(Object.keys(copy).sort()).toEqual(friends.map((f) => f.id).sort())
      expect(new Set(Object.values(copy).map((c) => c.skill.toLowerCase())).size).toBe(77)
      for (const c of Object.values(copy)) expect([c.name, c.effect, ...c.levels].every(Boolean)).toBe(true)
    }
  })

  it('keeps the six park plants together at the top', () => {
    expect(friends.slice(0, 6).map((f) => f.id)).toEqual(parkPlantIds.map(plantFriend))
    expect(friends.filter((f) => f.home === 'park')).toHaveLength(6)
    expect(friends.filter((f) => f.home === 'cemetery')).toHaveLength(18)
  })

  it('gives a plant its hearts in order: shake, water, a game played, then its wish', () => {
    let s = emptyFriends()
    expect(plantStep(s, 'ot')).toBe('closed')
    expect(shakePlant(s, 'ot')).toBe(s)
    s = openHearts(s)
    expect(openHearts(s)).toBe(s)
    expect(plantStep(s, 'ot')).toBe('shake')
    expect(waterPlant(s, 'ot')).toBe(s)
    s = shakePlant(s, 'ot')
    expect(heartsOf(s, 'plant:ot')).toBe(1)
    expect(shakePlant(s, 'ot')).toBe(s)
    expect(pleasePlant(s, 'ot')).toBe(s)
    s = waterPlant(s, 'ot')
    expect(heartsOf(s, 'plant:ot')).toBe(2)
    expect(waterPlant(s, 'ot')).toBe(s)
    expect(plantStep(s, 'ot')).toBe('wait')
    expect(pleasePlant(s, 'ot')).toBe(s)
    s = countPlay(s)
    expect(plantStep(s, 'ot')).toBe('please')
    s = pleasePlant(s, 'ot')
    expect(heartsOf(s, 'plant:ot')).toBe(3)
    expect(plantStep(s, 'ot')).toBe('done')
    expect(waterPlant(s, 'ot')).toBe(s)
    expect(pleasePlant(s, 'ot')).toBe(s)
    expect(plantStep(s, 'sen')).toBe('shake')
  })

  it('counts no games before the door has been held once', () => {
    const s = emptyFriends()
    expect(countPlay(s)).toBe(s)
    expect(countPlay(openHearts(s)).plays).toBe(1)
  })

  it('keeps what can be read of a damaged save', () => {
    for (const raw of [undefined, null, '', '{', '[]', '7', 'null']) expect(readFriends(raw)).toEqual(emptyFriends())
    expect(readFriends('{"open":true,"hearts":{"plant:ot":2,"plant:x":3,"plant:sen":9,"ghost:phong":"1"},"plays":-4,"watered":{"plant:ot":"a","plant:x":1}}'))
      .toEqual({ open: true, hearts: { 'plant:ot': 2 }, plays: 0, watered: {} })
    const s = waterPlant(shakePlant(openHearts(emptyFriends()), 'sen'), 'sen')
    expect(readFriends(writeFriends(s))).toEqual(s)
  })

  it('does not strand a watered plant when the count of games was lost', () => {
    const s = readFriends('{"open":true,"hearts":{"plant:ot":2},"plays":"x","watered":{"plant:ot":12}}')
    expect(plantStep(s, 'ot')).toBe('wait')
    expect(plantStep(countPlay(s), 'ot')).toBe('please')
  })

  it('opens the garden again for whoever holds stars but lost the friends', () => {
    expect(readFriends('{', true).open).toBe(true)
    expect(readFriends(null, true).open).toBe(true)
    expect(readFriends(null, false).open).toBe(false)
  })

  it('does not strand a plant whose watering mark was lost', () => {
    const s = readFriends('{"open":true,"hearts":{"plant:ot":2},"plays":0}')
    expect(plantStep(s, 'ot')).toBe('wait')
    expect(plantStep(countPlay(s), 'ot')).toBe('please')
  })
})
