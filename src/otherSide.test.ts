import { describe, expect, it } from 'vitest'
import { farGate } from './gateLayout'
import { otherX, areaAt, areas, bedSide, crossing, garden, house, houseCeiling, houseShelf, insideHouse, levelTable, onOtherSide, otherGate, otherRoute, otherSolids, otherStep, standGround, ways } from './otherSide'
import { cameraCeiling, constrain, inRoofedRoom, playerRadius, route, walkStep, walkSurfaceY, type Point, type Rect } from './walkmap'

const apart = (at: Point, r: Rect) => Math.hypot(Math.max(r.x0 - at.x, 0, at.x - r.x1), Math.max(r.z0 - at.z, 0, at.z - r.z1))
/** Walks a route in steps of 5 cm; returns where it ends. */
function follow(from: Point, path: Point[]) {
  let at = { ...from }
  for (const goal of path) for (let i = 0; i < 2000 && Math.hypot(goal.x - at.x, goal.z - at.z) > 0.01; i++) {
    const long = Math.hypot(goal.x - at.x, goal.z - at.z), step = Math.min(0.05, long)
    at = otherStep(at.x + (goal.x - at.x) / long * step, at.z + (goal.z - at.z) / long * step)
  }
  return at
}

describe('the way through the gate', () => {
  it('stepping through swaps worlds and keeps the way', () => {
    const over = crossing({ x: farGate.x + 0.4, z: farGate.z + 0.1 }, { x: farGate.x + 0.4, z: farGate.z - 0.1 })!
    expect(over.side).toBe('other')
    expect(over.x).toBeCloseTo(otherGate.x + 0.4, 5)
    expect(over.z).toBeCloseTo(otherGate.z - 0.1, 5)
    const back = crossing({ x: otherGate.x - 0.3, z: -0.1 }, { x: otherGate.x - 0.3, z: 0.1 })!
    expect(back.side).toBe('city')
    expect(back.x).toBeCloseTo(farGate.x - 0.3, 5)
    // Not a hair's breadth is lost, so nothing jumps.
    expect(back.z).toBeCloseTo(farGate.z + 0.1, 5)
    // Standing still where one comes out changes nothing.
    for (const at of [over, back]) expect(crossing(at, at)).toBeNull()
  })

  it('lets whoever stands right under the arch go on', () => {
    expect(crossing({ x: otherGate.x, z: 0 }, { x: otherGate.x, z: 0.05 })?.side).toBe('city')
    expect(crossing({ x: farGate.x, z: farGate.z }, { x: farGate.x, z: farGate.z - 0.05 })?.side).toBe('other')
    // Turning back there changes nothing, and neither does the sea far behind the gate.
    expect(crossing({ x: otherGate.x, z: 0 }, { x: otherGate.x, z: -0.05 })).toBeNull()
    expect(crossing({ x: farGate.x, z: farGate.z - 20 }, { x: farGate.x, z: farGate.z - 20.1 })).toBeNull()
  })

  it('only the arch leads through', () => {
    expect(crossing({ x: farGate.x + 4, z: farGate.z + 0.1 }, { x: farGate.x + 4, z: farGate.z - 0.1 })).toBeNull()
    expect(crossing({ x: farGate.x, z: farGate.z + 1 }, { x: farGate.x + 0.3, z: farGate.z + 0.5 })).toBeNull()
    expect(crossing({ x: otherGate.x + 9, z: -0.1 }, { x: otherGate.x + 9, z: 0.1 })).toBeNull()
    expect(onOtherSide(farGate.x)).toBe(false)
    expect(onOtherSide(otherGate.x)).toBe(true)
  })

  it('comes within reach of a walker on both sides', () => {
    const at = walkStep({ x: farGate.x, z: farGate.z + 0.05 }, farGate.x, farGate.z - 0.1, true)
    expect(crossing({ x: farGate.x, z: farGate.z + 0.05 }, at)?.side).toBe('other')
    const out = walkStep({ x: otherGate.x, z: -0.05 }, otherGate.x, 0.1, true)
    expect(crossing({ x: otherGate.x, z: -0.05 }, out)?.side).toBe('city')
  })
})

