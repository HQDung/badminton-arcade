import { fishingSpot, wharfBridge, wharfEntry, wharfMouth } from './wharfLayout'
import { otherX } from './otherSide'
import { describe, expect, it } from 'vitest'
import {
  CITY_STOP_LIST,
  CITY_WORLD_BOUNDS,
  cityStopPoint,
  clearCityGpsRouteCache,
  computeCityGpsRoute,
  districtForState,
  GRAND_PRIX_BOUNDS,
  gpsRouteStats,
  playerHeadingDeg,
  projectCityPoint,
  projectCityRect,
  projectGrandPrixTrack,
  projectNextRaceTurn,
  projectRadarEdgeMarker,
  projectRadarPoint,
  projectRacerProgress,
  radarNorthMarker,
  radarPlayerChevronDeg,
  radarWorldRotationDeg,
  resolveCityGpsRoute,
  sampleGrandPrixTrack,
  trimCityGpsRoute,
} from './gtaMap'
import { joystickWorldMove } from './joystick'
import { cityStops, cityWalls, constrain, isWalkSegmentClear, route, segmentOnWalkableGround, type Point, type Rect } from './walkmap'

// Slab-method segment/rect intersection for wall-crossing assertions
// (walkmap's own segmentHits is not exported).
function segmentCrossesRect(a: Point, b: Point, r: Rect): boolean {
  const dx = b.x - a.x
  const dz = b.z - a.z
  let enter = 0
  let exit = 1
  for (const [origin, step, low, high] of [
    [a.x, dx, r.x0, r.x1],
    [a.z, dz, r.z0, r.z1],
  ]) {
    if (Math.abs(step) < 1e-9) {
      if (origin < low || origin > high) return false
    } else {
      const t1 = (low - origin) / step
      const t2 = (high - origin) / step
      enter = Math.max(enter, Math.min(t1, t2))
      exit = Math.min(exit, Math.max(t1, t2))
    }
  }
  return enter < exit
}

describe('gtaMap projection', () => {
  it('projects right-handed north-up (+Z up, -X right) matching radar orientation', () => {
    const minCorner = projectCityPoint({ x: CITY_WORLD_BOUNDS.x0, z: CITY_WORLD_BOUNDS.z0 }, 300, 186)
    const maxCorner = projectCityPoint({ x: CITY_WORLD_BOUNDS.x1, z: CITY_WORLD_BOUNDS.z1 }, 300, 186)
    expect(minCorner.x).toBeCloseTo(300)
    expect(minCorner.y).toBeCloseTo(186)
    expect(maxCorner.x).toBeCloseTo(0)
    expect(maxCorner.y).toBeCloseTo(0)

    const rect = projectCityRect({ x0: -60, x1: -40, z0: 20, z1: 40 }, 300, 186)
    expect(rect.w).toBeGreaterThan(0)
    expect(rect.h).toBeGreaterThan(0)

    // Facing +Z (cameraYaw = PI), joystick right moves toward -X: both radar and Pause map shift +dx.
    const origin = { x: -45, z: 29 }
    const rightStep = joystickWorldMove(1, 0, Math.PI)
    const target = { x: origin.x + rightStep.dx * 10, z: origin.z + rightStep.dz * 10 }
    const radarA = projectRadarPoint(origin, origin, Math.PI, 118, 70, 1.4)
    const radarB = projectRadarPoint(target, origin, Math.PI, 118, 70, 1.4)
    const mapA = projectCityPoint(origin, 300, 186)
    const mapB = projectCityPoint(target, 300, 186)
    expect(radarB.x - radarA.x).toBeGreaterThan(0)
    expect(mapB.x - mapA.x).toBeGreaterThan(0)

    // Landmark triangle winding matches the rotating radar across all camera yaws (no mirror reflection).
    const winding = (a: { x: number; y: number }, b: { x: number; y: number }, c: { x: number; y: number }) =>
      Math.sign((b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x))
    const mapSign = winding(
      projectCityPoint(cityStops.pho, 300, 186),
      projectCityPoint(cityStops.race, 300, 186),
      projectCityPoint(cityStops['khu-dan-cu'], 300, 186),
    )
    expect(mapSign).not.toBe(0)
    for (const yaw of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) {
      const radarSign = winding(
        projectRadarPoint(cityStops.pho, origin, yaw, 118, 70, 1.4),
        projectRadarPoint(cityStops.race, origin, yaw, 118, 70, 1.4),
        projectRadarPoint(cityStops['khu-dan-cu'], origin, yaw, 118, 70, 1.4),
      )
      expect(radarSign).toBe(mapSign)
    }
  })

  it('keeps all 25 city stops strictly inside the full map frame', () => {
    const entries = Object.entries(cityStops)
    expect(entries).toHaveLength(25)
    for (const [id, stop] of entries) {
      const p = projectCityPoint(stop, 300, 186)
      expect(p.x, `${id}.x`).toBeGreaterThan(0)
      expect(p.x, `${id}.x`).toBeLessThan(300)
      expect(p.y, `${id}.y`).toBeGreaterThan(0)
      expect(p.y, `${id}.y`).toBeLessThan(186)
    }
  })

  it('maps Babylon yaw forward=(sin, cos) to compass degrees', () => {
    expect(playerHeadingDeg(0)).toBeCloseTo(0)
    expect(playerHeadingDeg(Math.PI / 2)).toBeCloseTo(90)
    expect(playerHeadingDeg(Math.PI)).toBeCloseTo(180)
    expect(playerHeadingDeg(-Math.PI / 2)).toBeCloseTo(270)
    expect(playerHeadingDeg(Math.PI * 2)).toBeCloseTo(0)
  })
})

