import { describe, expect, it } from 'vitest'
import { concertBridge, concertStageLot } from './games/tuan-tour/layout'
import { stadiumBack, stadiumHalfWidth } from './stadiumLayout'
import { festivalZ, dockSurfaceY, gangwayStartX, gangwayEndX, shipDeckY, mooredShipWidthScale, walkSurfaceY, advanceWalkRoute, binPatrol, blockers, cameraCeiling, inRoofedRoom, cemeteryIsland, cityBridge, cityBuildingFootprints, cityDoorwayAt, cityEnterables, cityProps, citySolids, cityStops, clipCamera, clipKamehameha, clubStops, coastalBalcony, coastalLookout, fishingSpot, nearFishingSpot, constrain, insideFoyer, houseSolids, nearbyCityStop, nearbyStall, nearbyStop, plaza, raceCameraBlockers, route, segmentOnWalkableGround, shelter, routeToStall, scenery, setFestivalCrane, shipDeck, shipEntry, shipGangway, shipMooring, onShipDeck, sideAisles, singlesGate, solids, stalls, startInside, startOutside, terrace, wallZ, type CityStop, type Point } from './walkmap'
import { cityLanes, cityLots } from './cityPlan'
import { lionRock, safariBoomX, safariLand, safariMiddleZ, setSafariOpen } from './safariLand'
import { ARENA, arenaSurfaceAt } from './games/wheelchair-race'
import { craneFootprint, fromDock, toDockX, toDockZ, wharfBridge, wharfDeck, wharfJetty, wharfSolids, wharfShoreX } from './wharfLayout'

const insideSolid = (p: Point, open: boolean) => solids[open ? 'open' : 'closed'].some((r) =>
  p.x > r.x0 - 0.299 && p.x < r.x1 + 0.299 && p.z > r.z0 - 0.299 && p.z < r.z1 + 0.299)

// Same stepping the lobby does: head to a waypoint, constrain every step.
function walk(from: Point, goal: Point, open: boolean, path = route(from, goal, open)) {
  const at = { ...from }
  let steps = 0
  for (const target of path) {
    while (Math.hypot(target.x - at.x, target.z - at.z) > 0.05 && steps++ < 4000) {
      const d = Math.hypot(target.x - at.x, target.z - at.z)
      const k = Math.min(0.1, d) / d
      at.x += (target.x - at.x) * k
      at.z += (target.z - at.z) * k
      constrain(at, open)
      expect(insideSolid(at, open)).toBe(false)
    }
  }
  return at
}

// Same stepping the lobby uses for waypoint trips: 60 fps frames at 4x speed
// until the route runs out. Returns the final position; a stuck walker stops
// meters short because advanceWalkRoute drops the waypoints after 0.4 s blocked.
function walkTrip(from: Point, to: Point, maxSeconds = 90) {
  const at = { ...from }
  const trip = { waypoints: route(at, to, true), blockedFor: 0 }
  expect(trip.waypoints.length, 'route must exist').toBeGreaterThan(0)
  let elapsed = 0
  while (trip.waypoints.length > 0 && elapsed < maxSeconds) {
    advanceWalkRoute(at, trip, 1 / 60, true, 4)
    elapsed += 1 / 60
  }
  return at
}

// The lobby calls a trip arrived within 1.2 m of the final waypoint.
const arrivedAt = (at: Point, goal: Point) => Math.hypot(at.x - goal.x, at.z - goal.z) <= 1.2

