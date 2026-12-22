// Pure 2D north-up projection and district lookup for the GTA V radar,
// full interactive Binh Minh City pause map, and Grand Prix track radar.
// Zero DOM, React, or Babylon imports.
import { ARENA, grandPrixPath, pointAt, trackLength } from './grandPrix'
import {
  cemeteryIsland,
  cityBackLane,
  cityBridge,
  cityBuildingFootprints,
  cityEastLane,
  cityGarden,
  cityLand,
  cityLanding,
  cityNorthLand,
  cityPlayground,
  citySquare,
  cityStadiumApproach,
  cityStops,
  cityStreet,
  cityWestLand,
  cityZones,
  coastalBalcony,
  fishingSpot,
  isWalkSegmentClear,
  plaza,
  route,
  shipDeck,
  singlesGate,
  type CityStop,
  type CityZone,
  type Point,
  type Rect,
} from './walkmap'

export type ProjectedPoint = { x: number; y: number }
export type ProjectedRect = { x: number; y: number; w: number; h: number }
export type ProjectedPose = { x: number; y: number; angleDeg: number }
export type RadarPose = { x: number; z: number; yaw: number; cameraYaw: number }

export const CITY_WORLD_BOUNDS: Rect = {
  x0: -178,
  x1: 42,
  z0: -102,
  z1: 82,
}

export const CITY_MAP_LANDMARKS: readonly Rect[] = [
  cityWestLand,
  cityLand,
  cityNorthLand,
  cityPlayground,
  plaza,
  shipDeck,
  cemeteryIsland,
]

export const CITY_MAP_ROADS: readonly Rect[] = [
  cityBridge,
  cityLanding,
  cityStreet,
  citySquare,
  cityGarden,
  cityBackLane,
  cityEastLane,
  cityStadiumApproach,
]

export const CITY_MAP_BUILDINGS: readonly Rect[] = cityBuildingFootprints

export const CITY_ARENA_ELLIPSE = {
  x: ARENA.x,
  z: ARENA.z,
  rx: ARENA.foundationRx,
  rz: ARENA.foundationRz,
  innerRx: ARENA.floorRx,
  innerRz: ARENA.floorRz,
}

export const CITY_COURT_PIN: Point = { x: singlesGate.x, z: singlesGate.z }
export const CITY_FISHING_PIN: Point = { x: fishingSpot.x, z: fishingSpot.z }

export function zoneBlipColor(zone: CityZone): string {
  switch (zone) {
    case 'sport': return '#58c973'
    case 'food': return '#e69156'
    case 'shop': return '#4fa8e8'
    case 'play': return '#a88bf5'
    case 'nature': return '#7cd89a'
    case 'home': return '#d9e4ee'
  }
}

/**
 * Projects world (x, z) onto a right-handed top-down north-up SVG frame
 * (+Z up, -X right), matching the rotating radar when facing +Z (cameraYaw = PI).
 */
export function projectCityPoint(
  point: Point,
  width: number,
  height: number,
  bounds: Rect = CITY_WORLD_BOUNDS,
): ProjectedPoint {
  const spanX = bounds.x1 - bounds.x0
  const spanZ = bounds.z1 - bounds.z0
  const x = spanX > 0 ? (1 - (point.x - bounds.x0) / spanX) * width : 0
  const y = spanZ > 0 ? (1 - (point.z - bounds.z0) / spanZ) * height : 0
  return { x, y }
}

/** Projects a world rectangle onto north-up SVG coordinates with positive width/height. */
export function projectCityRect(
  rect: Rect,
  width: number,
  height: number,
  bounds: Rect = CITY_WORLD_BOUNDS,
): ProjectedRect {
  const a = projectCityPoint({ x: rect.x0, z: rect.z0 }, width, height, bounds)
  const b = projectCityPoint({ x: rect.x1, z: rect.z1 }, width, height, bounds)
  return {
    x: Math.min(a.x, b.x),
    y: Math.min(a.y, b.y),
    w: Math.abs(b.x - a.x),
    h: Math.abs(b.y - a.y),
  }
}

