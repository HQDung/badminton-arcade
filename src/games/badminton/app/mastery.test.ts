import { expect, it } from 'vitest'
import { emptyCareer } from './career'
import { masteryProgress, readMasteryStyle } from './mastery'

it('opens a colour for each rival beaten, and lilac to everybody', () => {
  const none = masteryProgress(emptyCareer())
  expect(none).toEqual({ kiki: false, bruno: false, lilac: true })
  const all = masteryProgress({ kiki: { matches: 2, wins: 1 }, bruno: { matches: 1, wins: 1 } })
  expect(all).toEqual({ kiki: true, bruno: true, lilac: true })
  expect(readMasteryStyle('kiki', none)).toBeUndefined()
  expect(readMasteryStyle('lilac', none)).toBe('lilac')
  // Chosen while it was the prize of a daily challenge.
  expect(readMasteryStyle('daily', none)).toBe('lilac')
  expect(readMasteryStyle('{bad', all)).toBeUndefined()
})
