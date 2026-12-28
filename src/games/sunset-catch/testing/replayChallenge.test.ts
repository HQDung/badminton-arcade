import { describe, expect, it } from 'vitest'
import { challengeLink, decodeDailyBest, earnedWeeklyFrame, newDailyTrial, readChallenge, todayChallenge, updateDailyBest, weekEntries } from '../modes/challenge/dailyChallenge'
import { decodePin } from '../modes/challenge/catchCard'
import { stepSweep, sweepAction, sweepPositions, toggleSweepPause } from '../modes/pond/sweepTrial'

describe('Sunset Catch web challenges', () => {
  const today = 20_815
  const now = today * 86_400_000

  it('generates clean product links and falls back for old, malformed or duplicate codes', () => {
    const url = new URL(challengeLink('https://example.test/play/?stage=4&seed=3#old', { day: today, target: 9 }))
    expect(url.search).toBe('?challenge=1.20815.9')
    expect(url.hash).toBe('')
    expect(readChallenge(url.searchParams, now)).toEqual({ day: today, target: 9 })
    for (const code of ['0.20815.9', '1.20815.99', '1.10000', 'NaN', '1.20815&challenge=1.20816']) {
      expect(readChallenge(new URLSearchParams('challenge=' + code), now)).toEqual({ ...todayChallenge(now), fallback: true })
    }
    expect(readChallenge(new URLSearchParams('replay=1'), now)).toBeUndefined()
  })

  it('replays the same scheduled school and timed inputs at 30, 60 and 120 Hz', () => {
    const inputs = [310, 1500, 3500, 5200, 6620, 7550, 7770, 9310, 9890, 10810]
    function simulate(hz: number) {
      let trial = sweepAction(newDailyTrial(today))
      const advance = (time: number) => { trial = stepSweep(trial, time - trial.time) }
      let frame = 1
      for (const time of inputs) {
        while (Math.round(frame * 1000 / hz) < time) advance(Math.round(frame++ * 1000 / hz))
        advance(time)
        trial = sweepAction(trial)
      }
      advance(30000)
      return trial
    }
    const first = simulate(30)
    expect(simulate(60)).toEqual(first)
    expect(simulate(120)).toEqual(first)
    expect(first.fish).toBeGreaterThan(0)
    expect(first.status).toBe('done')
    expect(sweepPositions(newDailyTrial(today).phaseOffset)).not.toEqual(sweepPositions(newDailyTrial(today + 1).phaseOffset))
  })

  it('pauses the clock with a cast in flight, retries cleanly and retains only valid bests', () => {
    const run = newDailyTrial(today)
    const cast = sweepAction(stepSweep(sweepAction(run), 500))
    const paused = toggleSweepPause(cast)
    expect(stepSweep(paused, 2000)).toBe(paused)
    expect(toggleSweepPause(paused)).toEqual(cast)
    expect(newDailyTrial(today)).toEqual(run)
    const best = updateDailyBest(decodeDailyBest('{"20815":7,"20814":0,"20813":8,"200":3,"20899":99}'), today, 4)
    expect(best).toEqual({ 20815: 7, 20814: 0, 20813: 8 })
    expect(weekEntries(best, today)).toBe(1)
    expect(weekEntries(best, today - 1)).toBe(2)
    expect(weekEntries({ ...best, [today + 1]: 3, [today + 2]: 0 }, today)).toBe(3)
    expect(earnedWeeklyFrame(best)).toBe(false)
    expect(earnedWeeklyFrame({ ...best, [today + 1]: 3, [today + 2]: 0 })).toBe(true)
    expect(decodeDailyBest('{bad')).toEqual({})
  })

  it('validates pinned record data before showing it in Journal', () => {
    const pin = { kind: 'minnow', cm: 25, previous: 22, region: 'Sea', rod: 0 }
    expect(decodePin(JSON.stringify(pin))).toEqual(pin)
    expect(decodePin(JSON.stringify({ ...pin, cm: 22 }))).toBeNull()
    expect(decodePin(JSON.stringify({ ...pin, region: {} }))).toBeNull()
  })
})