describe('walkmap', () => {
  it.each([-1, 1])('walks across corner %s, reaches the rear rail and returns to the foyer', (side) => {
    const aisle = sideAisles[side < 0 ? 0 : 1]
    const inner = side < 0 ? -aisle.x1 : aisle.x0
    const corner = { x: side * 10.25, z: 17.8 }
    const outerCorner = { x: side * 12, z: 15.2 }
    const rear = { x: side * 16.0, z: stadiumBack - 0.1 }
    const at = { ...startOutside }
    for (const to of [corner, outerCorner, rear, corner, startInside, startOutside]) {
      const trip = { waypoints: route(at, to, true), blockedFor: 0 }
      for (let frame = 0; frame < 140 && trip.waypoints.length; frame++) {
        advanceWalkRoute(at, trip, 0.25, true)
        expect(insideSolid(at, true)).toBe(false)
      }
      expect(at.x).toBeCloseTo(to.x, 2)
      expect(at.z).toBeCloseTo(to.z, 2)
    }
    // Joystick steps can move directly across the shoulder/aisle join.
    for (let x = 12; x <= 15; x += 0.1) {
      expect(constrain({ x: side * x, z: 15.2 }, true)).toEqual({ x: side * x, z: 15.2 })
    }
    expect(constrain({ x: side * (inner - 0.2), z: 10 }, true).x).toBeCloseTo(side * inner)
    expect(constrain({ x: rear.x, z: aisle.z0 - 1 }, true).z).toBe(aisle.z0)
    expect(constrain({ x: side * (plaza.x1 + 1), z: rear.z }, true).x).toBe(side * (plaza.x1 - 0.65))
    expect(insideFoyer(corner.x, corner.z)).toBe(false)
    expect(clipCamera(outerCorner, { x: 0, z: -4 }, true)).toBeLessThan(0.5)
    expect(clipCamera({ x: side * (stadiumHalfWidth + 0.9), z: 10 }, { x: -side * 4, z: 0 }, true)).toBeLessThan(0.1)
    expect(clipCamera(rear, { x: 0, z: -4 }, true)).toBeLessThan(0.2)
    expect(clipCamera(rear, { x: side * 5, z: 0 }, true)).toBeLessThan(0.6)
  })

  it('walks smoothly out onto the coastal lookout balcony and returns to the hall without getting stuck', () => {
    const out = walk(startOutside, coastalLookout, true)
    expect(out.x).toBeGreaterThanOrEqual(coastalBalcony.x0)
    expect(out.x).toBeLessThanOrEqual(coastalBalcony.x1)
    expect(out.x).toBeCloseTo(coastalLookout.x, 1)
    expect(out.z).toBeCloseTo(coastalLookout.z, 1)
    const back = walk(out, startInside, true)
    expect(back).toMatchObject({ x: expect.closeTo(startInside.x, 1), z: expect.closeTo(startInside.z, 1) })
  })

  it('walks to the fishing marker and can board the ship from there', () => {
    const spot = walk(startOutside, fishingSpot, true)
    expect(spot).toMatchObject({ x: expect.closeTo(fishingSpot.x, 1), z: expect.closeTo(fishingSpot.z, 1) })
    expect(nearFishingSpot(spot)).toBe(true)
    expect(nearFishingSpot(coastalLookout)).toBe(false)
    expect(nearFishingSpot({ x: fishingSpot.x, z: fishingSpot.z + 1.8 })).toBe(false)
    expect(walk(spot, shipEntry, true)).toMatchObject({ x: expect.closeTo(shipEntry.x, 1), z: expect.closeTo(shipEntry.z, 1) })
  })

  it('joins the dock and deck with a continuous rising gangway', () => {
    const { z } = shipEntry
    const mid = (gangwayStartX + gangwayEndX) / 2
    expect(walkSurfaceY(gangwayStartX - 0.01, z - 3.4)).toBe(dockSurfaceY)
    expect(walkSurfaceY(mid, z - 3.4)).toBeCloseTo((dockSurfaceY + shipDeckY) / 2)
    expect(walkSurfaceY(gangwayEndX, z - 3.4)).toBeCloseTo(shipDeckY)
    expect(walkSurfaceY(shipEntry.x, z)).toBe(shipDeckY)
  })

  it('boards across the dock gangway, avoids the deck net and can return to the court hall', () => {
    const trip = route(startOutside, shipEntry, true)
    const dock = trip.find((point) => point.x === coastalBalcony.x1)
    expect(dock?.z).toBeGreaterThan(shipGangway.z0)
    expect(dock?.z).toBeLessThan(shipGangway.z1)
    const arrived = walk(startOutside, shipEntry, true, trip)
    expect(onShipDeck(arrived)).toBe(true)
    expect(arrived).toMatchObject({ x: expect.closeTo(shipEntry.x, 1), z: expect.closeTo(shipEntry.z, 1) })
    expect(walk(arrived, startInside, true)).toMatchObject({ x: expect.closeTo(startInside.x, 1), z: expect.closeTo(startInside.z, 1) })
    expect(constrain({ x: shipDeck.x1 + 2, z: shipEntry.z }, true).x).toBe(shipDeck.x1)
  })

  it('walks from the forecourt through the door to the singles gate', () => {
    const end = walk(startOutside, singlesGate, true)
    expect(Math.hypot(end.x - singlesGate.x, end.z - singlesGate.z)).toBeLessThan(0.1)
  })

  it('walks back out through the door from the foyer', () => {
    const end = walk(singlesGate, startOutside, true)
    expect(Math.hypot(end.x - startOutside.x, end.z - startOutside.z)).toBeLessThan(0.1)
  })

  it('loops through both counters and can take the singles court shortcut from the stringing counter', () => {
    const juice = walk(startOutside, stalls.juice, true, routeToStall(startOutside, 'juice'))
    expect(juice).toMatchObject({ x: expect.closeTo(stalls.juice.x, 1), z: expect.closeTo(stalls.juice.z, 1) })
    const strings = walk(juice, stalls.strings, true, routeToStall(juice, 'strings'))
    expect(strings).toMatchObject({ x: expect.closeTo(stalls.strings.x, 1), z: expect.closeTo(stalls.strings.z, 1) })
    const gate = walk(strings, singlesGate, true)
    expect(gate).toMatchObject({ x: expect.closeTo(singlesGate.x, 1), z: expect.closeTo(singlesGate.z, 1) })
  })

  it('reaches the same interaction range at 1 Hz and 60 Hz, including from the other counter', () => {
    for (const [from, stall] of [[startOutside, 'strings'], [stalls.juice, 'strings'], [stalls.strings, 'juice']] as const) {
      const arrivals = [1 / 60, 1].map((frame) => {
        const at = { ...from }
        const walk = { waypoints: routeToStall(at, stall), blockedFor: 0 }
        for (let elapsed = 0; elapsed < 5 && walk.waypoints.length > 0; elapsed += frame) {
          advanceWalkRoute(at, walk, frame, true)
          expect(insideSolid(at, true)).toBe(false)
        }
        expect(walk.waypoints).toHaveLength(0)
        expect(nearbyStall(at)).toBe(stall)
        return at
      })
      expect(arrivals[0].x).toBeCloseTo(arrivals[1].x, 3)
      expect(arrivals[0].z).toBeCloseTo(arrivals[1].z, 3)
    }
  })

  it('reaches both wings and the court without getting stuck on forecourt furniture', () => {
    const destinations = [clubStops.records, { x: -12.7, z: 35.8 }, { x: 12.7, z: 35.8 }, clubStops.replay, singlesGate]
    const at = { ...startOutside }
    for (const to of destinations) {
      const trip = { waypoints: route(at, to, true), blockedFor: 0 }
      expect(trip.waypoints.length).toBeGreaterThan(0)
      for (let frame = 0; frame < 40 && trip.waypoints.length; frame++) {
        advanceWalkRoute(at, trip, 0.5, true)
        expect(insideSolid(at, true)).toBe(false)
      }
      expect(at.x).toBeCloseTo(to.x, 2)
      expect(at.z).toBeCloseTo(to.z, 2)
      if (to === clubStops.records) expect(nearbyStop(at)).toBe('records')
      if (to === clubStops.replay) expect(nearbyStop(at)).toBe('replay')
    }
  })

  it('keeps the entrance path clear and routes around the flower beds and bicycle rack', () => {
    for (const x of [-1.35, 0, 1.35]) {
      expect(walk({ x, z: startOutside.z }, { x, z: 25 }, true)).toMatchObject({
        x: expect.closeTo(x, 1),
        z: expect.closeTo(25, 1),
      })
    }
    for (const rect of [...scenery.flowerBeds, scenery.bike]) {
      const x = (rect.x0 + rect.x1) / 2
      const from = { x, z: rect.z1 + 1 }
      const to = { x, z: rect.z0 - 1 }
      expect(walk(from, to, true)).toMatchObject({ x: expect.closeTo(x, 1), z: expect.closeTo(to.z, 1) })
    }
  })

  it('takes a new destination while the player is between the doors', () => {
    const doorway = { x: 0.73, z: 19.45 }
    const wing = { x: 12, z: 22 }
    expect(walk(doorway, wing, true)).toMatchObject({ x: expect.closeTo(wing.x, 1), z: expect.closeTo(wing.z, 1) })
    expect(walk(wing, doorway, true)).toMatchObject({ x: expect.closeTo(doorway.x, 1), z: expect.closeTo(doorway.z, 1) })
  })

  it('matches camera limits to the canopy, pavilion and outer rail', () => {
    expect(cameraCeiling(0, 22, true)).toBeLessThan(3.6)
    expect(cameraCeiling(clubStops.replay.x, shelter.z1 - 0.2, true)).toBeLessThan(3)
    expect(cameraCeiling(0, startOutside.z, true)).toBe(Infinity)
    expect(clipCamera({ x: 5, z: plaza.z1 - 1 }, { x: 0, z: 4 }, true)).toBeLessThan(0.2)
  })

  it('stops at a blocked target without crossing the counter after a long frame', () => {
    const at = { ...stalls.strings }
    const walk = { waypoints: [{ x: at.x, z: stalls.strings.counterZ }], blockedFor: 0 }
    advanceWalkRoute(at, walk, 5, true)
    expect(walk.waypoints).toHaveLength(0)
    expect(insideSolid(at, true)).toBe(false)
    expect(nearbyStall(at)).toBe('strings')
  })

  it('cannot cross the facade away from the door', () => {
    const point = constrain({ x: 4, z: wallZ }, true)
    expect(point.z === wallZ).toBe(false)
    expect(point.z < 18.8 || point.z > 19.8).toBe(true)
    const closed = constrain({ x: 0, z: 30 }, false)
    expect(closed.z).toBeLessThanOrEqual(18.7)
  })

  it('pushes the player out of columns, chairs and door leaves', () => {
    for (const rect of [...scenery.columns, ...scenery.chairs, ...scenery.leaves]) {
      const point = constrain({ x: (rect.x0 + rect.x1) / 2, z: (rect.z0 + rect.z1) / 2 }, true)
      expect(insideSolid(point, true)).toBe(false)
    }
  })

  it('keeps the start spots walkable', () => {
    for (const [spot, open] of [[startInside, false], [startOutside, true]] as const) {
      const point = constrain({ ...spot }, open)
      expect(point).toEqual(spot)
    }
  })

  it.each([
    ['cột sảnh', scenery.columns[1]],
    ['cột mái đón', scenery.posts[1]],
    ['cột mái bên hông', scenery.shelterPosts[0]],
  ] as const)('stops before %s and can move away when the player is next to it', (_, post) => {
    const center = { x: (post.x0 + post.x1) / 2, z: (post.z0 + post.z1) / 2 }
    const from = { x: center.x, z: center.z - 1.42 }
    const delta = { x: 0, z: 1.42 }
    expect(constrain({ ...from }, true)).toEqual(from)
    const reach = clipCamera(from, delta, true)
    expect(reach).toBeGreaterThan(0)
    expect(from.z + reach * delta.z).toBeLessThan(post.z0)
    expect(clipCamera(from, delta, false)).toBe(1)

    const beside = { x: center.x, z: post.z0 - 0.3 }
    expect(constrain({ ...beside }, true)).toEqual(beside)
    const inward = clipCamera(beside, { x: 0, z: 1 }, true)
    expect(inward).toBeGreaterThan(0)
    expect(inward).toBeLessThan(0.1)
    expect(clipCamera(beside, { x: 0, z: -1 }, true)).toBe(1)
    expect(clipCamera(beside, { x: 0.1, z: 0 }, true)).toBe(1)
  })

  it('keeps the camera out of crowns without blocking the walking path beneath them', () => {
    const from = { x: -15.2, z: 32.3 }
    const towardTree = { x: -3.8, z: 0 }
    expect(clipCamera(from, towardTree, true)).toBeLessThan(0.33)
    expect(constrain({ x: -16.4, z: 32.3 }, true)).toEqual({ x: -16.4, z: 32.3 })
    expect(clipCamera({ x: 15.2, z: 26 }, { x: 3.8, z: 0 }, true)).toBeGreaterThan(0.75)
  })

  it('clips the Grand Prix chase camera against the houses', () => {
    // Trees keep to the stadium's west side, off the entrance path and its sightline.
    for (const tree of cityProps.trees) expect(tree.x).toBeLessThan(-66)
    const house = houseSolids[0]
    const from = { x: house.x0 - 1.6, z: (house.z0 + house.z1) / 2 }
    const delta = { x: 6, z: 0 }
    expect(clipCamera(from, delta, true)).toBe(1)
    expect(clipCamera(from, delta, true, false, raceCameraBlockers)).toBeLessThan(0.6)
  })

  it('pulls the camera in against walls and leaves open space alone', () => {
    expect(clipCamera({ x: 8, z: 12 }, { x: 6, z: 0 }, true)).toBeCloseTo(0.683, 2)
    for (const side of [-1, 1]) {
      expect(clipCamera({ x: side * 14, z: 21 }, { x: -side * 5, z: -4 }, true)).toBe(1)
      expect(clipCamera({ x: side * 14, z: 21 }, { x: -side * 5, z: -5 }, true)).toBeCloseTo(0.91, 2)
    }
    expect(clipCamera({ x: 0, z: 12 }, { x: 0, z: 5 }, true)).toBe(1)
    expect(clipCamera({ x: 0, z: 12 }, { x: 0, z: 9 }, false)).toBeCloseTo(0.749, 2)
    expect(clipCamera({ x: 0, z: 12 }, { x: 0, z: 9 }, true)).toBe(1)
    expect(clipCamera({ x: 0, z: 12 }, { x: 0, z: 9 }, true, true)).toBeCloseTo(0.766, 2)
    expect(clipCamera({ x: 5, z: 12 }, { x: 0, z: 9 }, true)).toBeCloseTo(0.67, 2)
  })

  it.each([-1, 1])('keeps the foyer walk inside the receding arcade on side %s', (side) => {
    const nearPortal = constrain({ x: side * 2, z: 18.7 }, false)
    const innerBay = constrain({ x: side * 5, z: 18.7 }, false)
    const shoulder = constrain({ x: side * 8.2, z: 18.7 }, false)
    expect(nearPortal.z).toBeGreaterThan(innerBay.z + 0.5)
    expect(innerBay.z).toBeGreaterThan(shoulder.z + 1.5)
    expect(insideFoyer(shoulder.x, shoulder.z)).toBe(true)
    for (const point of [innerBay, shoulder]) {
      const step = constrain({ x: point.x, z: point.z + 0.28 }, true)
      expect(step.z).toBeCloseTo(point.z, 5)
    }
    expect(walk(shoulder, startOutside, true)).toMatchObject({ x: expect.closeTo(0, 1), z: expect.closeTo(32, 1) })
  })
})

