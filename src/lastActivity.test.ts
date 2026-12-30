import { describe, expect, it } from 'vitest'
import { canPlayActivityNow, lastActivityKey, readLastActivity } from './lastActivity'

describe('last activity storage', () => {
  it('accepts only the three offline activities, including after reload', () => {
    expect(lastActivityKey).toBe('badminton-arcade.last-activity')
    for (const id of ['quickPlay', 'race', 'fishing'] as const) expect(readLastActivity(id)).toBe(id)
    for (const value of [null, '', 'online', 'undefined', '"race"', '{broken', 'Race']) expect(readLastActivity(value)).toBeNull()
  })
})

it('requires the activity wheel in the unrestricted city', () => {
  expect(canPlayActivityNow('wheel', false, 0, -230)).toBe(true)
  expect(canPlayActivityNow('menu', false, 0, -230)).toBe(true)
  expect(canPlayActivityNow('court', false, 0, -230)).toBe(false)
  expect(canPlayActivityNow('wheel', true, 0, -230)).toBe(false)
  expect(canPlayActivityNow('wheel', false, -231, -230)).toBe(false)
  expect(canPlayActivityNow('wheel', false, NaN, -230)).toBe(false)
})
