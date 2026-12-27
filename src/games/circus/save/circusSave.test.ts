import { describe, expect, it } from 'vitest'
import { actIds, finishAct, isOpen, nextLevel, nextNight, nights, nightsOpen, readCircus, writeCircus, type CircusSave } from './circusSave'

describe('the circus save', () => {
  it('reads anything broken as never played', () => {
    for (const raw of [null, undefined, '', '{', '[]', '7', 'null', '{"levels":4}', '{"levels":[3]}', '{"levels":null}']) expect(readCircus(raw)).toEqual({ levels: {} })
  })

  it('keeps the acts it knows and drops the rest', () => {
    expect(readCircus('{"levels":{"juggling":3,"plates":7,"chairs":"2","ropes":2,"__proto__":1}}')).toEqual({ levels: { juggling: 3 } })
  })

  it('counts an act passed before there were levels as its first level', () => {
    expect(readCircus('{"stars":{"juggling":3,"plates":1,"gala":2}}')).toEqual({ levels: { juggling: 1, plates: 1, gala: 2 } })
  })

  it('pays 10, 15 and 20 for the three levels and 5 for one played again, and keeps the highest', () => {
    let save: CircusSave = { levels: {} }
    const paid = ([1, 2, 3, 1] as const).map((level) => { const got = finishAct(save, 'chairs', level); save = got.save; return got.xu })
    expect(paid).toEqual([10, 15, 20, 5])
    expect(save).toEqual({ levels: { chairs: 3 } })
    expect(readCircus(writeCircus(save))).toEqual(save)
  })

  it('puts on the next level that is not passed, and the first again once all are', () => {
    expect(([undefined, 1, 2, 3] as const).map((got) => nextLevel({ levels: { chairs: got } }, 'chairs'))).toEqual([1, 2, 3, 1])
    expect(nextLevel({ levels: { gala: 2 } }, 'gala')).toBe(1)
  })

  it('pays 50 for the first grand show, however it went', () => {
    expect([1, 3].map((n) => finishAct({ levels: {} }, 'gala', n as 1 | 3).xu)).toEqual([50, 50])
    expect(finishAct({ levels: { gala: 1 } }, 'gala', 3)).toEqual({ save: { levels: { gala: 3 } }, xu: 5 })
  })

  it('opens one act after the other, and keeps open what was passed before', () => {
    const open = (stars: CircusSave['levels']) => actIds.filter((id) => isOpen({ levels: stars }, id))
    expect(open({})).toEqual(['juggling'])
    expect(open({ juggling: 1 })).toEqual(['juggling', 'plates'])
    expect(open({ juggling: 1, plates: 1, chairs: 2 })).toEqual(['juggling', 'plates', 'chairs', 'rope'])
    // A save from before this rule loses nothing.
    expect(open({ chairs: 3 })).toEqual(['juggling', 'chairs', 'rope'])
  })

  it('opens the second night when all of the first is passed, also for a save from before there was one', () => {
    const first = '{"levels":{"juggling":1,"plates":2,"chairs":3}}'
    expect([{}, { juggling: 3, plates: 3 }, { juggling: 3, plates: 3, rope: 3 }].map((stars) => nightsOpen({ levels: stars } as CircusSave))).toEqual([1, 1, 1])
    expect(nightsOpen(readCircus(first))).toBe(2)
    expect(writeCircus(readCircus(first))).toBe(first)
    const all = { levels: { juggling: 1, plates: 1, chairs: 1, rope: 1, spinning: 1, hats: 1 } } as CircusSave
    expect(nightsOpen(all)).toBe(3)
    // One stands before the first rack that still has something to do.
    expect([{ levels: {} }, readCircus(first), all].map(nextNight)).toEqual([0, 1, 2])
    const three = { levels: { ...all.levels, trapeze: 1, silks: 2, seesaw: 3 } } as CircusSave
    expect([nightsOpen(three), nextNight(three)]).toEqual([4, 3])
    const every = { levels: Object.fromEntries(actIds.map((id) => [id, 1])) } as CircusSave
    expect([nightsOpen(every), nextNight(every)]).toEqual([nights.length, 0])
  })
})
