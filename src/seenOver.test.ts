import { afterEach, expect, it } from 'vitest'
import { otherGate, seenOver, useMap } from './otherSide'

afterEach(() => useMap(1))
it('shows others in the city always, and beyond the gate only on the map one is on', () => {
  useMap(2)
  expect(seenOver(0, undefined)).toBe(true)
  expect([seenOver(otherGate.x, 2), seenOver(otherGate.x, 1), seenOver(otherGate.x, undefined)]).toEqual([true, false, false])
  useMap(1)
  expect([seenOver(otherGate.x, 2), seenOver(otherGate.x, 1)]).toEqual([false, true])
})
