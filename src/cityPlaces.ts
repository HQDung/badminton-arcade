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

export const sheetSize = { w: 840, h: 1080 }

type Knot = readonly [world: number, sheet: number]
// West is to the right when north is up, as on the radar. The city keeps one
// scale along each axis between its streets, so the grid stays a grid.
const across: readonly Knot[] = [
  [-184, 840], [-178, 824], [-170, 806], [-143.6, 704], [-136.4, 676], [-108.4, 562], [-102.6, 536], [-74.6, 422], [-67.6, 390],
  [-36.9, 196], [-31, 178], [-25, 158], [-19, 144], [0, 92], [19, 50], [33, 34], [50, -14],
]
const down: readonly Knot[] = [
  [-106, 1080], [-100, 1046], [-58, 968], [-18, 852], [-10, 812], [78, 122], [90, 0],
]
function along(knots: readonly Knot[], value: number): number {
  let i = 1
  while (i < knots.length - 1 && value > knots[i][0]) i++
  const [a, b] = [knots[i - 1], knots[i]]
  return a[1] + (b[1] - a[1]) * (value - a[0]) / (b[0] - a[0])
}

export const onSheet = ({ x, z }: Point): { x: number; y: number } => ({ x: along(across, x), y: along(down, z) })

const sizes: Partial<Record<PlaceId, number>> = { court: 0.62, nursing: 0.66, race: 0.7, garden: 0.6, park: 0.8, pho: 0.46, grocery: 0.46, bus: 0.46, square: 0.44, 'nghia-trang': 0.6, 'khu-dan-cu': 0.56, ship: 0.44, fish: 0.42 }

const place = (id: PlaceId, x: number, z: number, name: readonly [number, number] = [0, 0], inside?: readonly CityStop[]): Place => (
  { id, at: { x, z }, ...onSheet({ x, z }), size: sizes[id] ?? 0.58, name, inside }
)

export const places: readonly Place[] = [
  place('race', -53, 55, [0, 4]),
  place('garden', -156, 63, [-12, 0]),
  place('park', -156, 11, [0, 4], ['bin', 'ong-tu']),
  place('khu-dan-cu', -121, 42, [0, 6], ['co-lan', 'chu-bay']),
  place('bus', -41.5, 34.6, [78, -34]),
  place('nursing', -88, 19.5, [0, 0], ['ba-sau', 'cu-an', 'cu-tap', 'cu-che']),
  place('pho', -41, 20, [-20, 2]),
  place('grocery', -49.3, 20, [28, 2]),
  place('square', -71, 29.15, [52, -88], ['chi-che']),
  place('court', 0, 2, [0, 2]),
  place('ship', 32.6, 31, [22, 0]),
  place('fish', -28, 30.2, [0, 4]),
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
