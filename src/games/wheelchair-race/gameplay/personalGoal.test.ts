import { describe, expect, it } from 'vitest'
import { quickRacePersonalGoal as goal } from './personalGoal'
import type { RaceResult } from '../app/cityRace'
const run: RaceResult = { seconds: 65.34, place: 2, total: 6, playerParticipated: true, drifts: 0, driftBoosts: 0, pinkCarves: 0 }
describe('quick race feedback', () => {
  it('chooses one achievable next skill from actual counts', () => {
    expect(goal(run, 'quick')).toEqual({ kind: 'firstDrift', target: 1 })
    expect(goal({ ...run, drifts: 1 }, 'quick')).toEqual({ kind: 'release', target: 1 })
    expect(goal({ ...run, drifts: 1, driftBoosts: 1 }, 'quick')).toEqual({ kind: 'pink', target: 1 })
    expect(goal({ ...run, drifts: 2, driftBoosts: 1, pinkCarves: 1 }, 'quick')).toEqual({ kind: 'moreBoost', target: 2 })
    expect(goal(run, 'quick', true)).toEqual({ kind: 'steady', target: 64.6 })
  })
  it('skips incomplete, invalid and other modes', () => {
    for (const result of [{ ...run, playerParticipated: false }, { ...run, playerParticipated: undefined }, { ...run, aborted: true }, { ...run, failed: true }, { ...run, seconds: NaN }, { ...run, drifts: undefined }, { ...run, driftBoosts: 2 }]) expect(goal(result, 'quick')).toBeNull()
    for (const mode of ['cup', 'timeTrial', 'online']) expect(goal(run, mode)).toBeNull()
  })
})
