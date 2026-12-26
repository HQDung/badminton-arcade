import { expect, it } from 'vitest'
import { cityFolk, folkAreas } from './cityFolk'
import { constrain } from './walkmap'

it('walks where people can walk, clear of walls and things', () => {
  for (const one of cityFolk) for (let k = 0; k <= 1; k += 0.05) {
    if (one.kept) continue
    const at = { x: one.x + ((one.x1 ?? one.x) - one.x) * k, z: one.z + ((one.z1 ?? one.z) - one.z) * k }, was = { ...at }
    constrain(at, true)
    expect(Math.hypot(at.x - was.x, at.z - was.z), `${one.id} at ${was.x}, ${was.z}`).toBeLessThan(0.01)
  }
})

it('has people or animals to meet in every part, each with a name of its own', () => {
  expect(new Set(cityFolk.map((one) => one.id)).size).toBe(cityFolk.length)
  for (const area of folkAreas) expect(cityFolk.filter((one) => one.area === area).length, area).toBeGreaterThanOrEqual(3)
  for (const area of folkAreas) expect(cityFolk.some((one) => one.area === area && one.beast), area).toBe(true)
})