describe('the house on the other side', () => {
  it('can be walked from end to end', () => {
    const gate = { x: otherGate.x, z: -1.5 }
    for (const room of house.rooms) for (let x = room.x0 + 0.5; x < room.x1; x += 1.3) for (let z = room.z0 + 0.5; z < room.z1; z += 1.3) {
      if (otherSolids.some((r) => apart({ x, z }, r) < playerRadius + 0.02)) continue
      const end = follow(gate, otherRoute(gate, { x, z }))
      expect(Math.hypot(end.x - x, end.z - z), `${x}, ${z}`).toBeLessThan(0.05)
    }
    for (const spot of [bedSide, levelTable, houseShelf, { x: otherGate.x, z: -70 }, ...areas.map(({ lamp }) => lamp)]) {
      const path = otherRoute(gate, spot)
      expect(path.length).toBeGreaterThan(0)
      const end = follow(gate, path)
      expect(Math.hypot(end.x - spot.x, end.z - spot.z), `${spot.x}, ${spot.z}`).toBeLessThan(1)
    }
  })

  it('has walls that hold', () => {
    const { outer } = house, middle = { x: otherX - 12, z: -22 }
    for (const [from, dx, dz] of [
      [{ x: outer.x0 - 2, z: -20 }, 0.1, 0], [{ x: outer.x1 + 2, z: -20 }, -0.1, 0], [{ x: otherX - 13.5, z: outer.z0 - 1.5 }, 0, 0.1], [{ x: otherX + 13.5, z: outer.z1 + 1.5 }, 0, -0.1],
    ] as const) {
      let at: Point = { ...from }
      for (let i = 0; i < 200; i++) at = otherStep(at.x + dx, at.z + dz)
      expect(insideHouse(at.x, at.z), `${from.x}, ${from.z}`).toBe(false)
    }
    let at: Point = { ...middle }
    for (let i = 0; i < 200; i++) at = otherStep(at.x - 0.1, at.z)
    expect(insideHouse(at.x, at.z)).toBe(true)
  })

  it('has a ceiling, and only indoors', () => {
    for (const { x0, x1, z0, z1 } of house.rooms) {
      const top = houseCeiling((x0 + x1) / 2)
      expect(inRoofedRoom((x0 + x1) / 2, (z0 + z1) / 2)).toBe(true)
      expect(cameraCeiling((x0 + x1) / 2, (z0 + z1) / 2, true)).toBeLessThan(top)
      expect(top).toBeGreaterThan(4.5)
    }
    for (const at of [{ x: 400, z: -33.6 }, { x: 400, z: -4 }, { x: 400, z: -50 }]) {
      expect(inRoofedRoom(at.x, at.z)).toBe(false)
      expect(cameraCeiling(at.x, at.z, true)).toBe(Infinity)
    }
  })
})