/**
 * Converts Babylon yaw (radians, where forward = (sin(yaw), cos(yaw))) into
 * clockwise compass degrees for a north-up SVG chevron pointing up at 0 deg.
 */
export function playerHeadingDeg(yaw: number): number {
  const deg = (yaw * 180) / Math.PI
  return ((deg % 360) + 360) % 360
}

/**
 * Projects a world point onto a camera-up rotating radar centered on `origin`.
 * Matches `joystickWorldMove` in right-handed Y-up space:
 * camera forward = (-sin(cameraYaw), -cos(cameraYaw)),
 * camera right   = (cos(cameraYaw), -sin(cameraYaw)).
 */
export function projectRadarPoint(
  point: Point,
  origin: Point,
  cameraYaw: number,
  width: number,
  height: number,
  scale: number,
): ProjectedPoint {
  const dx = point.x - origin.x
  const dz = point.z - origin.z
  const sin = Math.sin(cameraYaw)
  const cos = Math.cos(cameraYaw)
  const right = dx * cos - dz * sin
  const forward = -dx * sin - dz * cos
  return {
    x: width / 2 + right * scale,
    y: height / 2 - forward * scale,
  }
}

/** SVG clockwise rotation (degrees) for the world layer in a camera-up radar. */
export function radarWorldRotationDeg(cameraYaw: number): number {
  return (cameraYaw * 180) / Math.PI
}

/** Clockwise degrees for an upward-pointing player chevron relative to camera heading. */
export function radarPlayerChevronDeg(playerYaw: number, cameraYaw: number): number {
  const deg = ((cameraYaw - playerYaw) * 180) / Math.PI
  return ((deg % 360) + 360) % 360
}

/**
 * Intersects a ray from the radar center in screen direction `(dirRight, dirDown)`
 * with the inset radar border rectangle so perimeter markers glide along the frame.
 */
export function projectRadarEdgeMarker(
  dirRight: number,
  dirDown: number,
  width: number,
  height: number,
  inset = 8,
): ProjectedPoint {
  const cx = width / 2
  const cy = height / 2
  const halfW = Math.max(1, cx - inset)
  const halfH = Math.max(1, cy - inset)
  if (Math.abs(dirRight) < 1e-6 && Math.abs(dirDown) < 1e-6) {
    return { x: cx, y: inset }
  }
  const tx = Math.abs(dirRight) > 1e-6 ? halfW / Math.abs(dirRight) : Infinity
  const ty = Math.abs(dirDown) > 1e-6 ? halfH / Math.abs(dirDown) : Infinity
  const t = Math.min(tx, ty)
  return {
    x: cx + dirRight * t,
    y: cy + dirDown * t,
  }
}

/** Perimeter position of the world +Z (North) indicator on a camera-up radar. */
export function radarNorthMarker(
  cameraYaw: number,
  width: number,
  height: number,
  inset = 8,
): ProjectedPoint {
  return projectRadarEdgeMarker(-Math.sin(cameraYaw), Math.cos(cameraYaw), width, height, inset)
}

function computeWalkableCityRoute(from: Point, to: Point): Point[] {
  const waypoints = route(from, to, true)
  // No walkable route means no GPS line: a crow-flies fallback would promise a
  // walk through walls that the constrained walker cannot follow.
  if (waypoints.length === 0) return []
  return [from, ...waypoints]
}

function withRouteTip(path: Point[], to: Point): Point[] {
  const last = path[path.length - 1]
  // The tip reaches the raw stop pin only when that last hop is itself walkable;
  // pins inside furniture (Bà Sáu's bench) keep the line at the walkable goal.
  if (last && Math.hypot(last.x - to.x, last.z - to.z) > 0.05 && isWalkSegmentClear(last, to)) {
    return [...path, to]
  }
  return path
}

/** Walkable GPS polyline from `from` to `to` across streets, bridge, and gates. */
export function computeCityGpsRoute(from: Point, to: Point): Point[] {
  return withRouteTip(computeWalkableCityRoute(from, to), to)
}

const GPS_CACHE_LIMIT = 4
const GPS_OFF_ROUTE_THRESHOLD_M = 12

type GpsCacheEntry = {
  goalKey: string
  path: Point[]
  from: Point
}

