import { describe, expect, it } from 'vitest'
import { route } from './walkmap'
import {
  advancePhoShift, nearbyPhoTarget, noodleQuality, phoAverageSatisfaction, phoKitchen, phoPatienceMs,
  phoShiftMs, phoStart, phoTables, phoWalkMs, startPhoShift, usePhoStation,
} from './phoShift'

describe('Cô Ba’s shift', () => {
  it('admits up to three orders periodically and frees abandoned tables after the customer walks out', () => {
    const shift = startPhoShift()
    advancePhoShift(shift, 0)
    expect(shift.customers[0]?.phase).toBe('entering')
    advancePhoShift(shift, 13_000)
    advancePhoShift(shift, 26_000)
    expect(shift.customers.filter(Boolean)).toHaveLength(3)
    advancePhoShift(shift, 40_000)
    expect(shift.customers.map((customer) => customer?.order)).toEqual([
      { recipe: 'tai', onions: true, extra: false },
      { recipe: 'nam', onions: false, extra: false },
      { recipe: 'taiNam', onions: true, extra: true },
    ])
    advancePhoShift(shift, phoWalkMs + phoPatienceMs)
    expect(shift.failed).toBe(1)
    expect(shift.customers[0]?.phase).toBe('leaving')
    advancePhoShift(shift, 2 * phoWalkMs + phoPatienceMs)
    expect(shift.customers[0]?.phase).toBe('entering')
    expect(shift.arrivals).toBe(4)
  })

  it('uses the exact noodle timing window', () => {
    expect([2_999, 3_000, 5_000, 5_001].map(noodleQuality)).toEqual([
      'undercooked', 'perfect', 'perfect', 'overcooked',
    ])
  })

  it('requires all three stations, consumes each bowl once and scores wait, toppings and cooking', () => {
    function serve({ elapsed, drained, correct }: { elapsed: number; drained: number; correct: boolean }) {
      const shift = startPhoShift()
      advancePhoShift(shift, 0)
      expect(usePhoStation(shift, 'broth')).toBe(0)
      expect(shift.bowl.stage).toBe('empty')
      usePhoStation(shift, 'noodles')
      advancePhoShift(shift, drained)
      usePhoStation(shift, 'noodles')
      usePhoStation(shift, 'assembly', { recipe: correct ? 'tai' : 'nam', onions: correct, extra: !correct })
      expect(usePhoStation(shift, 0)).toBe(0)
      usePhoStation(shift, 'broth')
      expect(usePhoStation(shift, 1)).toBe(0)
      advancePhoShift(shift, elapsed)
      const payment = usePhoStation(shift, 0)
      expect(payment).toBeGreaterThan(0)
      expect(usePhoStation(shift, 0)).toBe(0)
      expect(shift.coins).toBe(payment)
      expect(shift.completed).toBe(1)
      expect(shift.customers[0]?.phase).toBe('eating')
      advancePhoShift(shift, elapsed + 4_000)
      expect(shift.customers[0]?.phase).toBe('leaving')
      return phoAverageSatisfaction(shift)
    }

    const best = serve({ elapsed: 7_000, drained: 3_600, correct: true })
    expect(best).toBeGreaterThan(serve({ elapsed: 12_000, drained: 3_600, correct: true }))
    expect(best).toBeGreaterThan(serve({ elapsed: 7_000, drained: 3_600, correct: false }))
    expect(best).toBeGreaterThan(serve({ elapsed: 7_000, drained: 5_200, correct: true }))
  })

  it('settles pending orders only once and blocks actions after five minutes', () => {
    const shift = startPhoShift()
    advancePhoShift(shift, 0)
    usePhoStation(shift, 'noodles')
    advancePhoShift(shift, phoShiftMs)
    advancePhoShift(shift, phoShiftMs + 5_000)
    expect(shift.customers).toEqual([null, null, null])
    expect(shift.failed).toBe(1)
    usePhoStation(shift, 'noodles')
    expect(shift.bowl.stage).toBe('empty')
    expect(shift.elapsed).toBe(phoShiftMs)
    expect(startPhoShift()).toMatchObject({ completed: 0, failed: 0, coins: 0 })
  })

  it('keeps every interaction point reachable with the existing walking map', () => {
    const stations = phoKitchen.map(({ id, x, z }) => ({ target: id, x: x + 1.07, z }))
    const tables = phoTables.map(({ x, z }, index) => ({ target: index, x: x - 1.22, z }))
    for (const { target, x, z } of [...stations, ...tables]) {
      expect(nearbyPhoTarget(x, z)).toBe(target)
      expect(route(phoStart, { x, z }, true).at(-1)).toEqual({ x, z })
    }
  })
})
