import { describe, expect, it } from 'vitest'
import { finishAct, readCircus, writeCircus } from './circusSave'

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
})
