// Pure data for the "Bình Minh City" map in the Menu sheet: the 21 city
// stops in six fixed groups, straight-line distances from the player and
// the quest marker (✓ done / ▶ current) for each stop. No DOM or Babylon.
import { atCemetery, cityArrival, cityStops, cityZones, type CityStop, type CityZone, type Point } from './walkmap'
import { questSteps, type QuestState } from './cityGame'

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
export const walkPastStops: readonly CityStop[] = ['khu-dan-cu', 'tuan-tour']

export type CityMapMark = 'done' | 'active'

export type CityMapRow = {
  stop: CityStop
  zone: CityZone
  x: number
  z: number
  distance: number
  mark?: CityMapMark
  walkPast: boolean
}

export type CityMapGroup = { id: CityMapGroupId; rows: CityMapRow[] }

export function cityMapDistance(from: Point, stop: CityStop): number {
  if (stop === 'nghia-trang' && atCemetery(from)) return 0
  const to = cityArrival(stop)
  return Math.round(Math.hypot(from.x - to.x, from.z - to.z))
}

export function questMarks(quest: QuestState): Partial<Record<CityStop, CityMapMark>> {
  const marks: Partial<Record<CityStop, CityMapMark>> = {}
  questSteps.forEach((step, index) => {
    const place = step.place as CityStop
    if (index < quest.step) marks[place] = 'done'
    else if (index === quest.step && !quest.done) marks[place] = 'active'
  })
  return marks
}

export function cityMapRows(from: Point, quest: QuestState): CityMapGroup[] {
  const marks = questMarks(quest)
  return cityMapGroups.map((group) => ({
    id: group.id,
    rows: group.stops.map((stop) => ({
      stop,
      zone: cityZones[stop],
      x: cityStops[stop].x,
      z: cityStops[stop].z,
      distance: cityMapDistance(from, stop),
      mark: marks[stop],
      walkPast: walkPastStops.includes(stop),
    })),
  }))
}

// Where a quest step sends the player; undefined once the day is complete.
export function questTargetStop(quest: QuestState): CityStop | undefined {
  if (quest.done) return undefined
  return questSteps[Math.min(quest.step, questSteps.length - 1)]?.place as CityStop | undefined
}
