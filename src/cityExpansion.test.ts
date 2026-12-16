import { describe, expect, it } from 'vitest'
import {
  cemeteryBridge, cemeteryBridgeRails, cemeteryCryptSolids, cemeteryCrypts, cemeteryDryWell, cemeteryFences,
  cemeteryFogPools, cemeteryGateIn, cemeteryGateX, cemeteryGraves, cemeteryIsland, cemeteryLand, cemeteryLanterns,
  cemeteryMistCurtains, cemeteryPath, cemeteryStele, cemeteryStoneFences, cemeteryWalls, cemeteryWhisperSpots,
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
    expect(route({ x: -20, z: 29 }, { x: cemeteryLand.x0 + 4, z: cemeteryLand.z0 + 4 }, true).length).toBeGreaterThan(0)
    expect(route({ x: cemeteryGateX, z: 0 }, cityStops['nghia-trang'], true).length).toBeGreaterThan(0)
  })

  it('walks into the nursing-home lobby through its east doorway', () => {
    expect(route({ x: -60, z: 28.9 }, { x: -75, z: 28.9 }, true).length).toBeGreaterThan(0)
    expect(route({ x: -20, z: 29 }, { x: -65, z: 27 }, true).length).toBeGreaterThan(0)
  })

  it('turns the cemetery into a maze of low walls, stone fences and built crypts', () => {
    expect(cemeteryWalls.length).toBeGreaterThanOrEqual(10)
    expect(cemeteryStoneFences.length).toBeGreaterThanOrEqual(3)
    expect(cemeteryCrypts.length).toBeGreaterThanOrEqual(2)
    for (const wall of [...cemeteryWalls, ...cemeteryStoneFences]) {
      expect(inPlot(wall), JSON.stringify(wall)).toBe(true)
      expect(citySolids).toContain(wall)
    }
    expect(inPlot(cemeteryDryWell)).toBe(true)
    expect(citySolids).toContain(cemeteryDryWell)
    // The dry well sits apart from the old stone and the old well.
    expect(cemeteryDryWell.x1).toBeLessThan(cemeteryStele.x0)
    expect(cemeteryDryWell.x0).toBeGreaterThan(cemeteryLand.x0)
    for (const shell of cemeteryCrypts) {
      expect(shell.doors.length).toBeGreaterThanOrEqual(2)
      expect(shell.doorways.length).toBe(shell.doors.length)
      expect(shell.interior.x1 - shell.interior.x0).toBeGreaterThan(1.8)
      expect(shell.interior.z1 - shell.interior.z0).toBeGreaterThan(1.8)
      expect(shell.interior.x0).toBeGreaterThan(cemeteryLand.x0)
      expect(shell.interior.x1).toBeLessThan(cemeteryLand.x1)
      expect(shell.interior.z0).toBeGreaterThan(cemeteryLand.z0)
      expect(shell.interior.z1).toBeLessThan(cemeteryLand.z1)
      for (const wall of shell.walls) expect(citySolids).toContain(wall)
      for (const doorway of shell.doorways) expect(regions.open).toContain(doorway)
      expect(regions.open).toContain(shell.interior)
      // The stone coffin stands inside the chamber, with a lane round it.
      expect(shell.interiorWall.x0).toBeGreaterThan(shell.interior.x0)
      expect(shell.interiorWall.x1).toBeLessThan(shell.interior.x1)
      expect(shell.interiorWall.z0).toBeGreaterThan(shell.interior.z0)
      expect(shell.interiorWall.z1).toBeLessThan(shell.interior.z1)
      expect(citySolids).toContain(shell.interiorWall)
    }
    expect(cemeteryCryptSolids.length).toBeGreaterThanOrEqual(cemeteryCrypts.length * 6)
  })

  it('hides a few passages behind curtains of mist the walker passes through', () => {
    expect(cemeteryMistCurtains.length).toBeGreaterThanOrEqual(3)
    for (const curtain of cemeteryMistCurtains) {
      expect(inPlot(curtain)).toBe(true)
      expect(citySolids).not.toContain(curtain)
    }
  })

  it('routes from the gate to every corner of the maze without cutting through a wall', () => {
    const ritualFronts = cemeteryGraves.filter(({ ritual }) => ritual)
      .map((grave) => ({ x: grave.x, z: grave.z - 2.4 }))
    const probes = [
      { x: cemeteryGateIn.x, z: cemeteryGateIn.z },
      { x: cemeteryGateX, z: cemeteryLand.z1 - 1.2 },
      { x: -140.0, z: -35.6 }, // the bowl at the old stone
      { x: -146.5, z: -38.4 }, // the foot of the dry well
      { x: -152.0, z: -25.5 }, // the lane under the gate wall
      { x: -165.0, z: -21.0 }, // the north-west corner
      { x: -115.0, z: -20.0 }, // the north-east corner
      { x: -114.0, z: -45.0 }, // the dead-end east lane
      { x: -164.0, z: -48.0 }, // the south-west corner
      { x: -149.0, z: -50.4 }, // behind the south stone fence
      ...ritualFronts,
      ...cemeteryCrypts.map(({ interior }) => ({ x: interior.x0 + 0.8, z: interior.z0 + 0.5 })),
    ]
    for (const probe of probes) {
      expect(blocked(probe.x, probe.z), `probe ${JSON.stringify(probe)} sits in a wall`).toBe(false)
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
          expect(blocked(x, z), `leg ${leg} cuts through a wall at ${x.toFixed(2)}, ${z.toFixed(2)}`).toBe(false)
        }
      }
    }
  })

  it('stands oil lanterns, pools of mist and whispers along the track', () => {
    expect(cemeteryLanterns.length).toBeGreaterThanOrEqual(6)
    for (const lantern of cemeteryLanterns) {
      expect(lantern.x).toBeGreaterThan(cemeteryLand.x0 + 1)
      expect(lantern.x).toBeLessThan(cemeteryLand.x1 - 1)
      expect(lantern.z).toBeGreaterThan(cemeteryLand.z0 + 1)
      expect(lantern.z).toBeLessThan(cemeteryLand.z1 - 1)
      // Lantern posts stand clear of every wall, tree and tomb.
      expect(blocked(lantern.x, lantern.z), `lantern ${JSON.stringify(lantern)} sits in a solid`).toBe(false)
    }
    expect(cemeteryFogPools.length).toBeGreaterThanOrEqual(4)
    for (const pool of cemeteryFogPools) {
      expect(pool.rx).toBeGreaterThan(1.5)
      expect(pool.rz).toBeGreaterThan(1.5)
      expect(pool.x).toBeGreaterThan(cemeteryLand.x0)
      expect(pool.x).toBeLessThan(cemeteryLand.x1)
      expect(pool.z).toBeGreaterThan(cemeteryLand.z0)
      expect(pool.z).toBeLessThan(cemeteryLand.z1)
    }
    // Whispers surface at the gate, the old stone and the crypts.
    const near = (x: number, z: number, px: number, pz: number, reach: number) =>
      Math.hypot(x - px, z - pz) <= reach
    expect(cemeteryWhisperSpots.some((spot) => near(spot.x, spot.z, cemeteryGateX, cemeteryLand.z1, 1.5))).toBe(true)
    expect(cemeteryWhisperSpots.some((spot) => near(spot.x, spot.z, -140.0, -34.5, 1.5))).toBe(true)
    for (const shell of cemeteryCrypts) {
      const cx = (shell.interior.x0 + shell.interior.x1) / 2
      const cz = (shell.interior.z0 + shell.interior.z1) / 2
      expect(cemeteryWhisperSpots.some((spot) => near(spot.x, spot.z, cx, cz, 2.5))).toBe(true)
    }
    for (const spot of cemeteryWhisperSpots) expect(spot.y).toBeGreaterThan(1)
  })

  it('keeps the dirt track a loop round the maze', () => {
    expect(cemeteryPath.length).toBeGreaterThan(12)
    const first = cemeteryPath[0]
    const last = cemeteryPath[cemeteryPath.length - 1]
    expect(Math.hypot(last.x - first.x, last.z - first.z)).toBeLessThan(5)
    const xs = cemeteryPath.map(({ x }) => x)
    const zs = cemeteryPath.map(({ z }) => z)
    expect(Math.max(...xs) - Math.min(...xs)).toBeGreaterThan(20)
    expect(Math.max(...zs) - Math.min(...zs)).toBeGreaterThan(15)
  })
})
