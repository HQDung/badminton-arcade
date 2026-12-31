import { expect, it } from 'vitest'
import type { CityRaceHudState } from '../app/cityRace'
import { raceHapticCue, snapshotRaceHud } from './raceHudSnapshot'

it('reuses an identical HUD but detects mutations of the reused race state', () => {
  const live = { progress: [0.5], elapsedSec: 2, finish: { place: 1, seconds: 2, show: true } } as CityRaceHudState
  const first = snapshotRaceHud(null, live)
  expect(snapshotRaceHud(first, live)).toBe(first)
  live.progress[0] = 1
  live.finish!.show = false
  expect(first.progress).toEqual([0.5])
  expect(first.finish?.show).toBe(true)
  const second = snapshotRaceHud(first, live)
  expect(second).toEqual(live)
  live.pushOffClosesAt = 123
  const third = snapshotRaceHud(second, live)
  delete live.pushOffClosesAt
  expect(snapshotRaceHud(third, live)).not.toBe(third)
})

it('vibrates once for a new impact or drift release and never during pause', () => {
  const base = { edge: false, rock: false, speed: 6, countdown: 0, flyover: false, podium: false, callout: '' } as CityRaceHudState
  expect(raceHapticCue(null, base, false)).toBe(false)
  for (const update of [{ edge: true }, { rock: true }, { callout: 'itemStruck' }, { callout: 'driftBoost3' }]) {
    const next = { ...base, ...update }
    expect(raceHapticCue(base, next, false)).toBe(true)
    expect(raceHapticCue(next, next, false)).toBe(false)
    expect(raceHapticCue(base, next, true)).toBe(false)
  }
  expect(raceHapticCue(base, { ...base, edge: true, speed: 1 }, false)).toBe(false)
})
