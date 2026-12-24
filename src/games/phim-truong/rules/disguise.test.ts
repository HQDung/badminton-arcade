import { expect, it } from 'vitest'
import { disguiseLayers, makeDisguise, mended } from './disguise'
import { expose, stepDisguise } from './disguise.hot'

it('drops one layer at a time, with 1.5 s of safety between', () => {
  const disguise = makeDisguise()
  expect(disguise.layers).toBe(disguiseLayers.length)
  expect(expose(disguise)).toBe(true)
  expect(disguise.layers).toBe(2)
  stepDisguise(disguise, 1499)
  expect(expose(disguise)).toBe(false)
  expect(disguise.layers).toBe(2)
  stepDisguise(disguise, 1)
  expect(expose(disguise)).toBe(true)
  expect(disguise.layers).toBe(1)
})

it('never drops below nothing', () => {
  const disguise = makeDisguise(0)
  expect(expose(disguise)).toBe(false)
  expect(disguise.layers).toBe(0)
})

it('mends one layer, up to all three', () => {
  expect(mended(1)).toBe(2)
  expect(mended(3)).toBe(3)
})
