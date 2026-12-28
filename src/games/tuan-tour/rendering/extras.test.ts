import { expect, it } from 'vitest'
import { potatoRainSeconds } from './extras.hot'
import { concertBpm } from './math'

it('rains briefly from the firework crest once per sixteen beats', () => {
  const beat = 60000 / concertBpm
  expect(potatoRainSeconds(beat * 0.24)).toBe(-1)
  expect(potatoRainSeconds(beat * 0.5)).toBeGreaterThan(0)
  expect(potatoRainSeconds(beat * 4)).toBe(-1)
  expect(potatoRainSeconds(beat * 16.5)).toBeCloseTo(potatoRainSeconds(beat * 0.5))
})
