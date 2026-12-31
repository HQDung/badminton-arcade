import { describe, expect, it } from 'vitest'
import { emptyCareer, createCareerTracker } from './career'
import { createDailyTracker } from './daily'
import { masteryProgress, readMasteryStyle } from './mastery'
import { makeSoloMatch } from '../gameplay/soloMatch'

describe('mastery unlocks', () => {
  it('derives each milestone from existing wins and any completed daily', () => {
    const career = emptyCareer()
    expect(masteryProgress(career, false)).toEqual({ kiki: false, bruno: false, daily: false })
    const prior = { kiki: { matches: 2, wins: 1 }, bruno: { matches: 1, wins: 1 } }
    const daily = createDailyTracker('{"2026-12-30":{"best":5}}', () => {})
    expect(masteryProgress(prior, daily.anyCompleted)).toEqual({ kiki: true, bruno: true, daily: true })
    expect(readMasteryStyle('daily', masteryProgress(prior, daily.anyCompleted))).toBe('daily')
    expect(readMasteryStyle('daily', masteryProgress(prior, false))).toBeUndefined()
    expect(readMasteryStyle('{bad', masteryProgress(prior, true))).toBeUndefined()
  })
  it('does not unlock on cancelled or duplicate completions and works despite failed storage', () => {
    const career = createCareerTracker(null, () => { throw Error('storage') })
    const daily = createDailyTracker(null, () => { throw Error('storage') })
    const state = makeSoloMatch(1).state
    const win = { ...state, phase: 'finished' as const, winner: 'player' as const }
    career.start('kiki'); career.cancel()
    expect(career.finish(win)).toBeUndefined()
    daily.start('2026-12-30'); daily.cancel()
    expect(daily.finish(5)).toBeUndefined()
    expect(masteryProgress(career.progress, daily.anyCompleted)).toEqual({ kiki: false, bruno: false, daily: false })
    career.start('kiki')
    expect(career.finish(win)?.kiki.wins).toBe(1)
    expect(career.finish(win)).toBeUndefined()
    daily.start('2026-12-30')
    daily.finish(5)
    expect(daily.finish(5)).toBeUndefined()
    expect(masteryProgress(career.progress, daily.anyCompleted)).toEqual({ kiki: true, bruno: false, daily: true })
  })
})
