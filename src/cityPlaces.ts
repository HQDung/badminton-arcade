// The places drawn on the city map: where each sits on the illustrated sheet
// (790 x 1270, north up, not to scale), where it is in the world, and which
// stops are inside it. No DOM or Babylon.
import { cityStops, fishingSpot, shipEntry, singlesGate, type CityStop, type Point } from './walkmap'

export type PlaceId = 'court' | 'ship' | 'fish' | CityStop

export type Place = {
  id: PlaceId
  x: number
  y: number
  // People and corners found here, each a stop of its own.
  inside?: readonly CityStop[]
}

export const places: readonly Place[] = [
  { id: 'vuon-rau', x: 330, y: 160 },
  { id: 'san-khau', x: 520, y: 133 },
  { id: 'the-thao', x: 690, y: 206 },
  { id: 'race', x: 160, y: 313 },
  { id: 'park', x: 335, y: 379, inside: ['bin', 'ong-tu'] },
  { id: 'khu-dan-cu', x: 690, y: 446, inside: ['co-lan', 'chu-bay'] },
  { id: 'bus', x: 92, y: 525 },
  { id: 'nursing', x: 350, y: 592, inside: ['ba-sau', 'cu-an', 'cu-tap', 'cu-che'] },
  { id: 'cho', x: 560, y: 439 },
  { id: 'pho', x: 130, y: 725 },
  { id: 'grocery', x: 300, y: 811 },
  { id: 'square', x: 450, y: 758, inside: ['chi-che'] },
  { id: 'am-thuc', x: 600, y: 652 },
  { id: 'garden', x: 455, y: 964 },
  { id: 'court', x: 250, y: 1051 },
  { id: 'ship', x: 95, y: 931 },
  { id: 'fish', x: 95, y: 1150 },
  { id: 'nghia-trang', x: 665, y: 991 },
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

// Where the player counts as being on the drawing.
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
