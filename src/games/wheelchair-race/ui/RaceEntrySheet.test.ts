import { describe, expect, it } from 'vitest'
import { defaultRacePrefs, dailyChallengeFor } from '../modes/raceModes'
import { showSteadyDriftWarning } from './RaceEntrySheet'

describe('steady hands daily warning', () => {
  it('tracks the current option, goal and completion', () => {
    const daily = { ...dailyChallengeFor('2026-01-01'), id: 'pinkCarves3' as const }
    const state = { day: daily.day, completed: false }
    const prefs = defaultRacePrefs()
    expect(showSteadyDriftWarning(daily, state, { ...prefs, steadyHands: true })).toBe(true)
    expect(showSteadyDriftWarning(daily, state, { ...prefs, steadyHands: false })).toBe(false)
    expect(showSteadyDriftWarning(daily, { ...state, completed: true }, { ...prefs, steadyHands: true })).toBe(false)
    expect(showSteadyDriftWarning({ ...daily, id: 'finish10Xu' }, state, { ...prefs, steadyHands: true })).toBe(false)
  })
})
