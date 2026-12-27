import { expect, it } from 'vitest'
import { nextCheer, potatoRainSeconds } from './concertExtras.hot'
import { concertBpm } from './concertMath'

it('excludes the previous cheer at every random choice', () => {
  expect(nextCheer(-1, 3, 0.99)).toBe(2)
  for (let previous = 0; previous < 3; previous++) {
    expect(nextCheer(previous, 3, 0)).not.toBe(previous)
    expect(nextCheer(previous, 3, 0.99)).not.toBe(previous)
  }
})

it('rains briefly from the firework crest once per sixteen beats', () => {
  const beat = 60000 / concertBpm
  expect(potatoRainSeconds(beat * 0.24)).toBe(-1)
  expect(potatoRainSeconds(beat * 0.5)).toBeGreaterThan(0)
  expect(potatoRainSeconds(beat * 4)).toBe(-1)
  expect(potatoRainSeconds(beat * 16.5)).toBeCloseTo(potatoRainSeconds(beat * 0.5))
})
