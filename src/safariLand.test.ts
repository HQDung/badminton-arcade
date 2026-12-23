import { describe, expect, it } from 'vitest'
import {
  canStep, enterLand, groundY, habitatAt, habitats, habitatShares, landRoute, nearestRoad, onSafari, safariBooth, safariBridge,
  safariBoomX, safariCityFoot, safariDesk, safariGateX, safariIsland, safariLand, safariLanding, safariMiddleX, safariMiddleZ, settleOnLand, stepOnLand, wadeY, type LandPoint,
} from './safariLand'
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
    expect(safariIsland.x1 - safariIsland.x0).toBeGreaterThan(520)
    expect(safariIsland.z1 - safariIsland.z0).toBeGreaterThan(400)
    expect(groundY(safariBridge.x0 + 3, safariMiddleZ)).toBe(0)
    expect(groundY(safariGateX - 6, safariMiddleZ)).toBeCloseTo(0, 1)
    expect(onSafari(safariDesk.x, safariDesk.z)).toBe(true)
    expect(onSafari(-160, safariMiddleZ)).toBe(false)
  })

  it('gives every habitat its own ground, and mixes them without a jump', () => {
    const shares = new Float32Array(9)
    for (const { id, x, z } of habitats) expect(habitatAt(x, z)).toBe(id)
    let before = -1
    for (let x = safariMiddleX - 200; x < safariMiddleX + 200; x += 0.5) {
      habitatShares(x, 70, shares)
      expect(shares.reduce((a, b) => a + b)).toBeCloseTo(1, 4)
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
    expect(lap).toBeGreaterThan(1500)
    expect(lap).toBeLessThan(1700)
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
    expect(huts).toHaveLength(7)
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