describe('grand prix track radar projection', () => {
  it('samples a closed track inside GRAND_PRIX_BOUNDS', () => {
    const pts = sampleGrandPrixTrack(64)
    expect(pts).toHaveLength(64)
    for (const pt of pts) {
      expect(pt.x).toBeGreaterThan(GRAND_PRIX_BOUNDS.x0)
      expect(pt.x).toBeLessThan(GRAND_PRIX_BOUNDS.x1)
      expect(pt.z).toBeGreaterThan(GRAND_PRIX_BOUNDS.z0)
      expect(pt.z).toBeLessThan(GRAND_PRIX_BOUNDS.z1)
    }
    const proj = projectGrandPrixTrack(118, 70)
    const coords = proj.points.split(' ')
    expect(coords).toHaveLength(120)
    for (const pair of coords) {
      const [px, py] = pair.split(',').map(Number)
      expect(px).toBeGreaterThan(0)
      expect(px).toBeLessThan(118)
      expect(py).toBeGreaterThan(0)
      expect(py).toBeLessThan(70)
    }
    expect(Number.isFinite(proj.start.x)).toBe(true)
    expect(Number.isFinite(proj.start.y)).toBe(true)
  })

  it('wraps racer progress safely for negative, >1, and non-finite inputs', () => {
    const zero = projectRacerProgress(0, 118, 70)
    const one = projectRacerProgress(1, 118, 70)
    expect(one.x).toBeCloseTo(zero.x)
    expect(one.y).toBeCloseTo(zero.y)

    const wrapPos = projectRacerProgress(1.25, 118, 70)
    const quarter = projectRacerProgress(0.25, 118, 70)
    expect(wrapPos.x).toBeCloseTo(quarter.x)
    expect(wrapPos.y).toBeCloseTo(quarter.y)

    const wrapNeg = projectRacerProgress(-0.1, 118, 70)
    const ninety = projectRacerProgress(0.9, 118, 70)
    expect(wrapNeg.x).toBeCloseTo(ninety.x)
    expect(wrapNeg.y).toBeCloseTo(ninety.y)

    const bad = projectRacerProgress(Number.NaN, 118, 70)
    expect(bad.x).toBeCloseTo(zero.x)
    expect(bad.y).toBeCloseTo(zero.y)
  })

  it('wraps multi-lap race progress onto each lap instead of crawling one lap over the race', () => {
    const start = projectRacerProgress(0, 118, 70, 1)
    const lap2Done1 = projectRacerProgress(0.5, 118, 70, 2)
    expect(Math.hypot(lap2Done1.x - start.x, lap2Done1.y - start.y)).toBeLessThan(0.1)

    const halfLap = projectRacerProgress(0.5, 118, 70, 1)
    for (const p of [0.25, 0.75]) {
      const pos = projectRacerProgress(p, 118, 70, 2)
      expect(Math.hypot(pos.x - halfLap.x, pos.y - halfLap.y)).toBeLessThan(0.1)
    }

    for (const p of [1 / 3, 2 / 3]) {
      const pos = projectRacerProgress(p, 118, 70, 3)
      expect(Math.hypot(pos.x - start.x, pos.y - start.y)).toBeLessThan(0.1)
    }

    for (const badLaps of [0, -2, Number.NaN]) {
      const pos = projectRacerProgress(0.5, 118, 70, badLaps)
      expect(Math.hypot(pos.x - halfLap.x, pos.y - halfLap.y)).toBeLessThan(0.1)
    }
  })

  it('aligns the racer chevron angle with the projected track tangent in right-handed space', () => {
    for (const p of [0, 0.25, 0.5, 0.75]) {
      const cur = projectRacerProgress(p, 240, 240, 1)
      const next = projectRacerProgress(p + 0.002, 240, 240, 1)
      const tx = next.x - cur.x
      const ty = next.y - cur.y
      const len = Math.hypot(tx, ty)
      const rad = (cur.angleDeg * Math.PI) / 180
      // Upward SVG chevron (0, -1) rotated clockwise by angleDeg points to (sin, -cos).
      const dot = (Math.sin(rad) * tx + -Math.cos(rad) * ty) / len
      expect(dot, `progress ${p}`).toBeGreaterThan(0.95)
    }
  })
})

