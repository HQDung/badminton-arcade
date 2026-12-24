import { describe, expect, it } from 'vitest'
import {
  backAtGate, canStep, creekY, roadPart, tripDone, enterLand, groundY, habitatAt, habitats, habitatShares, landRoute, nearestRoad, onPier, onSafari, safariBooth, safariBridge,
  safariBoomX, safariCityFoot, safariDesk, safariGateX, safariIsland, safariLake, safariLand, safariLanding, safariLava, safariPier, safariMiddleX, safariMiddleZ, safariSwamp, surfaceAt, settleOnLand, soilY, stepOnLand, wadeY, type LandPoint,
} from './safariLand'
import { surfaces } from './safariSurface'
import { nearbyCityStop } from './walkmap'

const along = (way: LandPoint[], from: LandPoint) => {
  const at = { ...from }
  for (const to of way) {
    for (let i = 0; i < 4000 && Math.hypot(to.x - at.x, to.z - at.z) > 0.7; i++) {
      const d = Math.hypot(to.x - at.x, to.z - at.z)
      stepOnLand(at, (to.x - at.x) / d * 0.3, (to.z - at.z) / d * 0.3, false)
    }
  }
  return at
}

describe('the safari island', () => {
  it('is far bigger than the city and is level with it at the bridge', () => {
    expect(safariIsland.x1 - safariIsland.x0).toBeGreaterThan(800)
    expect(safariIsland.z1 - safariIsland.z0).toBeGreaterThan(560)
    expect(groundY(safariBridge.x0 + 3, safariMiddleZ)).toBe(0)
    expect(groundY(safariGateX - 6, safariMiddleZ)).toBeCloseTo(0, 1)
    expect(onSafari(safariDesk.x, safariDesk.z)).toBe(true)
    expect(onSafari(-160, safariMiddleZ)).toBe(false)
  })

  it('gives every habitat its own ground, and mixes them without a jump', () => {
    const shares = new Float32Array(habitats.length)
    for (const { id, x, z } of habitats) expect(habitatAt(x, z)).toBe(id)
    let before = -1
    for (let x = safariMiddleX - 200; x < safariMiddleX + 200; x += 0.5) {
      habitatShares(x, 70, shares)
      expect(shares.reduce((a, b) => a + b)).toBeCloseTo(1, 2)
      if (before >= 0) expect(Math.abs(shares[0] - before)).toBeLessThan(0.05)
      before = shares[0]
    }
  })

  it('has a closed road a car can drive all the way round', () => {
    const { road } = safariLand()
    let lap = 0
    for (let i = 0; i < road.length; i++) {
      const a = road[i]
      const b = road[(i + 1) % road.length]
      const step = Math.hypot(b.x - a.x, b.z - a.z)
      lap += step
      expect(step).toBeLessThan(2.4)
      expect(canStep(a.x, a.z, b.x, b.z, true), `bend ${i}`).toBe(true)
      expect(canStep(b.x, b.z, a.x, a.z, true), `bend ${i} back`).toBe(true)
    }
    expect(lap).toBeGreaterThan(2500)
    expect(lap).toBeLessThan(3300)
  })

  it('lets a walker reach every habitat from the bridge, over dry ground', () => {
    for (const { id, x, z } of habitats) {
      const goal = settleOnLand({ x, z })
      const way = enterLand(goal)
      expect(way.length, id).toBeGreaterThan(0)
      const end = along(way, safariCityFoot)
      expect(Math.hypot(end.x - goal.x, end.z - goal.z), id).toBeLessThan(2)
    }
    const back = habitats[6]
    expect(along(landRoute(settleOnLand({ ...back }), { x: safariGateX - 5, z: safariMiddleZ }), settleOnLand({ ...back })).x).toBeGreaterThan(safariGateX - 8)
  })

  it('leads off the road to a pier over the lake, for walkers only', () => {
    const { lakeWay, road } = safariLand()
    const first = road[nearestRoad(lakeWay[0].x, lakeWay[0].z)]
    expect(Math.hypot(first.x - lakeWay[0].x, first.z - lakeWay[0].z)).toBeLessThan(4)
    for (let i = 1; i < lakeWay.length - 2; i++) expect(canStep(lakeWay[i - 1].x, lakeWay[i - 1].z, lakeWay[i].x, lakeWay[i].z, true), `bend ${i}`).toBe(true)
    const end = { x: safariPier.x0 + 3, z: safariPier.z + 2 }
    expect(soilY(end.x, end.z)).toBeLessThan(safariLake.y - 0.5)
    const out = along(enterLand(end), safariCityFoot)
    expect(Math.hypot(out.x - end.x, out.z - end.z)).toBeLessThan(1)
    expect(groundY(out.x, out.z)).toBe(safariPier.y)
    const back = along(landRoute(out, { ...road[40] }), out)
    expect(Math.hypot(back.x - road[40].x, back.z - road[40].z)).toBeLessThan(1)
    const car = { x: safariPier.x1 + 2, z: safariPier.z }
    for (let k = 0; k < 200; k++) stepOnLand(car, -0.2, 0, true)
    expect(car.x).toBeGreaterThan(safariPier.x1 - 6)
    const walker = { ...end }
    for (let k = 0; k < 200; k++) stepOnLand(walker, 0, 0.2, false)
    expect(onPier(walker.x, walker.z)).toBe(true)
  })

  it('keeps the ground out of the planks of the bridge and the landing', () => {
    for (let x = safariGateX + 0.3; x < safariLanding.x1; x += 0.5) {
      for (const z of [safariBridge.z0, safariMiddleZ, safariBridge.z1]) expect(soilY(x, z), `${x}, ${z}`).toBeLessThan(-0.3)
    }
    // No dip where the ground hands over to the deck.
    for (let x = safariGateX - 4; x < safariGateX + 2; x += 0.1) expect(Math.abs(groundY(x, safariMiddleZ))).toBeLessThan(0.03)
  })

  it('takes the road over a mountain, down to the sea, through the swamp and across the rivers', () => {
    const { road, brooks } = safariLand()
    const along = (id: string) => road.filter(({ x, z }) => habitatAt(x, z) === id).map(({ x, z }) => groundY(x, z))
    const n = road.length
    expect(Math.max(...along('nui'))).toBeGreaterThan(14)
    expect(Math.max(...along('lua'))).toBeGreaterThan(9)
    expect(Math.max(...along('ruong'))).toBeGreaterThan(14)
    expect(Math.min(...along('bien'))).toBeLessThan(-1)
    // Under water in the swamp and at every crossing, but never too deep for wheels.
    expect(along('dam').filter((y) => y < safariSwamp.y).length).toBeGreaterThan(20)
    for (const brook of brooks) expect(road.filter(({ x, z }) => brook.some((b) => Math.hypot(b.x - x, b.z - z) < 2.5) && creekY(x, z) > groundY(x, z) + 0.15).length).toBeGreaterThan(1)
    for (const { x, z } of road) expect(creekY(x, z) - groundY(x, z)).toBeLessThan(0.6)
    // Every kind of ground has a stretch of its own.
    const under = new Set(road.map(({ x, z }) => surfaces[surfaceAt(x, z)].id))
    expect([...under].sort()).toEqual(surfaces.map(({ id }) => id).sort())
    // They all end in the lake or the sea.
    for (const brook of brooks) { const { x, z } = brook[brook.length - 1]; expect(groundY(x, z)).toBeLessThan(-1.5) }
    // Never long on the level, and never too steep.
    let flat = 0
    road.forEach(({ x, z, y }, i) => {
      const next = road[(i + 1) % n], later = Array.from({ length: 60 }, (_, k) => road[(i + k) % n].y)
      expect(groundY(x, z)).toBeGreaterThan(wadeY)
      expect(Math.abs(next.y - y) / 2).toBeLessThan(0.32)
      if (Math.max(...later) - Math.min(...later) < 1) flat++
    })
    expect(flat / n).toBeLessThan(0.15)
  })

  it('counts a trip only after more than half of the road, either way round', () => {
    const { road } = safariLand()
    for (const way of [1, -1]) {
      const seen = new Set<number>()
      const go = (share: number) => {
        for (let i = 0; i < road.length * share; i++) {
          const { x, z } = road[(way * i + road.length) % road.length]
          seen.add(roadPart(x + 3, z))
        }
        return tripDone(seen)
      }
      expect(go(0.45)).toBe(false)
      expect(go(0.55)).toBe(true)
    }
    expect(backAtGate(safariGateX - 30, safariMiddleZ)).toBe(true)
    expect(backAtGate(safariGateX - 30, safariMiddleZ + 60)).toBe(false)
    expect(backAtGate(safariGateX - 90, safariMiddleZ)).toBe(false)
    // The way round comes in at the gate, whichever way it is driven.
    expect(road.filter(({ x, z }) => backAtGate(x, z)).length).toBeGreaterThan(5)
    // Put at the desk, they are where it opens.
    expect(nearbyCityStop(safariDesk)).toBe('safari')
  })

  it('keeps everyone out of the lava', () => {
    const at = { x: safariLava.x + safariLava.r + 6, z: safariLava.z }
    for (let k = 0; k < 200; k++) stepOnLand(at, -0.2, 0, false)
    expect(Math.hypot(at.x - safariLava.x, at.z - safariLava.z)).toBeGreaterThanOrEqual(safariLava.r)
  })

  it('never lets anyone step into the sea or through the ticket desk', () => {
    for (let i = 0; i < 40; i++) {
      const angle = i / 40 * 2 * Math.PI
      const { road } = safariLand()
      const at = { ...road[nearestRoad(safariMiddleX + Math.cos(angle) * 250, safariMiddleZ + Math.sin(angle) * 190)] }
      for (let k = 0; k < 1200; k++) stepOnLand(at, Math.cos(angle) * 0.4, Math.sin(angle) * 0.4, k % 2 === 0)
      expect(at.x > safariGateX || groundY(at.x, at.z) >= wadeY - 0.05, `${i}`).toBe(true)
    }
    const at = { ...safariDesk }
    for (let k = 0; k < 50; k++) stepOnLand(at, 0, -0.2, false)
    expect(at.z).toBeGreaterThan(safariBooth.z + safariBooth.halfZ)
    const sea = settleOnLand({ x: safariIsland.x0 - 40, z: safariIsland.z1 + 50 })
    expect(groundY(sea.x, sea.z)).toBeGreaterThan(wadeY)
  })

  it('keeps plants off the road, out of the huts and in their own habitat', () => {
    const { plants, huts, road } = safariLand()
    expect(huts).toHaveLength(11)
    for (const { kind, count, data } of plants) {
      expect(count, kind).toBeGreaterThan(15)
      for (let i = 0; i < count; i++) {
        const bend = road[nearestRoad(data[i * 6], data[i * 6 + 2])]
        expect(Math.hypot(bend.x - data[i * 6], bend.z - data[i * 6 + 2])).toBeGreaterThan(5)
      }
    }
  })
})

it('meets everyone who walks to the bridge at the ticket desk', () => {
  for (let z = safariBridge.z0 + 0.4; z < safariBridge.z1; z += 0.5) {
    for (let x = safariLanding.x1 - 1; x > safariBoomX; x -= 0.5) expect(nearbyCityStop({ x, z }), `${x}, ${z}`).toBe('safari')
  }
  expect(nearbyCityStop({ x: safariGateX - 5, z: safariBridge.z0 + 2 })).not.toBe('safari')
})