describe('khu phố Bình Minh', () => {
  it('leads one street from the avenue under the race gate to the bowl, with no gap before its floor', () => {
    const [west, east] = cityProps.playgroundGate
    const lane = cityLanes.find(({ x0, x1, z0, z1 }) => x0 > west.x1 && x1 < east.x0 && z0 < west.z0 && z1 > west.z1)
    expect(lane).toBeDefined()
    for (const x of [lane!.x0, lane!.x1]) expect(arenaSurfaceAt(x, lane!.z1)).toBe(ARENA.floorTop)
  })

  const nursing = { x: cityStops.nursing.x, z: cityStops.nursing.z }

  it('crosses the footbridge, walks the street and reaches the nursing-home door', () => {
    const at = walk(startOutside, nursing, true)
    expect(Math.hypot(at.x - nursing.x, at.z - nursing.z)).toBeLessThanOrEqual(0.1)
    expect(nearbyCityStop(at)).toBe('nursing')
  })

  it('walks back from the nursing home to the club forecourt', () => {
    const back = walk(nursing, startOutside, true)
    expect(back).toMatchObject({ x: expect.closeTo(startOutside.x, 1), z: expect.closeTo(startOutside.z, 1) })
  })

  it('keeps the garden gate and the street corridor walkable', () => {
    const garden = walk({ x: -55.5, z: 29 }, { x: -46, z: 29 }, true)
    expect(garden.x).toBeCloseTo(-46, 1)
    expect(garden.z).toBeCloseTo(29, 1)
  })

  it('shows the race anywhere inside the stadium and routes there from the club', () => {
    // The whole stadium yard is the race stop, not one painted spot: the
    // start button appears as soon as the player steps through the gate.
    expect(nearbyCityStop({ x: -38, z: 55 })).toBe('race')
    expect(nearbyCityStop({ x: cityStops.race.x, z: cityStops.race.z })).toBe('race')
    // Clicking the race on the map walks to the stadium start area.
    const at = walk(startOutside, cityStops.race, true)
    expect(Math.hypot(at.x - cityStops.race.x, at.z - cityStops.race.z)).toBeLessThanOrEqual(0.1)
    expect(nearbyCityStop(at)).toBe('race')
    // On foot from the east end of the shop street: shore path -> pier ->
    // arena gate, the entrance a player finds by walking.
    const fromStreet = walk({ x: -38, z: 29 }, cityStops.race, true)
    expect(Math.hypot(fromStreet.x - cityStops.race.x, fromStreet.z - cityStops.race.z)).toBeLessThanOrEqual(0.1)
    expect(nearbyCityStop(fromStreet)).toBe('race')
    // And back out the same way to the street.
    const back = walk(cityStops.race, { x: -38, z: 29 }, true)
    expect(Math.hypot(back.x + 38, back.z - 29)).toBeLessThanOrEqual(0.1)
  })

  it('cannot walk into the nursing home, shops or apartment block', () => {
    for (const rect of cityBuildingFootprints) {
      const point = constrain({ x: (rect.x0 + rect.x1) / 2, z: (rect.z0 + rect.z1) / 2 }, true)
      expect(insideSolid(point, true), `solid ${rect.x0},${rect.z0}..${rect.x1},${rect.z1}`).toBe(false)
    }
  })

  it('registers the enterable walls as camera blockers and street furniture as solids', () => {
    for (const rect of cityEnterables.flatMap(({ walls }) => walls)) expect(blockers.open).toContain(rect)
    for (const rect of citySolids) expect(solids.open).toContain(rect)
  })

  it('walks into every shop and the nursing-home lobby through its door', () => {
    for (const entry of cityEnterables) {
      const door = entry.door
      const outside =
        door.side === 'north' ? { x: door.at, z: entry.outer.z1 + 0.8 } :
        door.side === 'south' ? { x: door.at, z: entry.outer.z0 - 0.8 } :
        door.side === 'east' ? { x: entry.outer.x1 + 0.8, z: door.at } :
        { x: entry.outer.x0 - 0.8, z: door.at }
      const target = { x: (entry.interior.x0 + entry.interior.x1) / 2, z: (entry.interior.z0 + entry.interior.z1) / 2 }
      const path = route(outside, target, true)
      expect(path.length, entry.id).toBeGreaterThan(0)
      const end = walk(outside, target, true, path)
      expect(Math.hypot(end.x - target.x, end.z - target.z), entry.id).toBeLessThanOrEqual(0.1)
    }
  })

  it('lets the camera follow the player into the lobby, under its ceiling', () => {
    const interior = cityEnterables.find((entry) => entry.id === 'nursing')!.interior
    const centre = { x: (interior.x0 + interior.x1) / 2, z: (interior.z0 + interior.z1) / 2 }
    // The walls — not the whole footprint — clip the camera, so the shot stays
    // inside the room instead of being pushed out through the facade.
    expect(clipCamera(centre, { x: 4, z: 0 }, true)).toBe(1)
    // And the camera never climbs into the solid upper floors above the lobby.
    expect(cameraCeiling(centre.x, centre.z, true)).toBeLessThan(3.9)
  })

  it('seals the nursing doorway for the camera once the player is inside', () => {
    const nursing = cityEnterables.find((entry) => entry.id === 'nursing')!
    expect(cityDoorwayAt(nursing.interior.x1 - 2, nursing.door.at)).toBe(nursing.doorway)
    // Out on the street (and in the doorway itself) the camera is still free.
    expect(cityDoorwayAt(nursing.outer.x1 + 0.3, nursing.door.at)).toBeUndefined()
  })

  it('cannot cross a shop wall away from its door', () => {
    for (const entry of cityEnterables) {
      const door = entry.door
      const horizontal = door.side === 'north' || door.side === 'south'
      const outward = door.side === 'north' || door.side === 'east' ? 1 : -1
      const room = entry.interior
      const axisMin = horizontal ? room.x0 : room.z0
      const axisMax = horizontal ? room.x1 : room.z1
      const positiveSpace = axisMax - (door.at + door.width / 2)
      const negativeSpace = (door.at - door.width / 2) - axisMin
      const spot = positiveSpace >= negativeSpace
        ? door.at + door.width / 2 + positiveSpace / 2
        : door.at - door.width / 2 - negativeSpace / 2
      const at = horizontal
        ? { x: spot, z: outward > 0 ? room.z1 - 0.35 : room.z0 + 0.35 }
        : { x: outward > 0 ? room.x1 - 0.35 : room.x0 + 0.35, z: spot }
      const target = horizontal ? { x: at.x, z: at.z + outward * 3 } : { x: at.x + outward * 3, z: at.z }
      const step = { waypoints: [target], blockedFor: 0 }
      for (let i = 0; i < 100; i++) advanceWalkRoute(at, step, 0.1, true)
      const reached = horizontal
        ? Math.abs(at.z - (outward > 0 ? entry.outer.z1 : entry.outer.z0))
        : Math.abs(at.x - (outward > 0 ? entry.outer.x1 : entry.outer.x0))
      expect(reached, entry.id).toBeLessThan(0.7)
    }
  })

  it('opens the back lane behind the shops', () => {
    const at = { x: -58.2, z: 14 }
    const step = { waypoints: [{ x: -58.2, z: 11.5 }], blockedFor: 0 }
    for (let i = 0; i < 40; i++) advanceWalkRoute(at, step, 0.1, true)
    expect(at.z).toBeLessThan(12.4)
  })

  it('only lets the player cross the left rail through the city gate', () => {
    const gate = constrain({ x: -21, z: 29.2 }, true)
    expect(gate.x).toBeLessThan(-18.5)
    const rail = constrain({ x: -21, z: 24 }, true)
    expect(rail.x).toBeGreaterThan(-18.5)
  })

  it('walks waypoint trips from the fishing wharf and the back lane over walkable ground', () => {
    // From a corner of the wharf, Map -> Waypoint to Bà Sáu.
    const baSau = constrain({ x: cityStops['ba-sau'].x, z: cityStops['ba-sau'].z }, true)
    const fromPier = walkTrip({ x: -80, z: -26 }, baSau)
    expect(arrivedAt(fromPier, baSau), 'pier trip must arrive').toBe(true)
    expect(nearbyCityStop(fromPier)).toBe('ba-sau')

    // Back lane behind the shops to the grocery: the planner must turn through
    // the lane mouths instead of aiming straight at the shop wall.
    const grocery = constrain({ x: cityStops.grocery.x, z: cityStops.grocery.z }, true)
    const fromLane = walkTrip({ x: -51, z: 11 }, grocery)
    expect(arrivedAt(fromLane, grocery), 'back-lane trip must arrive').toBe(true)
    expect(nearbyCityStop(fromLane)).toBe('grocery')

    // Arena trips from the wharf keep to its bridge and the main gate.
    const race = constrain({ x: cityStops.race.x, z: cityStops.race.z }, true)
    const toRace = walkTrip({ x: -80, z: -26 }, race)
    expect(arrivedAt(toRace, race), 'pier-to-arena trip must arrive').toBe(true)

    // Due west of the gate but north of it: the rail gap is the only way out.
    const fromPlazaNorth = walkTrip({ x: -18.5, z: 35 }, baSau)
    expect(arrivedAt(fromPlazaNorth, baSau), 'plaza-north trip must arrive').toBe(true)
  })

  it("walks to Bin and shows Bin's pill, not the park's kite pill", () => {
    const bin = constrain({ x: cityStops.bin.x, z: cityStops.bin.z }, true)
    expect(nearbyCityStop(bin)).toBe('bin')
    for (const from of [{ x: 0, z: 32 }, { x: -45, z: 29 }, { x: -97, z: 25.2 }]) {
      const at = walkTrip(from, bin)
      expect(arrivedAt(at, bin), `bin trip from ${from.x},${from.z} must arrive`).toBe(true)
      expect(nearbyCityStop(at), `bin pill from ${from.x},${from.z}`).toBe('bin')
    }
  })

  it("keeps Bin's rendered patrol inside his interaction zone", () => {
    const { bounds } = cityStops.bin
    const inBounds = (p: Point) => p.x >= bounds.x0 && p.x <= bounds.x1 && p.z >= bounds.z0 && p.z <= bounds.z1
    const ends = [{ x: binPatrol.x0, z: binPatrol.z0 }, { x: binPatrol.x1, z: binPatrol.z1 }]
    for (const end of ends) {
      // Both patrol endpoints are walkable ground that resolves to Bin.
      expect(constrain({ ...end }, true)).toEqual(end)
      expect(nearbyCityStop(end)).toBe('bin')
    }
    expect(segmentOnWalkableGround(ends[0], ends[1])).toBe(true)
    // Every point of the patrol stays in bounds and keeps Bin's pill, so the
    // figure on screen never stands outside his own interaction zone.
    for (let t = 0; t <= 1.0001; t += 0.05) {
      const p = { x: ends[0].x + (ends[1].x - ends[0].x) * t, z: ends[0].z + (ends[1].z - ends[0].z) * t }
      expect(inBounds(p), `patrol point t=${t.toFixed(2)} in bounds`).toBe(true)
      expect(nearbyCityStop(p), `patrol pill t=${t.toFixed(2)}`).toBe('bin')
    }
  })
})