describe('districtForState', () => {
  it('switches from the plaza to the fishing pier at the bridge and keeps the label through the fishing spot', () => {
    const districtAt = (pos: Point) => districtForState({ stop: null, inHall: false, onDeck: false, pos })
    expect(districtAt(wharfMouth)).toBe('plaza')
    expect(districtAt({ x: wharfBridge.x0, z: wharfMouth.z })).toBe('pier')
    expect(districtAt(wharfEntry)).toBe('pier')
    expect(districtAt(fishingSpot)).toBe('pier')
  })

  it('names nothing on the other side of the old gate', () => {
    expect(districtForState({ stop: null, inHall: false, onDeck: false, pos: { x: otherX, z: -5 } })).toBeNull()
  })

  it('resolves all seven districts from player location and stop flags', () => {
    expect(districtForState({ stop: null, inHall: false, onDeck: true, pos: { x: 32, z: 30 } })).toBe('ship')
    expect(districtForState({ stop: null, inHall: true, onDeck: false, pos: { x: 0, z: 10 } })).toBe('club')
    expect(districtForState({ stop: 'race', inHall: false, onDeck: false, pos: { x: -52, z: 44 } })).toBe('arena')
    expect(districtForState({ stop: null, inHall: false, onDeck: false, pos: { x: 0, z: 32 } })).toBe('plaza')
    expect(districtForState({ stop: null, inHall: false, onDeck: false, pos: { x: -120, z: 28 } })).toBe('west')
    expect(districtForState({ stop: null, inHall: false, onDeck: false, pos: { x: -58, z: 29 } })).toBe('square')
    expect(districtForState({ stop: 'pho', inHall: false, onDeck: false, pos: { x: -41, z: 26 } })).toBe('street')
  })
})

