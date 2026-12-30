import { describe, expect, it } from 'vitest'
import { quickRacePersonalGoal } from './personalGoal'
import type { RaceResult } from '../app/cityRace'

const result: RaceResult = { seconds: 65.34, place: 2, total: 6, playerParticipated: true }
describe('quick race personal goal', () => {
  it('sets a concrete faster target for an active run, including assisted play', () => {
    expect(quickRacePersonalGoal(result, 'quick')).toBe(65.2)
    expect(quickRacePersonalGoal({ ...result, seconds: 65.3 }, 'quick')).toBe(65.2)
  })
  it('skips automatic, unfinished, invalid and non-quick races', () => {
    expect(quickRacePersonalGoal({ ...result, playerParticipated: false }, 'quick')).toBeNull()
    expect(quickRacePersonalGoal({ ...result, playerParticipated: undefined }, 'quick')).toBeNull()
    expect(quickRacePersonalGoal({ ...result, aborted: true }, 'quick')).toBeNull()
    expect(quickRacePersonalGoal({ ...result, seconds: NaN }, 'quick')).toBeNull()
    expect(quickRacePersonalGoal(result, 'online')).toBeNull()
  })
})
