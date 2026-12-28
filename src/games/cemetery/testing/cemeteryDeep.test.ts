import { describe, expect, it } from 'vitest'
import {
  cemeteryDeep, cemeteryDeepDress, cemeteryDeepSolids, cemeteryFences, cemeteryFerryLamp, cemeteryGateX,
  cemeteryGroveLamps, cemeteryIsland, cemeterySpots, cemeteryZone, citySolids, route,
} from '../../../walkmap'

const free = (x: number, z: number) => !citySolids.some((r) => x > r.x0 && x < r.x1 && z > r.z0 && z < r.z1)

describe('the deep yard behind the ancestral house', () => {
  it('lies on the island, inside the cemetery and walled all round', () => {
    expect(cemeteryDeep.z0).toBeGreaterThanOrEqual(cemeteryIsland.z0)
    expect(cemeteryZone.z0).toBeLessThanOrEqual(cemeteryDeep.z0)
    for (const fence of [...cemeteryFences, ...cemeteryDeepSolids]) expect(citySolids).toContain(fence)
  })

  it('keeps every spot, lamp and the fireflies inside the wall and walkable', () => {
    const points = [cemeteryFerryLamp, ...cemeteryGroveLamps, cemeterySpots.fireflies, cemeterySpots.ferry,
      cemeterySpots.grove, cemeterySpots.pavilion]
    for (const { x, z } of points) {
      expect(x).toBeGreaterThan(cemeteryDeep.x0 + 1)
      expect(x).toBeLessThan(cemeteryDeep.x1 - 1)
      expect(z).toBeGreaterThan(cemeteryDeep.z0 + 1)
      expect(z).toBeLessThan(cemeteryDeep.z1 - 1)
      expect(free(x, z), `${x},${z}`).toBe(true)
    }
  })

  it('can be walked to from the city', () => {
    for (const spot of [cemeterySpots.pavilion, cemeterySpots.ferry, { x: cemeteryGateX - 20, z: -86 }]) {
      expect(route({ x: -20, z: 29 }, spot, true).length, JSON.stringify(spot)).toBeGreaterThan(0)
    }
  })

  it('keeps its trees, towers and graves off the spots and their lamps', () => {
    const places = [...Object.values(cemeterySpots), cemeteryFerryLamp, ...cemeteryGroveLamps]
    for (const thing of [cemeteryDeepDress.burner, cemeteryDeepDress.kapok, cemeteryDeepDress.stele, cemeteryDeepDress.drum,
      cemeteryDeepDress.shrine, ...cemeteryDeepDress.stupas, ...cemeteryDeepDress.graves]) {
      for (const { x, z } of places) expect(Math.hypot(thing.x - x, thing.z - z), `${thing.x},${thing.z}`).toBeGreaterThan(3)
    }
    // The round gate can be walked through.
    expect(free(cemeteryDeepDress.moonGate.x, cemeteryDeepDress.moonGate.z)).toBe(true)
  })
})