describe('seaside terrace court', () => {
  it('registers every terrace solid rect in solids.open', () => {
    for (const rect of [...terrace.hedges, ...terrace.lanterns, ...terrace.carts, terrace.sign, terrace.rackets, ...terrace.stools, terrace.juiceSign]) {
      expect(solids.open).toContain(rect)
    }
  })

  it('routes onto the court east side and arrives within 0.1 of the target', () => {
    const target = { x: 3, z: 36.3 }
    const path = route(startOutside, target, true)
    expect(path.length).toBeGreaterThan(0)
    const end = walk(startOutside, target, true, path)
    expect(Math.hypot(end.x - target.x, end.z - target.z)).toBeLessThanOrEqual(0.1)
  })

  it('routes to the counter front of the red cart and arrives within 0.1', () => {
    const target = { x: 8.4, z: 33.4 }
    const path = route(startOutside, target, true)
    expect(path.length).toBeGreaterThan(0)
    const end = walk(startOutside, target, true, path)
    expect(Math.hypot(end.x - target.x, end.z - target.z)).toBeLessThanOrEqual(0.1)
  })

  it('keeps the spine gap between the hedges open', () => {
    const point = constrain({ x: 0, z: 33.55 }, true)
    expect(point.x).toBe(0)
    expect(point.z).toBe(33.55)
  })
})

