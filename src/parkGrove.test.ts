import { expect, it } from 'vitest'
import { cityArrival, cityKitePark, parkPlan, parkSouth, route } from './walkmap'

const spots = () => [...parkPlan.trees, ...parkPlan.bushes]
const inside = (r: { x0: number; x1: number; z0: number; z1: number }, p: { x: number; z: number }) => p.x >= r.x0 && p.x <= r.x1 && p.z >= r.z0 && p.z <= r.z1

it('is twice as big: new land to the south that can be walked to', () => {
  expect(cityKitePark.z0 - parkSouth.z0).toBeGreaterThanOrEqual(29)
  for (const to of [{ x: -156, z: -20 }, { x: -156, z: -31 }]) {
    const path = route({ x: -71, z: 30 }, to, true)
    expect(path.length).toBeGreaterThan(0)
    expect(path.at(-1)!.z).toBeCloseTo(to.z, 0)
  }
})

it('is lush in both halves, without planting on a bed, a path, a bench or a person', () => {
  expect(parkPlan.trees.length).toBeGreaterThan(30)
  expect(parkPlan.trees.filter(({ z }) => z < cityKitePark.z0).length).toBeGreaterThan(14)
  expect(parkPlan.trees.filter(({ z }) => z >= cityKitePark.z0).length).toBeGreaterThan(8)
  expect(parkPlan.bushes.length).toBeGreaterThan(40)
  for (const spot of spots()) {
    expect(inside(cityKitePark, spot) || inside({ ...parkSouth, z1: cityKitePark.z0 }, spot), `${spot.x},${spot.z}`).toBe(true)
    for (const bed of Object.values(parkPlan.beds)) expect(Math.hypot((spot.x - bed.x) / (bed.rx + 1), (spot.z - bed.z) / (bed.rz + 1))).toBeGreaterThan(1)
    for (const p of [...parkPlan.path, ...parkPlan.benches, parkPlan.pump, parkPlan.arch, cityArrival('bin'), cityArrival('ong-tu'), cityArrival('park')]) expect(Math.hypot(spot.x - p.x, spot.z - p.z)).toBeGreaterThan(1.2)
  }
})

it('keeps every bed reachable between the trunks', () => {
  for (const bed of Object.values(parkPlan.beds)) {
    const by = { x: bed.x, z: bed.z + bed.rz + 1 }
    expect(route(cityArrival('park'), by, true).length, `${bed.x},${bed.z}`).toBeGreaterThan(0)
  }
})