const gpsRouteCache: GpsCacheEntry[] = []

/** Fresh pathfinding runs, exported so tests can prove cached walks never re-solve. */
export const gpsRouteStats = { solves: 0 }

function gpsGoalKey(goal: Point): string {
  return `${goal.x.toFixed(2)},${goal.z.toFixed(2)}`
}

function gpsWalkRegion(point: Point): 'city' | 'ship' | 'club' {
  if (point.x < -18) return 'city'
  if (point.x > coastalBalcony.x1) return 'ship'
  return 'club'
}

/**
 * Trims a cached GPS polyline to start at `from` without re-running pathfinding.
 * Returns null when `from` drifts farther than `maxOffRouteM` from the polyline,
 * crosses into a different walk region/enclosure, or is blocked from the join vertex.
 */
export function trimCityGpsRoute(
  path: readonly Point[],
  from: Point,
  maxOffRouteM = GPS_OFF_ROUTE_THRESHOLD_M,
): Point[] | null {
  if (path.length < 2) return null
  let bestIdx = 0
  let bestDist = Infinity
  let bestProj: Point = path[0]

  for (let i = 0; i < path.length - 1; i++) {
    const a = path[i]
    const b = path[i + 1]
    const abx = b.x - a.x
    const abz = b.z - a.z
    const lenSq = abx * abx + abz * abz
    const t = lenSq > 1e-6 ? Math.max(0, Math.min(1, ((from.x - a.x) * abx + (from.z - a.z) * abz) / lenSq)) : 0
    const projX = a.x + abx * t
    const projZ = a.z + abz * t
    const dist = Math.hypot(from.x - projX, from.z - projZ)
    if (dist <= bestDist + 1e-4) {
      bestDist = dist
      bestIdx = i
      bestProj = { x: projX, z: projZ }
    }
  }

  if (bestDist > maxOffRouteM) return null
  // Region drift is judged against the nearest point on the polyline, not the
  // join vertex ahead: walking along a route that crosses a region boundary
  // (the bridge portal) must keep trimming instead of re-solving every frame.
  if (gpsWalkRegion(from) !== gpsWalkRegion(bestProj)) return null

  const tail = path.slice(bestIdx + 1)
  const includeProj =
    bestDist > 0.75 &&
    Math.hypot(bestProj.x - tail[0].x, bestProj.z - tail[0].z) > 0.5
  const joinVertex = includeProj ? bestProj : tail[0]
  if (!isWalkSegmentClear(from, joinVertex)) return null

  return includeProj ? [from, bestProj, ...tail] : [from, ...tail]
}

/**
 * Returns a walkable GPS polyline to `to`, reusing and trimming the cached route
 * for that goal while the player stays within `maxOffRouteM` of the polyline.
 */
export function resolveCityGpsRoute(
  from: Point,
  to: Point,
  maxOffRouteM = GPS_OFF_ROUTE_THRESHOLD_M,
): Point[] {
  // Close range: draw the hop only when it is itself walkable, so an arrival
  // next to furniture (Bà Sáu's bench, the bus shelter) shows no line into it.
  if (Math.hypot(from.x - to.x, from.z - to.z) < 0.75) {
    return isWalkSegmentClear(from, to) ? [from, to] : [from]
  }
  const key = gpsGoalKey(to)
  const idx = gpsRouteCache.findIndex((entry) => entry.goalKey === key)
  if (idx >= 0) {
    const entry = gpsRouteCache[idx]
    if (entry.path.length === 0) {
      // No walkable route exists from a nearby origin; stay quiet until the
      // player moves on instead of re-solving every frame.
      if (Math.hypot(from.x - entry.from.x, from.z - entry.from.z) <= maxOffRouteM) return []
    } else {
      const trimmed = trimCityGpsRoute(entry.path, from, maxOffRouteM)
      if (trimmed) return withRouteTip(trimmed, to)
    }
  }
  gpsRouteStats.solves += 1
  const fresh = computeWalkableCityRoute(from, to)
  if (idx >= 0) gpsRouteCache.splice(idx, 1)
  gpsRouteCache.push({ goalKey: key, path: fresh, from: { x: from.x, z: from.z } })
  if (gpsRouteCache.length > GPS_CACHE_LIMIT) gpsRouteCache.shift()
  return withRouteTip(fresh, to)
}

