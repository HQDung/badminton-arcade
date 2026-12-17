import { describe, expect, it } from 'vitest'
import {
  cemeteryAvenue, cemeteryBenches, cemeteryBowl, cemeteryBridge, cemeteryBridgeRails, cemeteryChapel,
  cemeteryColumbarium, cemeteryFences, cemeteryFogPools, cemeteryGateIn, cemeteryGateX, cemeteryGraveStones,
  cemeteryGraves, cemeteryIsland, cemeteryLand, cemeteryLanterns, cemeteryMausoleums, cemeteryMistBanks,
  cemeteryStatues, cemeteryStele,
  cityNorthLand, cityRouteLand, citySolids, cityStops, cityWestLand,
  nearbyCityStop, parkLake, pierDeck, regions, route,
} from './walkmap'
import type { Rect } from './walkmap'

const inPlot = (rect: Rect) => rect.x0 > cemeteryLand.x0 && rect.x1 < cemeteryLand.x1
  && rect.z0 > cemeteryLand.z0 && rect.z1 < cemeteryLand.z1
// Solids of the cemetery, to check no routed leg cuts through a wall.
const plotSolids = citySolids.filter((rect) => rect.x1 > cemeteryIsland.x0 && rect.x0 < cemeteryIsland.x1
  && rect.z1 > cemeteryIsland.z0 && rect.z0 < cemeteryIsland.z1)