it('places the ship and fishing wharf at their swapped shores', () => {
  expect(shipMooring.z).toBe(-3)
  expect((wharfBridge.z0 + wharfBridge.z1) / 2).toBe(31)
  expect(mooredShipWidthScale).toBe(0.9)
  expect(shipDeck.z1 - shipDeck.z0).toBeGreaterThan(13.36)
})

it('keeps water between the wharf railing and the vessel, with a reachable shore seam', () => {
  // The scaled hull and wharf railing still have open water between them.
  expect(wharfDeck.z0 - 0.4 - (shipMooring.z + 17 * mooredShipWidthScale)).toBeGreaterThan(4)
  expect(wharfShoreX).toBe(plaza.x1)
  expect(segmentOnWalkableGround({ x: wharfShoreX - 1, z: fishingSpot.z },
    { x: wharfShoreX + 1, z: fishingSpot.z })).toBe(true)
})

it('crosses the concert bridge in both directions between shore and the platform', () => {
  const shore = { x: 0, z: concertBridge.z0 - 1 }
  const platform = { x: 0, z: concertStageLot.z0 + 1 }
  for (const [from, to] of [[shore, platform], [platform, shore]]) {
    const at = walk(from, to, true)
    expect(at.x).toBeCloseTo(to.x, 1)
    expect(at.z).toBeCloseTo(to.z, 1)
  }
  const midZ = (concertBridge.z0 + concertBridge.z1) / 2
  const left = walk({ x: 0, z: midZ }, { x: concertBridge.x0, z: midZ }, true, [{ x: concertBridge.x0, z: midZ }])
  const right = walk({ x: 0, z: midZ }, { x: concertBridge.x1, z: midZ }, true, [{ x: concertBridge.x1, z: midZ }])
  expect(left.x).toBeGreaterThan(concertBridge.x0 + 0.35)
  expect(right.x).toBeLessThan(concertBridge.x1 - 0.35)
})

