import { expect, it } from 'vitest'
import { claimRaceResult } from './onlineRaceReward'

it('pays a reopened result once and accepts a distinct rematch', () => {
  const claimed = new Set<string>()
  const stored = new Set<string>()
  const result = '16ac88da-ec30-47c0-aab7-dba81f2879f0'
  const rematch = '16ac88da-ec30-47c0-aab7-dba81f2879f1'
  function claim(id: string, xu: number, session = claimed) {
    return claimRaceResult(id, xu, session, key => stored.has(key), key => { stored.add(key) })
  }
  expect(claim(result, 100)).toBe(false)
  expect(claim(result, 30)).toBe(true)
  expect(claim(result, 30)).toBe(false)
  expect(claim(result, 30, new Set())).toBe(false)
  expect(claim(rematch, 2)).toBe(true)
  expect(stored.size).toBe(2)
})