const blocked = (x: number, z: number) => plotSolids.some((rect) =>
  x > rect.x0 - 0.2 && x < rect.x1 + 0.2 && z > rect.z0 - 0.2 && z < rect.z1 + 0.2)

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
    expect(cemeteryLand.x1 - cemeteryLand.x0).toBeGreaterThanOrEqual(70)
    expect(cemeteryLand.z1 - cemeteryLand.z0).toBeGreaterThanOrEqual(40)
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
    expect(route({ x: -20, z: 29 }, { x: cemeteryLand.x0 + 4, z: cemeteryLand.z0 + 4 }, true).length).toBeGreaterThan(0)
    expect(route({ x: cemeteryGateX, z: 0 }, cityStops['nghia-trang'], true).length).toBeGreaterThan(0)
  })

  it('walks into the nursing-home lobby through its east doorway', () => {
    expect(route({ x: -60, z: 28.9 }, { x: -75, z: 28.9 }, true).length).toBeGreaterThan(0)
    expect(route({ x: -20, z: 29 }, { x: -65, z: 27 }, true).length).toBeGreaterThan(0)
  })

  it('lays out one open avenue, a chapel and the tombs along the edge', () => {
    // The avenue runs straight from the gate to the chapel, wide and clear.
    expect(cemeteryAvenue.x0).toBeLessThan(cemeteryGateX)
    expect(cemeteryAvenue.x1).toBeGreaterThan(cemeteryGateX)
    expect(cemeteryAvenue.x1 - cemeteryAvenue.x0).toBeGreaterThanOrEqual(6)
    expect(cemeteryChapel.z1).toBe(cemeteryAvenue.z0)
    expect(cemeteryChapel.z0).toBe(cemeteryLand.z0)
    expect(cemeteryChapel.x0).toBeGreaterThan(cemeteryLand.x0)
    expect(cemeteryChapel.x1).toBeLessThan(cemeteryLand.x1)
    expect(citySolids).toContain(cemeteryChapel)
    for (const tomb of [...cemeteryMausoleums, ...cemeteryColumbarium]) {
      expect(inPlot(tomb), JSON.stringify(tomb)).toBe(true)
      expect(citySolids).toContain(tomb)
    }
    // Graves and street furniture stand back off the avenue, never in it.
    const inAvenue = (rect: Rect) => rect.x1 > cemeteryAvenue.x0 && rect.x0 < cemeteryAvenue.x1
      && rect.z1 > cemeteryAvenue.z0 && rect.z0 < cemeteryAvenue.z1
    for (const stone of cemeteryGraveStones) expect(inAvenue(stone)).toBe(false)
    for (const bench of [...cemeteryBenches, ...cemeteryStatues]) expect(inAvenue(bench)).toBe(false)
    // The old stone with the bowl stays inside the plot, by the gate walk.
    expect(inPlot(cemeteryStele)).toBe(true)
    expect(citySolids).toContain(cemeteryStele)
    expect(cemeteryBowl.x).toBeGreaterThan(cemeteryStele.x1)
    expect(cemeteryBowl.z).toBeGreaterThan(cemeteryStele.z0)
    expect(cemeteryBowl.z).toBeLessThan(cemeteryStele.z1)
  })

  it('routes from the gate down the avenue and across the lawns without cutting through a wall', () => {
    const probes = [
      { x: cemeteryGateIn.x, z: cemeteryGateIn.z },
      { x: cemeteryBowl.x, z: cemeteryBowl.z + 1.6 },
      { x: -140.0, z: -46.9 }, // chapel steps, south of the reflecting pool
      { x: -161.0, z: -33.0 }, // west end of the cross walk
      { x: -119.0, z: -33.0 }, // east end of the cross walk
      { x: -168.0, z: -21.0 }, // north-west corner of the lawns
      { x: -112.0, z: -21.0 }, // north-east corner of the lawns
      { x: -170.5, z: -48.0 }, // south-west corner, before the columbarium
      { x: -109.5, z: -48.0 }, // south-east corner, before the columbarium
      ...cemeteryGraves.filter(({ ritual }) => ritual).map((grave) => ({ x: grave.x, z: grave.z - 2.2 })),
    ]
    for (const probe of probes) {
      expect(blocked(probe.x, probe.z), `probe ${JSON.stringify(probe)} sits in a solid`).toBe(false)
      const path = route(cemeteryGateIn, probe, true)
      expect(path.length, `no route to ${JSON.stringify(probe)}`).toBeGreaterThan(0)
      const legs = [cemeteryGateIn, ...path]
      for (let leg = 1; leg < legs.length; leg++) {
        const a = legs[leg - 1]
        const b = legs[leg]
        const steps = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.1))
        for (let step = 0; step <= steps; step++) {
          const t = step / steps
          const x = a.x + (b.x - a.x) * t
          const z = a.z + (b.z - a.z) * t
          expect(blocked(x, z), `leg ${leg} cuts through a solid at ${x.toFixed(2)}, ${z.toFixed(2)}`).toBe(false)
        }
      }
    }
  })

  it('stands oil lanterns and banks of mist along the walks, clear of the path', () => {
    expect(cemeteryLanterns.length).toBeGreaterThanOrEqual(6)
    for (const lantern of cemeteryLanterns) {
      expect(lantern.x).toBeGreaterThan(cemeteryLand.x0 + 1)
      expect(lantern.x).toBeLessThan(cemeteryLand.x1 - 1)
      expect(lantern.z).toBeGreaterThan(cemeteryLand.z0 + 1)
      expect(lantern.z).toBeLessThan(cemeteryLand.z1 - 1)
      // Ignore the lantern's own pole: check it against everything else.
      const otherSolids = plotSolids.filter((rect) => rect.x1 - rect.x0 > 0.4 || rect.z1 - rect.z0 > 0.4)
      const inOther = otherSolids.some((rect) => lantern.x > rect.x0 - 0.2 && lantern.x < rect.x1 + 0.2
        && lantern.z > rect.z0 - 0.2 && lantern.z < rect.z1 + 0.2)
      expect(inOther, `lantern ${JSON.stringify(lantern)} sits in a solid`).toBe(false)
    }
    // Mist hangs over the walks, never as a solid.
    expect(cemeteryMistBanks.length).toBeGreaterThanOrEqual(6)
    for (const bank of cemeteryMistBanks) {
      expect(bank.x).toBeGreaterThan(cemeteryLand.x0)
      expect(bank.x).toBeLessThan(cemeteryLand.x1)
      expect(bank.z).toBeGreaterThan(cemeteryLand.z0)
      expect(bank.z).toBeLessThan(cemeteryLand.z1)
    }
    expect(cemeteryFogPools.length).toBeGreaterThanOrEqual(3)
    for (const pool of cemeteryFogPools) {
      expect(pool.rx).toBeGreaterThan(1.5)
      expect(pool.rz).toBeGreaterThan(1.5)
      expect(pool.x).toBeGreaterThan(cemeteryLand.x0)
      expect(pool.x).toBeLessThan(cemeteryLand.x1)
      expect(pool.z).toBeGreaterThan(cemeteryLand.z0)
      expect(pool.z).toBeLessThan(cemeteryLand.z1)
    }
  })
})
