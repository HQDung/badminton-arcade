// Pure data for the "Bình Minh City" map in the Menu sheet: the 21 city
// stops in six fixed groups and straight-line distances from the player.
// No DOM or Babylon.
import { npcStops } from './cityStops'
import { atCemetery, cityArrival, cityStops, cityZones, type CityStop, type CityZone, type Point } from './walkmap'

export type CityMapGroupId = 'food' | 'shop' | 'play' | 'nature' | 'home' | 'sport'

// Group order is fixed, not sorted by distance, so the list stays where the
// player last saw it.
export const cityMapGroups: readonly { id: CityMapGroupId; stops: readonly CityStop[] }[] = [
  { id: 'food', stops: ['pho', 'chi-che', 'cu-an'] },
  { id: 'shop', stops: ['grocery'] },
  { id: 'play', stops: ['square', 'bin', 'ong-tu', 'tuan-tour', 'rap-xiec', 'flappy-bird', 'casilo'] },
  { id: 'nature', stops: ['garden', 'park', 'nghia-trang', 'safari'] },
  { id: 'home', stops: ['nursing', 'ba-sau', 'bus', 'khu-dan-cu', 'co-lan', 'chu-bay', 'cu-che'] },
  { id: 'sport', stops: ['race', 'boxing', 'cu-tap'] },
]

// A stop you stroll past: shown on the map, but it has no action to offer.
export const walkPastStops: readonly CityStop[] = ['khu-dan-cu', 'tuan-tour', ...npcStops]

export type CityMapRow = {
  stop: CityStop
  zone: CityZone
  x: number
  z: number
  distance: number
  walkPast: boolean
}

export type CityMapGroup = { id: CityMapGroupId; rows: CityMapRow[] }

export function cityMapDistance(from: Point, stop: CityStop): number {
  if (stop === 'nghia-trang' && atCemetery(from)) return 0
  const to = cityArrival(stop)
  return Math.round(Math.hypot(from.x - to.x, from.z - to.z))
}

export function cityMapRows(from: Point): CityMapGroup[] {
  return cityMapGroups.map((group) => ({
    id: group.id,
    rows: group.stops.map((stop) => ({
      stop,
      zone: cityZones[stop],
      x: cityStops[stop].x,
      z: cityStops[stop].z,
      distance: cityMapDistance(from, stop),
      walkPast: walkPastStops.includes(stop),
    })),
  }))
}
