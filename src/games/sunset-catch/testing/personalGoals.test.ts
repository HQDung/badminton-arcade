import { describe, expect, it } from 'vitest'
import { pondRun } from '../gameplay/fishing'
import { fishingPersonalGoals } from '../ui/personalGoals'

const fresh = { motor: false, album: 0 }
const run = () => pondRun(42, fresh, 1)

describe('optional pond goals', () => {
  it('never awards an empty or losing run and resets on a new run', () => {
    const r = run()
    expect(fishingPersonalGoals(r, 3)).toMatchObject({ noMiss: false, perfectRun: false, goal: null })
    r.started = true
    r.count.minnow = 3
    r.perfects = 3
    expect(fishingPersonalGoals(r, 0)).toMatchObject({ noMiss: false, perfectRun: false })
    expect(fishingPersonalGoals(r, 3)).toMatchObject({ noMiss: true, perfectRun: true })
    expect(fishingPersonalGoals(run(), 3)).toMatchObject({ noMiss: false, perfectRun: false })
  })
  it('separates misses, other problems, and normal catches', () => {
    const r = run()
    r.started = true
    r.count.minnow = 3
    r.perfects = 2
    r.statMisses = 2
    expect(fishingPersonalGoals(r, 1)).toEqual({ noMiss: false, perfectRun: false, goal: { kind: 'misses', target: 1 } })
    r.statMisses = 0
    r.statHazards = 1
    expect(fishingPersonalGoals(r, 1)).toEqual({ noMiss: true, perfectRun: false, goal: { kind: 'perfects', target: 3 } })
    r.perfects = 3
    r.statHazards = 0
    for (const key of ['statRecalls', 'statWrongTarget'] as const) {
      r[key] = 1
      expect(fishingPersonalGoals(r, 1)?.perfectRun).toBe(false)
      r[key] = 0
    }
  })
  it('omits unsupported bosses and later modes', () => {
    expect(fishingPersonalGoals(pondRun(42, fresh, 4), 1)).toBeNull()
    expect(fishingPersonalGoals(pondRun(42, fresh, 17), 1)).toBeNull()
  })
})
