import { describe, expect, it, vi } from 'vitest'
import { createDailyTracker, dailySeed } from './daily'
import { makeRallyMatch } from '../gameplay/rally'

describe('badminton daily', () => {
  it('uses repeatable daily seeds with a different day and deterministic feeds', () => {
    const day = '2026-12-30'
    expect(dailySeed(day)).toBe(dailySeed(day))
    expect(dailySeed(day)).not.toBe(dailySeed('2026-12-31'))
    expect(makeRallyMatch('kiki', { quickPlaySeed: dailySeed(day) }).state.feed)
      .toEqual(makeRallyMatch('kiki', { quickPlaySeed: dailySeed(day) }).state.feed)
  })
  it('records only a finished active run, keeps the best and restores per day', () => {
    const save = vi.fn()
    const tracker = createDailyTracker(null, save)
    tracker.start('2026-12-30')
    tracker.cancel()
    expect(tracker.finish(8)).toBeUndefined()
    expect(save).not.toHaveBeenCalled()
    tracker.start('2026-12-30')
    expect(tracker.finish(4)).toEqual({ best: 4, completed: false })
    expect(tracker.finish(9)).toBeUndefined()
    tracker.start('2026-12-30')
    expect(tracker.finish(6)).toEqual({ best: 6, completed: true })
    tracker.start('2026-12-30')
    expect(tracker.finish(2)).toEqual({ best: 6, completed: true })
    const restored = createDailyTracker(save.mock.lastCall![0], () => {})
    expect(restored.get('2026-12-30')).toEqual({ best: 6, completed: true })
    expect(restored.get('2026-12-31')).toEqual({ best: 0, completed: false })
    restored.start('2026-12-31')
    expect(restored.finish(5)).toEqual({ best: 5, completed: true })
    expect(restored.get('2026-12-30').best).toBe(6)
  })
  it('tolerates damaged data and persistence failures', () => {
    const tracker = createDailyTracker('{bad', () => { throw Error('storage') })
    tracker.start('2026-12-30')
    expect(tracker.finish(5)).toEqual({ best: 5, completed: true })
    expect(tracker.get('2026-12-30').completed).toBe(true)
    expect(createDailyTracker('{"2026-12-30":{"best":-1,"completed":true}}', () => {}).get('2026-12-30').completed).toBe(false)
  })
})
