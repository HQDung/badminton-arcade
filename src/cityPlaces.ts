// The places drawn on the city map, and the sheet they are drawn on. The sheet
// is the real world from above, north up: every point goes through onSheet().
// Busy streets are given more paper than empty ground, along each axis on its
// own, so nothing ever changes order or side. No DOM or Babylon.
import { cityStops, fishingSpot, shipEntry, singlesGate, type CityStop, type Point } from './walkmap'

export type PlaceId = 'court' | 'ship' | 'fish' | CityStop

export type Place = {
  id: PlaceId
  // Where its building or ground really is, in the world and on the sheet.
  at: Point
  x: number
  y: number
  // How big its picture is drawn.
  size: number
  // How far its name sits from the picture's foot.
  name: readonly [x: number, y: number]
  // People and corners found here, each a stop of its own.
  inside?: readonly CityStop[]
}

export const sheetSize = { w: 790, h: 1030 }

type Knot = readonly [world: number, sheet: number]
// West is to the right when north is up, as on the radar.
const across: readonly Knot[] = [
  [-184, 790], [-178, 774], [-170, 762], [-140, 704], [-110, 652], [-97, 626], [-82, 590], [-72.5, 540], [-62.9, 486],
  [-58.4, 452], [-53, 420], [-48.8, 388], [-41.5, 296], [-36.4, 254], [-31, 236], [-25, 203], [-19, 188], [0, 126], [19, 64], [33, 38], [50, 0],
]
const down: readonly Knot[] = [
  [-106, 1030], [-100, 990], [-58, 922], [-46, 888], [-18, 808], [-10, 776], [-2, 752], [9.6, 716], [13, 694], [19, 648], [25, 584],
  [30.2, 524], [34, 468], [40, 398], [47, 336], [60, 222], [72.5, 122], [78, 78], [90, 0],
]
function along(knots: readonly Knot[], value: number): number {
  let i = 1
  while (i < knots.length - 1 && value > knots[i][0]) i++
  const [a, b] = [knots[i - 1], knots[i]]
  return a[1] + (b[1] - a[1]) * (value - a[0]) / (b[0] - a[0])
}

export const onSheet = ({ x, z }: Point): { x: number; y: number } => ({ x: along(across, x), y: along(down, z) })

const sizes: Partial<Record<PlaceId, number>> = { court: 0.8, nursing: 0.78, race: 1.05, garden: 0.66, pho: 0.62, 'nghia-trang': 0.64, cho: 0.56, 'am-thuc': 0.56, 'khu-dan-cu': 0.52, ship: 0.56, fish: 0.5 }

const place = (id: PlaceId, x: number, z: number, name: readonly [number, number] = [0, 0], inside?: readonly CityStop[]): Place => (
  { id, at: { x, z }, ...onSheet({ x, z }), size: sizes[id] ?? 0.58, name, inside }
)

export const places: readonly Place[] = [
  place('vuon-rau', -75, 72.5, [0, -76]),
  place('san-khau', -90, 60, [-10, 4]),
  place('the-thao', -140, 55, [8, 0]),
  place('race', -51.3, 55, [0, -4]),
  place('park', -71, 39.5, [4, 0], ['bin', 'ong-tu']),
  place('khu-dan-cu', -150, 28, [-30, -90], ['co-lan', 'chu-bay']),
  place('bus', -39.3, 33.2, [8, -88]),
  place('nursing', -72.5, 27.2, [0, 2], ['ba-sau', 'cu-an', 'cu-tap', 'cu-che']),
  place('cho', -101, 35, [10, -90]),
  place('pho', -41.5, 19, [-4, 0]),
  place('grocery', -48.8, 19, [-4, 0]),
  place('square', -58.6, 26.8, [-26, -92], ['chi-che']),
  place('am-thuc', -97, 22.5, [22, 0]),
  place('garden', -60.5, 15, [10, 4]),
  place('court', 0, 2, [0, 2]),
  place('ship', 32.6, 31, [8, 0]),
  place('fish', -28, 30.2, [6, 0]),
  place('nghia-trang', cityStops['nghia-trang'].x, -22, [-6, 118]),
]

export function placePoint(id: PlaceId): Point {
  if (id === 'court') return singlesGate
  if (id === 'ship') return shipEntry
  if (id === 'fish') return fishingSpot
  return cityStops[id]
}

export function placeOfStop(stop: CityStop): Place {
  return places.find((place) => place.id === stop || place.inside?.includes(stop))!
}

// The place a visitor counts as being at.
export function nearestPlace(from: Point): Place {
  let best = places[0]
  let distance = Infinity
  for (const place of places) {
    const to = placePoint(place.id)
    const d = Math.hypot(from.x - to.x, from.z - to.z)
    if (d < distance) { best = place; distance = d }
  }
  return best
}