describe('the land round it', () => {
  it('gives every way of the zombies room, right up to the gate', () => {
    expect(ways).toHaveLength(3)
    for (const way of ways) {
      for (let i = 1; i < way.length; i++) for (let t = 0; t <= 1; t += 0.05) {
        const at = { x: way[i - 1].x + (way[i].x - way[i - 1].x) * t, z: way[i - 1].z + (way[i].z - way[i - 1].z) * t }
        for (const r of otherSolids) expect(apart(at, r), `${at.x.toFixed(1)}, ${at.z.toFixed(1)}`).toBeGreaterThan(0.29)
      }
      const end = way[way.length - 1]
      expect(Math.hypot(end.x - otherGate.x, end.z - otherGate.z)).toBeLessThan(0.4)
    }
    // Three straight lanes, the middle one first, each by a front and a back door of its own.
    expect(ways.map((way) => way.filter(({ z }) => z > -70 && z < -8).map(({ x }) => x - otherX))).toEqual([0, -10, 10].map((x) => expect.arrayContaining([x])))
    for (const way of ways) expect(new Set(way.filter(({ z }) => z > -70 && z < -8).map(({ x }) => x)).size).toBe(1)
    expect(ways.every((way) => way.some((at) => insideHouse(at.x, at.z)))).toBe(true)
  })

  it('keeps every step, tap and route on its own side', () => {
    const from = { x: 400, z: -5 }
    expect(walkStep(from, 400.1, -5, true)).toEqual({ x: 400.1, z: -5 })
    const tapped = constrain({ x: 900, z: -200 }, true)
    expect(onOtherSide(tapped.x)).toBe(true)
    expect(route(from, { x: 410, z: -5 }, true).every((p) => onOtherSide(p.x))).toBe(true)
    expect(walkSurfaceY(400, -5)).toBeLessThan(0.2)
    expect(standGround.x1 - standGround.x0).toBeGreaterThan(30)
    // A route to the city from over there leads to the gate, and the other way round.
    expect(route(from, { x: -47, z: 0 }, true).at(-1)!.z).toBeGreaterThan(-0.2)
    expect(route({ x: -140, z: -20 }, from, true).at(-1)!.z).toBeLessThan(farGate.z)
  })
})

describe('a seat worth holding', () => {
  it('is a high house of three bays joined by doors, at the back of a long garden', () => {
    const { outer, rooms, doorways, hall } = house
    expect((outer.x1 - outer.x0) * (outer.z1 - outer.z0)).toBeLessThan(500)
    expect(rooms).toHaveLength(3)
    // Two doors in each wall between the bays, so that one gets from lane to lane indoors.
    for (const side of [-1, 1]) expect(doorways.filter(({ x0, x1 }) => Math.abs((x0 + x1) / 2 - otherX - side * hall) < 0.01)).toHaveLength(2)
    for (const { x0, x1, z0, z1 } of doorways) expect(Math.max(x1 - x0, z1 - z0)).toBeGreaterThanOrEqual(3)
    expect(outer.z0 - garden.z0).toBeGreaterThanOrEqual(30)
    for (const x of [-10, 0, 10]) expect(houseCeiling(otherX + x)).toBeGreaterThan(6)
  })

  it('has a lane to hold for each way, with its lamp on it, in the garden', () => {
    expect(areas.map(({ id }) => id)).toEqual(['hall', 'left', 'right'])
    areas.forEach(({ lamp }, i) => {
      expect(areaAt(lamp.x, lamp.z)).toBe(i)
      expect(lamp.z).toBeGreaterThan(house.outer.z1)
      // It stands in the middle of its way, and blocks nobody.
      expect(otherSolids.some((r) => apart({ x: lamp.x, z: lamp.z }, r) === 0)).toBe(false)
      expect(ways[i].some((at) => at.x === lamp.x)).toBe(true)
    })
    expect(areaAt(otherGate.x, -3)).toBe(-1)
    expect(areaAt(otherX, -70)).toBe(-1)
    ways.forEach((way, i) => expect(way.filter(({ z }) => z > -62 && z < -8).every((at) => areaAt(at.x, at.z) === i)).toBe(true))
  })

  it('leaves room to walk: nothing else stands within a metre of the middle of a way', () => {
    for (const way of ways) for (let i = 1; i < way.length; i++) for (let t = 0; t <= 1; t += 0.05) {
      const at = { x: way[i - 1].x + (way[i].x - way[i - 1].x) * t, z: way[i - 1].z + (way[i].z - way[i - 1].z) * t }
      for (const r of otherSolids) expect(apart(at, r), `${at.x.toFixed(1)}, ${at.z.toFixed(1)}`).toBeGreaterThan(0.95)
    }
  })
})