describe('fishing wharf', () => {
  it('routes to the wharf from spawn and ship, then back, with the crane locked or unlocked', () => {
    try {
      for (const unlocked of [false, true]) {
        setFestivalCrane(unlocked)
        for (const [from, to] of [[startOutside, fishingSpot], [fishingSpot, startOutside],
          [shipEntry, fishingSpot], [fishingSpot, shipEntry]]) {
          const at = walk(from, to, true)
          expect(at.x).toBeCloseTo(to.x, 1)
          expect(at.z).toBeCloseTo(to.z, 1)
        }
      }
    } finally {
      setFestivalCrane(false)
    }
  })

  it('is reached from every part of the city, over its own bridge and never through the sea', () => {
    for (const from of [cityStops['nghia-trang'], cityStops.race, cityStops.safari, cityStops.garden, cityStops.square]) {
      for (const [a, b] of [[from, fishingSpot], [fishingSpot, from]] as const) {
        const legs = [a, ...route(a, b, true)]
        expect(legs.length).toBeGreaterThan(1)
        const over = legs.slice(1).some((to, i) => {
          const at = legs[i]
          const mid = (wharfBridge.x0 + wharfBridge.x1) / 2
          if ((at.x - mid) * (to.x - mid) > 0 || at.x === to.x) return false
          const z = at.z + (to.z - at.z) * (mid - at.x) / (to.x - at.x)
          return z >= wharfBridge.z0 && z <= wharfBridge.z1
        })
        expect(over).toBe(true)
        const end = walk(a, b, true)
        expect(Math.hypot(end.x - b.x, end.z - b.z)).toBeLessThan(0.5)
      }
    }
  })

  it('stands clear of the city bridge, the cemetery and the city lots', () => {
    for (const z of [28.95, 30.2, 31.45]) for (const x of [-18, -27, -29.8, -33]) expect(constrain({ x, z }, true)).toEqual({ x, z })
    // The old deck beside the bridge is gone.
    expect(constrain({ x: -28, z: 33.5 }, true).z).toBeLessThan(32)
    for (const lot of cityLots) expect(wharfBridge.z0 < lot.rect.z1 && wharfBridge.z1 > lot.rect.z0 && wharfBridge.x0 < lot.rect.x1 && wharfBridge.x1 > lot.rect.x0).toBe(false)
    expect(wharfDeck.x0).toBeGreaterThan(cemeteryIsland.x1 + 10)
  })

  it('keeps every solid on the deck and the way to the water free', () => {
    for (const solid of wharfSolids) {
      const on = [wharfDeck, wharfJetty].some((r) => solid.x0 >= r.x0 && solid.x1 <= r.x1 && solid.z0 >= r.z0 && solid.z1 <= r.z1)
      expect(on, JSON.stringify(solid)).toBe(true)
    }
    for (let x = wharfBridge.x0; x <= fishingSpot.x; x += 0.25) expect(constrain({ x, z: fishingSpot.z }, true)).toEqual({ x, z: fishingSpot.z })
  })

  it('only blocks the crane footprint when the crane is there', () => {
    const crane = { x: (craneFootprint.x0 + craneFootprint.x1) / 2, z: (craneFootprint.z0 + craneFootprint.z1) / 2 }
    try {
      setFestivalCrane(false)
      expect(constrain({ ...crane }, true)).toEqual(crane)
      setFestivalCrane(true)
      expect(constrain({ ...crane }, true)).not.toEqual(crane)
    } finally {
      setFestivalCrane(false)
    }
  })

  it('turns the dock numbers and back without loss', () => {
    const at = fromDock({ x: -32.1, z: 27.44 })
    expect(at.x).toBeGreaterThan(wharfDeck.x1)
    expect(toDockX(at.x)).toBeCloseTo(-32.1, 9)
    expect(toDockZ(at.z)).toBeCloseTo(27.44, 9)
  })
})