describe('rotating radar projection and GPS route', () => {
  it('places camera-forward points straight up and camera-right points straight right for any camera yaw', () => {
    const origin = { x: -10, z: 30 }
    for (const cameraYaw of [0, Math.PI / 2, Math.PI, -Math.PI / 2, 0.7]) {
      const fwd = joystickWorldMove(0, 1, cameraYaw)
      const right = joystickWorldMove(1, 0, cameraYaw)
      const aheadPt = projectRadarPoint({ x: origin.x + fwd.dx * 10, z: origin.z + fwd.dz * 10 }, origin, cameraYaw, 118, 70, 1.4)
      const rightPt = projectRadarPoint({ x: origin.x + right.dx * 10, z: origin.z + right.dz * 10 }, origin, cameraYaw, 118, 70, 1.4)
      const centerPt = projectRadarPoint(origin, origin, cameraYaw, 118, 70, 1.4)

      expect(centerPt.x).toBeCloseTo(59, 4)
      expect(centerPt.y).toBeCloseTo(35, 4)
      expect(aheadPt.x).toBeCloseTo(59, 4)
      expect(aheadPt.y).toBeCloseTo(35 - 14, 4)
      expect(rightPt.x).toBeCloseTo(59 + 14, 4)
      expect(rightPt.y).toBeCloseTo(35, 4)
    }
  })

  it('computes player chevron angle relative to camera heading and world rotation degrees', () => {
    expect(radarWorldRotationDeg(Math.PI / 2)).toBeCloseTo(90)
    expect(radarPlayerChevronDeg(0.4, 0.4)).toBeCloseTo(0)
    // Facing right (+X, yaw = -PI/2) when camera faces -Z (cameraYaw = 0) points +90 deg clockwise.
    expect(radarPlayerChevronDeg(-Math.PI / 2, 0)).toBeCloseTo(90)
    // Facing left (-X, yaw = +PI/2) when camera faces -Z points 270 deg.
    expect(radarPlayerChevronDeg(Math.PI / 2, 0)).toBeCloseTo(270)
    // Facing toward camera (+Z, yaw = PI) points 180 deg.
    expect(radarPlayerChevronDeg(Math.PI, 0)).toBeCloseTo(180)
  })

  it('pins the rotating North (+Z) marker to the radar perimeter on every heading', () => {
    const inset = 8
    // cameraYaw = 0 looks -Z, so +Z (North) is directly behind -> bottom center.
    const southFacing = radarNorthMarker(0, 118, 70, inset)
    expect(southFacing.x).toBeCloseTo(59)
    expect(southFacing.y).toBeCloseTo(70 - inset)

    // cameraYaw = PI looks +Z, so +Z is directly ahead -> top center.
    const northFacing = radarNorthMarker(Math.PI, 118, 70, inset)
    expect(northFacing.x).toBeCloseTo(59)
    expect(northFacing.y).toBeCloseTo(inset)

    // cameraYaw = +PI/2 looks -X, so +Z is to the left -> left center.
    const westFacing = radarNorthMarker(Math.PI / 2, 118, 70, inset)
    expect(westFacing.x).toBeCloseTo(inset)
    expect(westFacing.y).toBeCloseTo(35)

    // Degenerate zero ray stays safely inside bounds.
    const fallback = projectRadarEdgeMarker(0, 0, 118, 70, inset)
    expect(fallback).toEqual({ x: 59, y: inset })
  })

  it('builds a multi-leg walkable GPS route from plaza to city stops across the bridge', () => {
    const from = { x: 0, z: 32 }
    const to = { x: cityStops.pho.x, z: cityStops.pho.z }
    const path = computeCityGpsRoute(from, to)
    expect(path.length).toBeGreaterThan(2)
    expect(path[0]).toEqual(from)
    expect(path[path.length - 1].x).toBeCloseTo(to.x, 3)
    expect(path[path.length - 1].z).toBeCloseTo(to.z, 3)
  })

  it('routes a walkable GPS polyline to every stop from the plaza without cutting through walls', () => {
    const from = { x: 0, z: 32 }
    for (const stop of CITY_STOP_LIST) {
      const to = cityStopPoint(stop)
      // Pathfinding must succeed: an empty route draws no GPS line at all.
      expect(route(from, to, true).length, `${stop} pathfinding`).toBeGreaterThan(0)
      const path = computeCityGpsRoute(from, to)
      const last = path[path.length - 1]
      expect(Math.hypot(last.x - to.x, last.z - to.z), `${stop} reach`).toBeLessThan(1)
      for (let i = 0; i < path.length - 1; i++) {
        for (const wall of cityWalls) {
          expect(segmentCrossesRect(path[i], path[i + 1], wall), `${stop} segment ${i}`).toBe(false)
        }
      }
    }
  }, 60000)

  it('routes a walkable GPS polyline to every stop from the street without cutting through walls', () => {
    const from = { x: -45, z: 29 }
    for (const stop of CITY_STOP_LIST) {
      const to = cityStopPoint(stop)
      expect(route(from, to, true).length, `${stop} pathfinding`).toBeGreaterThan(0)
      const path = computeCityGpsRoute(from, to)
      const last = path[path.length - 1]
      expect(Math.hypot(last.x - to.x, last.z - to.z), `${stop} reach`).toBeLessThan(1)
      for (let i = 0; i < path.length - 1; i++) {
        for (const wall of cityWalls) {
          expect(segmentCrossesRect(path[i], path[i + 1], wall), `${stop} segment ${i}`).toBe(false)
        }
      }
    }
  }, 60000)

  it('trims a cached GPS polyline as the player walks and invalidates when off-route, across regions, or through walls', () => {
    const to = cityStopPoint('khu-dan-cu')
    clearCityGpsRouteCache()
    const base = resolveCityGpsRoute({ x: 0, z: 32 }, to)
    expect(base.length).toBeGreaterThan(2)

    // Walking along the route keeps the cached polyline (trim, no re-solve).
    const midVertex = base[Math.floor(base.length / 2)]
    const walked = trimCityGpsRoute(base, midVertex)
    expect(walked).not.toBeNull()
    expect(walked![0]).toEqual(midVertex)
    expect(walked![walked!.length - 1]).toEqual(base[base.length - 1])

    // A walkable sidestep within threshold also keeps the cache.
    const aside = trimCityGpsRoute(base, { x: 0, z: 36 })
    expect(aside).not.toBeNull()
    expect(aside![0]).toEqual({ x: 0, z: 36 })

    // Drifting farther than threshold forces recomputation.
    expect(trimCityGpsRoute(base, { x: -10, z: 50 })).toBeNull()

    // A city-only polyline seen from the club side forces recomputation even if geometrically close.
    const cityOnly = base.filter((p) => p.x < -18)
    expect(cityOnly.length).toBeGreaterThanOrEqual(2)
    expect(trimCityGpsRoute(cityOnly, { x: -15, z: 30 })).toBeNull()

    // Wall-crossing joins are rejected even within threshold: standing inside the
    // hall foyer must re-solve instead of drawing a line through the stadium wall.
    expect(trimCityGpsRoute(base, { x: -6.3, z: 17.2 }, 20)).toBeNull()

    // Same for a shop interior: inside the grocery, the cached street route to pho
    // must not be reused (it would cut through the grocery wall).
    const phoGoal = cityStopPoint('pho')
    clearCityGpsRouteCache()
    const phoPath = resolveCityGpsRoute({ x: 0, z: 32 }, phoGoal)
    expect(trimCityGpsRoute(phoPath, { x: -49, z: 19 }, 20)).toBeNull()
    // An outdoor point on the same street still trims fine.
    expect(trimCityGpsRoute(phoPath, { x: -45, z: 29 }, 20)).not.toBeNull()

    // Resolving from inside the grocery re-solves out through the doorway, never through a wall.
    const fromInside = resolveCityGpsRoute({ x: -49, z: 19 }, phoGoal)
    expect(fromInside[0]).toEqual({ x: -49, z: 19 })
    expect(fromInside.length).toBeGreaterThan(2)
    for (let i = 0; i < fromInside.length - 1; i++) {
      for (const wall of cityWalls) {
        expect(segmentCrossesRect(fromInside[i], fromInside[i + 1], wall), `interior segment ${i}`).toBe(false)
      }
    }

    // resolveCityGpsRoute reuses the cache for nearby moves and returns a complete path to the goal.
    clearCityGpsRouteCache()
    const first = resolveCityGpsRoute({ x: 0, z: 32 }, to)
    const second = resolveCityGpsRoute({ x: 0, z: 36 }, to)
    expect(first.length).toBeGreaterThan(2)
    expect(second[0]).toEqual({ x: 0, z: 36 })
    expect(second[second.length - 1].x).toBeCloseTo(to.x, 3)
    expect(second[second.length - 1].z).toBeCloseTo(to.z, 3)
  })

  it('keeps every GPS segment on walkable ground from the plaza, street, wharf and back lane', () => {
    const origins = [{ x: 0, z: 32 }, { x: -45, z: 29 }, { x: -80, z: -26 }, { x: -51, z: 11 }]
    for (const from of origins) {
      for (const stop of CITY_STOP_LIST) {
        const path = computeCityGpsRoute(from, cityStopPoint(stop))
        expect(path.length, `${stop} from ${from.x},${from.z}`).toBeGreaterThan(1)
        for (let i = 0; i < path.length - 1; i++) {
          expect(segmentOnWalkableGround(path[i], path[i + 1]), `${stop} segment ${i} ground from ${from.x},${from.z}`).toBe(true)
          expect(isWalkSegmentClear(path[i], path[i + 1]), `${stop} segment ${i} clear from ${from.x},${from.z}`).toBe(true)
        }
      }
    }
  }, 120000)

  it('trims consecutive indoor steps without re-solving in shops, the lobby and the hall foyer', () => {
    // Grocery interior: ten sidesteps at fixed z must reuse the cached route.
    const baSau = cityStopPoint('ba-sau')
    clearCityGpsRouteCache()
    gpsRouteStats.solves = 0
    const first = resolveCityGpsRoute({ x: -49, z: 19 }, baSau)
    expect(first.length).toBeGreaterThan(2)
    expect(gpsRouteStats.solves).toBe(1)
    for (let i = 1; i <= 10; i++) {
      const from = { x: -49 + 0.16 * i, z: 19 }
      const path = resolveCityGpsRoute(from, baSau)
      expect(path[0]).toEqual(from)
      const last = path[path.length - 1]
      expect(Math.hypot(last.x - baSau.x, last.z - baSau.z)).toBeLessThan(1)
    }
    expect(gpsRouteStats.solves).toBe(1)

    // Nursing-home lobby walking east toward the door.
    clearCityGpsRouteCache()
    gpsRouteStats.solves = 0
    resolveCityGpsRoute({ x: -91.6, z: 17.2 }, cityStopPoint('khu-dan-cu'))
    for (let i = 1; i <= 10; i++) {
      resolveCityGpsRoute({ x: -91.6 + 0.16 * i, z: 17.2 }, cityStopPoint('khu-dan-cu'))
    }
    expect(gpsRouteStats.solves).toBeLessThanOrEqual(2)

    // Hall foyer walking north out through the front door.
    clearCityGpsRouteCache()
    gpsRouteStats.solves = 0
    resolveCityGpsRoute({ x: 0, z: 15 }, cityStopPoint('nursing'))
    for (let i = 1; i <= 10; i++) {
      resolveCityGpsRoute({ x: 0, z: 15 + 0.16 * i }, cityStopPoint('nursing'))
    }
    expect(gpsRouteStats.solves).toBeLessThanOrEqual(2)
  })

  it('draws no blocked final hop when the production resolver is called at arrival', () => {
    for (const stop of CITY_STOP_LIST) {
      const pin = cityStopPoint(stop)
      const arrival = constrain({ x: pin.x, z: pin.z }, true)
      clearCityGpsRouteCache()
      const path = resolveCityGpsRoute(arrival, pin)
      expect(path.length, `${stop} arrival path`).toBeGreaterThan(0)
      expect(path[0]).toEqual(arrival)
      for (let i = 0; i < path.length - 1; i++) {
        expect(isWalkSegmentClear(path[i], path[i + 1]), `${stop} arrival segment ${i}`).toBe(true)
      }
    }
    // Stops whose raw pin sits inside furniture get no final hop at all,
    // on the close-range shortcut as well as on solved routes.
    for (const stop of ['grocery', 'ba-sau'] as const) {
      const pin = cityStopPoint(stop)
      const arrival = constrain({ x: pin.x, z: pin.z }, true)
      clearCityGpsRouteCache()
      expect(resolveCityGpsRoute(arrival, pin).length, `${stop} blocked final hop`).toBe(1)
    }
  })
})

