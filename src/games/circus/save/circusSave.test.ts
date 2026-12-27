import { describe, expect, it } from 'vitest'
import { actIds, finishAct, isOpen, nextNight, nights, nightsOpen, readCircus, writeCircus, type CircusSave } from './circusSave'

describe('the circus save', () => {
  it('reads anything broken as never played', () => {
    for (const raw of [null, undefined, '', '{', '[]', '7', 'null', '{"stars":4}', '{"stars":[3]}', '{"stars":null}']) expect(readCircus(raw)).toEqual({ stars: {} })
  })

  it('keeps the acts it knows and drops the rest', () => {
    expect(readCircus('{"stars":{"juggling":3,"plates":7,"chairs":"2","ropes":2,"__proto__":1}}')).toEqual({ stars: { juggling: 3 } })
  })

  it('pays 10, 15 or 20 the first time and 5 after that, and keeps the best', () => {
    expect([1, 2, 3].map((n) => finishAct({ stars: {} }, 'chairs', n as 1 | 2 | 3).xu)).toEqual([10, 15, 20])
    const first = finishAct({ stars: { plates: 1 } }, 'juggling', 3)
    const worse = finishAct(first.save, 'juggling', 1)
    expect(worse).toEqual({ save: { stars: { plates: 1, juggling: 3 } }, xu: 5 })
    expect(readCircus(writeCircus(worse.save))).toEqual(worse.save)
  })

  it('pays 50 for the first grand show, however it went', () => {
    expect([1, 3].map((n) => finishAct({ stars: {} }, 'gala', n as 1 | 3).xu)).toEqual([50, 50])
    expect(finishAct({ stars: { gala: 1 } }, 'gala', 3)).toEqual({ save: { stars: { gala: 3 } }, xu: 5 })
  })

  it('opens one act after the other, and keeps open what was passed before', () => {
    const open = (stars: CircusSave['stars']) => actIds.filter((id) => isOpen({ stars }, id))
    expect(open({})).toEqual(['juggling'])
    expect(open({ juggling: 1 })).toEqual(['juggling', 'plates'])
    expect(open({ juggling: 1, plates: 1, chairs: 2 })).toEqual(['juggling', 'plates', 'chairs', 'rope'])
    // A save from before this rule loses nothing.
    expect(open({ chairs: 3 })).toEqual(['juggling', 'chairs', 'rope'])
  })

  it('opens the second night when all of the first is passed, also for a save from before there was one', () => {
    const first = '{"stars":{"juggling":1,"plates":2,"chairs":3}}'
    expect([{}, { juggling: 3, plates: 3 }, { juggling: 3, plates: 3, rope: 3 }].map((stars) => nightsOpen({ stars } as CircusSave))).toEqual([1, 1, 1])
    expect(nightsOpen(readCircus(first))).toBe(2)
    expect(writeCircus(readCircus(first))).toBe(first)
    const all = { stars: { juggling: 1, plates: 1, chairs: 1, rope: 1, spinning: 1, hats: 1 } } as CircusSave
    expect(nightsOpen(all)).toBe(3)
    // One stands before the first rack that still has something to do.
    expect([{ stars: {} }, readCircus(first), all].map(nextNight)).toEqual([0, 1, 2])
    const three = { stars: { ...all.stars, trapeze: 1, silks: 2, seesaw: 3 } } as CircusSave
    expect([nightsOpen(three), nextNight(three)]).toEqual([4, 3])
    const every = { stars: Object.fromEntries(actIds.map((id) => [id, 1])) } as CircusSave
    expect([nightsOpen(every), nextNight(every)]).toEqual([nights.length, 0])
  })
})
