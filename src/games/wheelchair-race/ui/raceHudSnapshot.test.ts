import { expect, it } from 'vitest'
import type { CityRaceHudState } from '../app/cityRace'
import { snapshotRaceHud } from './raceHudSnapshot'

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
