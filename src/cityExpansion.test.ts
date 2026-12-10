import { describe, expect, it } from 'vitest'
import { cityNorthLand, cityRouteLand, cityWestLand, regions, route } from './walkmap'

describe('city expansion shell', () => {
  it('opens the new west and north land as walkable', () => {
    expect(regions.open).toContain(cityWestLand)
    expect(regions.open).toContain(cityNorthLand)
  })

  it('covers the expansion inside the routing bounds', () => {
    for (const rect of [cityWestLand, cityNorthLand]) {
      expect(rect.x0).toBeGreaterThanOrEqual(cityRouteLand.x0)
      expect(rect.x1).toBeLessThanOrEqual(cityRouteLand.x1)
      expect(rect.z0).toBeGreaterThanOrEqual(cityRouteLand.z0)
      expect(rect.z1).toBeLessThanOrEqual(cityRouteLand.z1)
    }
  })

  it('routes from the gate area to the far west and to the north', () => {
    expect(route({ x: -20, z: 29 }, { x: -160, z: 40 }, true).length).toBeGreaterThan(0)
    expect(route({ x: -20, z: 29 }, { x: -70, z: 70 }, true).length).toBeGreaterThan(0)
  })
})
