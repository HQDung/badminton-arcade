// Pure 2D north-up projection and district lookup for the GTA V radar,
// full interactive Binh Minh City pause map, and Grand Prix track radar.
// Zero DOM, React, or Babylon imports.
import { ARENA, grandPrixPath, pointAt, trackLength } from './grandPrix'
import {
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
  fishingSpot,
  plaza,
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

export const CITY_WORLD_BOUNDS: Rect = {
  x0: -174,
  x1: 42,
  z0: -14,
  z1: 82,
}

export const CITY_MAP_LANDMARKS: readonly Rect[] = [
  cityWestLand,
  cityLand,
  cityNorthLand,
  cityPlayground,
  plaza,
  shipDeck,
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

/** Projects world (x = east, z = north) onto north-up SVG coordinates. */
export function projectCityPoint(
  point: Point,
  width: number,
  height: number,
  bounds: Rect = CITY_WORLD_BOUNDS,
): ProjectedPoint {
  const spanX = bounds.x1 - bounds.x0
  const spanZ = bounds.z1 - bounds.z0
  const x = spanX > 0 ? ((point.x - bounds.x0) / spanX) * width : 0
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
  const nw = projectCityPoint({ x: rect.x0, z: rect.z1 }, width, height, bounds)
  const se = projectCityPoint({ x: rect.x1, z: rect.z0 }, width, height, bounds)
  return { x: nw.x, y: nw.y, w: se.x - nw.x, h: se.y - nw.y }
}

/** Player-centered world window for the compact walking radar. */
export function radarWindowFor(
  player: Point,
  halfWidth = 42,
  halfHeight = 25,
): Rect {
  return {
    x0: player.x - halfWidth,
    x1: player.x + halfWidth,
    z0: player.z - halfHeight,
    z1: player.z + halfHeight,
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
    start: { x: startPt.x, y: startPt.y, angleDeg: playerHeadingDeg(startSample.yaw) },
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
  return { x: pt.x, y: pt.y, angleDeg: playerHeadingDeg(sample.yaw) }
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