it('searches for the way to a city stop only once during a whole drive on the safari', () => {
  clearCityGpsRouteCache()
  const before = gpsRouteStats.solves
  for (let x = -260; x > -760; x -= 5) expect(resolveCityGpsRoute({ x, z: 60 }, cityStops.bus).length).toBeGreaterThan(1)
  expect(gpsRouteStats.solves - before).toBe(1)
})

describe('projectNextRaceTurn', () => {
  it('points into an upcoming left or right turn from a long straight instead of pointing straight ahead', () => {
    const rightTurnLoop = [
      { x: -50, y: 0, z: -60 },
      { x: -50, y: 0, z: 60 },
      { x: 50, y: 0, z: 60 },
      { x: 50, y: 0, z: -60 },
    ]
    const leftTurnLoop = [
      { x: 50, y: 0, z: -60 },
      { x: 50, y: 0, z: 60 },
      { x: -50, y: 0, z: 60 },
      { x: -50, y: 0, z: -60 },
    ]
    // Player is early on the north-bound straight (0°), well before the turn.
    const rightAhead = projectNextRaceTurn(0.05, 64, 64, 1, rightTurnLoop)
    expect(rightAhead).not.toBeNull()
    expect(rightAhead!.angleDeg).toBeGreaterThan(180)
    expect(rightAhead!.angleDeg).toBeLessThan(330)

    const leftAhead = projectNextRaceTurn(0.05, 64, 64, 1, leftTurnLoop)
    expect(leftAhead).not.toBeNull()
    expect(leftAhead!.angleDeg).toBeGreaterThan(30)
    expect(leftAhead!.angleDeg).toBeLessThan(180)
  })

  it('stays continuous across lap boundaries and hides turns after the final finish', () => {
    const beforeLap = projectNextRaceTurn(0.495, 64, 64, 2)
    const afterLap = projectNextRaceTurn(0.505, 64, 64, 2)
    expect(beforeLap).not.toBeNull()
    expect(afterLap).not.toBeNull()
    expect(Math.hypot(afterLap!.x - beforeLap!.x, afterLap!.y - beforeLap!.y)).toBeLessThan(6)

    // Approaching and past the final finish line: no turn after the finish.
    expect(projectNextRaceTurn(0.995, 64, 64, 2)).toBeNull()
    expect(projectNextRaceTurn(1.0, 64, 64, 2)).toBeNull()
  })

  it('advances smoothly past a turn onto the next curve', () => {
    const beforeCorner = projectNextRaceTurn(0.01, 64, 64, 1)
    const afterCorner = projectNextRaceTurn(0.14, 64, 64, 1)
    expect(beforeCorner).not.toBeNull()
    expect(afterCorner).not.toBeNull()
    expect(Math.hypot(afterCorner!.x - beforeCorner!.x, afterCorner!.y - beforeCorner!.y)).toBeGreaterThan(2)
    const player = projectRacerProgress(0.01, 64, 64, 1)
    expect(Math.hypot(beforeCorner!.x - player.x, beforeCorner!.y - player.y)).toBeGreaterThan(1)
  })
})