it.each([[shipEntry, 13], [fishingSpot, 13]] as const)('reaches the selected activity in good time at shortcut speed (%o, %i s)', (target, seconds) => {
  const at = { ...startOutside }
  const walk = { waypoints: route(at, target, true), blockedFor: 0 }
  for (let frame = 0; frame < seconds * 30; frame++) advanceWalkRoute(at, walk, 1 / 30, true, 4)
  expect(at.x).toBeCloseTo(target.x)
  expect(at.z).toBeCloseTo(target.z)
})

describe('city stops', () => {
  it('offers an action pill at every stop the map can walk to (C1)', () => {
    for (const id of Object.keys(cityStops) as CityStop[]) {
      // The map walks to the painted pin, so the pin itself must be walkable
      // ground that resolves to this stop - not an alternate spot nearby.
      const pin = constrain({ x: cityStops[id].x, z: cityStops[id].z }, true)
      expect(nearbyCityStop(pin), `stop ${id} pin resolves`).toBe(id)
      const at = walkTrip(startOutside, pin)
      expect(arrivedAt(at, pin), `stop ${id} is reachable on foot`).toBe(true)
      expect(nearbyCityStop(at), `stop ${id} pill on arrival`).toBe(id)
    }
    // Routes every stop on foot; under full-suite parallel load this
    // outruns the default 5s test timeout even though it takes ~1s alone.
  }, 60000)
})

