import { describe, expect, it } from 'vitest'
import {
  CITY_WORLD_BOUNDS,
  clearCityGpsRouteCache,
  computeCityGpsRoute,
  districtForState,
  GRAND_PRIX_BOUNDS,
  playerHeadingDeg,
  projectCityPoint,
  projectCityRect,
  projectGrandPrixTrack,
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
import { cityStops } from './walkmap'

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
      projectCityPoint(cityStops['the-thao'], 300, 186),
    )
    expect(mapSign).not.toBe(0)
    for (const yaw of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) {
      const radarSign = winding(
        projectRadarPoint(cityStops.pho, origin, yaw, 118, 70, 1.4),
        projectRadarPoint(cityStops.race, origin, yaw, 118, 70, 1.4),
        projectRadarPoint(cityStops['the-thao'], origin, yaw, 118, 70, 1.4),
      )
      expect(radarSign).toBe(mapSign)
    }
  })

  it('keeps all 23 city stops strictly inside the full map frame', () => {
    const entries = Object.entries(cityStops)
    expect(entries).toHaveLength(23)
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

  it('trims a cached GPS polyline as the player walks and invalidates when off-route or across regions', () => {
    const base: Array<{ x: number; z: number }> = [
      { x: 0, z: 32 },
      { x: -10, z: 30 },
      { x: -20, z: 30 },
      { x: -41, z: 26 },
    ]
    // Stepping 4.4 m aside at spawn stays within threshold and keeps the cached route.
    const stepped = trimCityGpsRoute(base, { x: -4.4, z: 32 })
    expect(stepped).not.toBeNull()
    expect(stepped![0]).toEqual({ x: -4.4, z: 32 })
    expect(stepped![stepped!.length - 1]).toEqual(base[base.length - 1])

    // Advancing past the first segment drops the old start vertex.
    const mid = trimCityGpsRoute(base, { x: -15, z: 30 })
    expect(mid).toEqual([
      { x: -15, z: 30 },
      { x: -20, z: 30 },
      { x: -41, z: 26 },
    ])

    // Drifting farther than threshold forces recomputation.
    expect(trimCityGpsRoute(base, { x: -10, z: 50 })).toBeNull()

    // Crossing walk region (club vs city-only route) forces recomputation even if geometrically close.
    const cityOnly = [
      { x: -20, z: 30 },
      { x: -41, z: 26 },
    ]
    expect(trimCityGpsRoute(cityOnly, { x: -15, z: 30 })).toBeNull()

    // resolveCityGpsRoute reuses cache for nearby moves and returns a complete path to the goal.
    clearCityGpsRouteCache()
    const to = { x: cityStops['am-thuc'].x, z: cityStops['am-thuc'].z }
    const first = resolveCityGpsRoute({ x: 0, z: 32 }, to)
    const second = resolveCityGpsRoute({ x: -4.4, z: 32 }, to)
    expect(first.length).toBeGreaterThan(2)
    expect(second[0]).toEqual({ x: -4.4, z: 32 })
    expect(second[second.length - 1].x).toBeCloseTo(to.x, 3)
    expect(second[second.length - 1].z).toBeCloseTo(to.z, 3)
  })
})
