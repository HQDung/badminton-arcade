import { expect, it } from 'vitest'
import { onlineItemUsed } from './onlineRaceRound'

it('reports only confirmed new uses after an established baseline', () => {
  expect(onlineItemUsed(undefined, 4, 'thermos')).toBe(false)
  expect(onlineItemUsed(4, 4, 'thermos')).toBe(false)
  expect(onlineItemUsed(4, 5, undefined)).toBe(false)
  expect(onlineItemUsed(4, 5, 'thermos')).toBe(true)
  expect(onlineItemUsed(5, 2, 'thermos')).toBe(false)
})