describe('the walk over the fishing bridge', () => {
  it('keeps to the middle of the bridge both ways, wherever the trip leads', () => {
    const middle = (cityBridge.z0 + cityBridge.z1) / 2
    for (const id of ['race', 'nghia-trang', 'ba-sau', 'nursing', 'square', 'khu-dan-cu'] as CityStop[]) {
      const stop = cityStops[id]
      for (const path of [[startOutside, ...route(startOutside, stop, true)], [stop, ...route(stop, startOutside, true)]]) {
        for (let i = 1; i < path.length; i++) {
          const [a, b] = [path[i - 1], path[i]]
          const [low, high] = [Math.max(cityBridge.x0, Math.min(a.x, b.x)), Math.min(-18.6, Math.max(a.x, b.x))]
          // Straight legs: the middle at both ends is the middle all along.
          if (low < high) for (const x of [low, high]) {
            expect(Math.abs(a.z + (b.z - a.z) * (x - a.x) / (b.x - a.x) - middle), `${stop.x} ${stop.z} at ${x}`).toBeLessThan(0.05)
          }
        }
      }
    }
  })
})

describe('rooms with a roof', () => {
  it('counts every enterable building, but no gate, canopy or street', () => {
    for (const { interior, doorway } of cityEnterables) {
      for (const { x0, x1, z0, z1 } of [interior, doorway]) {
        const x = (x0 + x1) / 2
        const z = (z0 + z1) / 2
        expect(inRoofedRoom(x, z)).toBe(true)
        expect(cameraCeiling(x, z, true)).toBeLessThan(4.2)
      }
    }
    for (const { x, z } of [{ x: 0, z: 21 }, { x: 0, z: 26.6 }, { x: 0, z: 14 }, startOutside]) expect(inRoofedRoom(x, z)).toBe(false)
  })
})

describe('clipKamehameha', () => {
  it('returns full reach when unobstructed in the open plaza', () => {
    const res = clipKamehameha({ x: 0, z: 28 }, 0, 1, 10, true)
    expect(res.hit).toBe(false)
    expect(res.distance).toBe(10)
  })

  it('stops at the closed foyer door when closed and passes cleanly through when open', () => {
    const closed = clipKamehameha({ x: 0, z: wallZ + 2 }, 0, -1, 10, false)
    expect(closed.hit).toBe(true)
    expect(closed.distance).toBeLessThan(2.2)
    expect(closed.distance).toBeGreaterThan(1.5)

    const opened = clipKamehameha({ x: 0, z: wallZ + 2 }, 0, -1, 10, true)
    expect(opened.hit).toBe(false)
    expect(opened.distance).toBe(10)
  })

  it('stops at extra/building obstacles and does not tunnel at point-blank range', () => {
    const wall = { x0: -2, x1: 2, z0: 34, z1: 34.4 }
    const hit = clipKamehameha({ x: 0, z: 30 }, 0, 1, 10, true, [wall])
    expect(hit.hit).toBe(true)
    expect(hit.distance).toBeCloseTo(3.92, 2)

    const pointBlank = clipKamehameha({ x: 0, z: 33.95 }, 0, 1, 10, true, [wall])
    expect(pointBlank.hit).toBe(true)
    expect(pointBlank.distance).toBe(0)
  })

  it('stops at plaza perimeter walls and other-side obstacles', () => {
    const perimeter = clipKamehameha({ x: plaza.x1 - 3, z: 24 }, 1, 0, 10, true)
    expect(perimeter.hit).toBe(true)
    expect(perimeter.distance).toBeLessThan(3)

    // Other-side house solid / gate check near x=400.
    const otherHit = clipKamehameha({ x: 400, z: -2 }, 0, -1, 10, true)
    expect(otherHit.distance).toBeGreaterThanOrEqual(0)
    expect(otherHit.distance).toBeLessThanOrEqual(10)
  })

  it('stops at Safari lion rock, hut posts, and tree trunks', () => {
    const land = safariLand()
    // Lion rock (r = 3.4)
    const rockHit = clipKamehameha({ x: lionRock.x - 8, z: lionRock.z }, 1, 0, 10, true)
    expect(rockHit.hit).toBe(true)
    expect(rockHit.distance).toBeLessThan(8)

    // First hut post
    const hut = land.huts[0]
    const ox = Math.cos(hut.yaw)
    const oz = -Math.sin(hut.yaw)
    const postX = hut.x + ox * -1.7 + Math.sin(hut.yaw) * -1.7
    const postZ = hut.z + oz * -1.7 + Math.cos(hut.yaw) * -1.7
    const hutHit = clipKamehameha({ x: postX - 4, z: postZ }, 1, 0, 10, true)
    expect(hutHit.hit).toBe(true)
    expect(hutHit.distance).toBeLessThan(4.5)

    // Any real tree trunk on Safari
    let trunk: { x: number; z: number; r: number } | undefined
    for (const list of land.trunks.values()) {
      for (const item of list) {
        if (item.r > 0.31 && item.r < 1.5 && Math.hypot(item.x - lionRock.x, item.z - lionRock.z) > 6) {
          trunk = item
          break
        }
      }
      if (trunk) break
    }
    expect(trunk).toBeDefined()
    const trunkHit = clipKamehameha({ x: trunk!.x - 5, z: trunk!.z }, 1, 0, 10, true)
    expect(trunkHit.hit).toBe(true)
    expect(trunkHit.distance).toBeLessThan(5)

    // Closed Safari bridge boom stops centerline casts from east of the boom.
    setSafariOpen(false)
    try {
      const boomHit = clipKamehameha({ x: safariBoomX + 4, z: safariMiddleZ }, -1, 0, 10, true)
      expect(boomHit.hit).toBe(true)
      expect(boomHit.distance).toBeLessThan(4.2)
    } finally {
      setSafariOpen(true)
    }
  })
})
