import { expect, it } from 'vitest'
import { guardThings } from './guardThings'

const box = (pieces: readonly { shape: { positions: ArrayLike<number> } }[]) => {
  let wide = 0, high = 0
  for (const { shape } of pieces) for (let i = 0; i < shape.positions.length; i += 3) {
    wide = Math.max(wide, Math.hypot(shape.positions[i], shape.positions[i + 2]))
    high = Math.max(high, shape.positions[i + 1])
  }
  return { wide, high }
}

it('gives every map its own thing to guard, well inside its dome', () => {
  const seen = new Set<string>()
  for (const map of [1, 2, 3, 4, 5, 6, 7, 8] as const) {
    const { stays, lives } = guardThings[map], all = [...stays(), ...lives()]
    // Something is left standing, and something goes when the place is lost.
    expect(stays().length, `${map}`).toBeGreaterThan(0)
    expect(lives().length, `${map}`).toBeGreaterThan(0)
    expect(box(all).wide, `${map}`).toBeLessThan(1.7)
    expect(box(all).high, `${map}`).toBeLessThan(3.2)
    seen.add(JSON.stringify(box(all)))
  }
  expect(seen.size).toBe(8)
})
