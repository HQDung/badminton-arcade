import { describe, expect, it } from 'vitest'
import { cemeteryBridge, cemeteryBridgeRails, cemeteryFences, cemeteryGateX, cemeteryIsland, cemeteryLand, cityNorthLand, cityRouteLand, citySolids, cityStops, cityWestLand, nearbyCityStop, parkLake, pierDeck, regions, route } from './walkmap'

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
    expect(route({ x: -20, z: 29 }, { x: -80, z: 66 }, true).length).toBeGreaterThan(0)
  })

  it('makes the park lake solid and the pier walkable', () => {
    expect(citySolids).toContain(parkLake)
    expect(regions.open).toContain(pierDeck)
  })

  it('routes to the lake edge and the pier end', () => {
    expect(route({ x: -20, z: 29 }, { x: -99, z: 60 }, true).length).toBeGreaterThan(0)
    expect(route({ x: -20, z: 29 }, { x: -176, z: 41 }, true).length).toBeGreaterThan(0)
  })

  it('reserves a large fenced cemetery plot on its own island across the channel', () => {
    expect(cemeteryLand.x1 - cemeteryLand.x0).toBeGreaterThanOrEqual(30)
    expect(cemeteryLand.z1 - cemeteryLand.z0).toBeGreaterThanOrEqual(24)
    // The plot sits inside the island, south of the west land and clear of it.
    expect(cemeteryLand.x0).toBeGreaterThanOrEqual(cemeteryIsland.x0)
    expect(cemeteryLand.x1).toBeLessThanOrEqual(cemeteryIsland.x1)
    expect(cemeteryLand.z0).toBeGreaterThanOrEqual(cemeteryIsland.z0)
    expect(cemeteryLand.z1).toBeLessThanOrEqual(cemeteryIsland.z1)
    expect(cemeteryIsland.z1).toBeLessThan(cityWestLand.z0)
    expect(cemeteryLand.x0).toBeGreaterThanOrEqual(cityRouteLand.x0)
    expect(cemeteryLand.x1).toBeLessThanOrEqual(cityRouteLand.x1)
    expect(cemeteryLand.z0).toBeGreaterThanOrEqual(cityRouteLand.z0)
    for (const fence of cemeteryFences) expect(citySolids).toContain(fence)
    // The gate gap in the north fence is the only opening: its centre is clear.
    expect(cemeteryFences.some((f) => cemeteryGateX >= f.x0 && cemeteryGateX <= f.x1 && cemeteryLand.z1 >= f.z0 && cemeteryLand.z1 <= f.z1)).toBe(false)
    expect(nearbyCityStop(cityStops['nghia-trang'])).toBe('nghia-trang')
  })

  it('connects the island to the west land with a railed footbridge', () => {
    expect(regions.open).toContain(cemeteryIsland)
    expect(regions.open).toContain(cemeteryBridge)
    // The deck spans the whole water gap and overlaps both shores.
    expect(cemeteryBridge.z0).toBeLessThan(cemeteryIsland.z1)
    expect(cemeteryBridge.z1).toBeGreaterThan(cityWestLand.z0)
    // The bridge centreline stays square-on to the cemetery gate.
    expect((cemeteryBridge.x0 + cemeteryBridge.x1) / 2).toBe(cemeteryGateX)
    for (const rail of cemeteryBridgeRails) expect(citySolids).toContain(rail)
  })

  it('routes from the street over the bridge through the cemetery gate', () => {
    expect(route({ x: -20, z: 29 }, { x: cemeteryLand.x0 + 2, z: cemeteryLand.z0 + 2 }, true).length).toBeGreaterThan(0)
    expect(route({ x: cemeteryGateX, z: 0 }, cityStops['nghia-trang'], true).length).toBeGreaterThan(0)
  })

  it('walks into the nursing-home lobby through its east doorway', () => {
    expect(route({ x: -60, z: 28.9 }, { x: -75, z: 28.9 }, true).length).toBeGreaterThan(0)
    expect(route({ x: -20, z: 29 }, { x: -65, z: 27 }, true).length).toBeGreaterThan(0)
  })
})