export function clearCityGpsRouteCache(): void {
  gpsRouteCache.length = 0
}

export const CITY_STOP_LIST: readonly CityStop[] = Object.keys(cityStops) as CityStop[]

export function cityStopZone(stop: CityStop): CityZone {
  return cityZones[stop]
}

export function cityStopPoint(stop: CityStop): Point {
  return { x: cityStops[stop].x, z: cityStops[stop].z }
}

export function cityDistanceMetres(from: Point, to: Point): number {
  return Math.round(Math.hypot(from.x - to.x, from.z - to.z))
}

// --- Grand Prix track radar projection -------------------------------------

export function sampleGrandPrixTrack(segments = 120): Point[] {
  const count = Math.max(8, Math.floor(segments))
  const total = trackLength(grandPrixPath)
  const out: Point[] = []
  for (let i = 0; i < count; i++) {
    const sample = pointAt((i / count) * total, grandPrixPath)
    out.push({ x: sample.x, z: sample.z })
  }
  return out
}

const sampledTrack = sampleGrandPrixTrack(120)

export const GRAND_PRIX_BOUNDS: Rect = (() => {
  let x0 = Infinity
  let x1 = -Infinity
  let z0 = Infinity
  let z1 = -Infinity
  for (const pt of sampledTrack) {
    if (pt.x < x0) x0 = pt.x
    if (pt.x > x1) x1 = pt.x
    if (pt.z < z0) z0 = pt.z
    if (pt.z > z1) z1 = pt.z
  }
  const padX = Math.max(6, (x1 - x0) * 0.14)
  const padZ = Math.max(6, (z1 - z0) * 0.18)
  return { x0: x0 - padX, x1: x1 + padX, z0: z0 - padZ, z1: z1 + padZ }
})()

export function projectGrandPrixTrack(
  width: number,
  height: number,
): { points: string; start: ProjectedPose } {
  const coords = sampledTrack.map((pt) => {
    const p = projectCityPoint(pt, width, height, GRAND_PRIX_BOUNDS)
    return `${p.x.toFixed(1)},${p.y.toFixed(1)}`
  })
  const startSample = pointAt(0, grandPrixPath)
  const startPt = projectCityPoint(startSample, width, height, GRAND_PRIX_BOUNDS)
  return {
    points: coords.join(' '),
    start: { x: startPt.x, y: startPt.y, angleDeg: playerHeadingDeg(-startSample.yaw) },
  }
}

export function projectRacerProgress(
  progress: number,
  width: number,
  height: number,
  laps = 1,
): ProjectedPose {
  const safe = Number.isFinite(progress) ? progress : 0
  const lapCount = Number.isFinite(laps) && laps > 0 ? laps : 1
  const wrapped = (((safe * lapCount) % 1) + 1) % 1
  const total = trackLength(grandPrixPath)
  const sample = pointAt(wrapped * total, grandPrixPath)
  const pt = projectCityPoint(sample, width, height, GRAND_PRIX_BOUNDS)
  return { x: pt.x, y: pt.y, angleDeg: playerHeadingDeg(-sample.yaw) }
}

// --- District resolution for the bottom-right GTA V fade label -------------

export type DistrictId = 'ship' | 'club' | 'plaza' | 'street' | 'square' | 'arena' | 'west'

export function districtForState({
  stop,
  inHall,
  onDeck,
  pos,
}: {
  stop: CityStop | null
  inHall: boolean
  onDeck: boolean
  pos: Point
}): DistrictId {
  if (onDeck) return 'ship'
  if (inHall) return 'club'
  if (stop === 'race' || (pos.x >= cityPlayground.x0 && pos.x <= cityPlayground.x1 && pos.z >= cityPlayground.z0 && pos.z <= cityPlayground.z1)) {
    return 'arena'
  }
  if (pos.x >= -20) return 'plaza'
  if (pos.x < -82) return 'west'
  if (pos.x <= -53.9 && pos.z >= 12.8 && pos.z <= 33.4) return 'square'
  return 'street'
}
