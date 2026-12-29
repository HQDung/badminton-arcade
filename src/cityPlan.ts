// The plan of Bình Minh City: a grid of streets and the lots between them. The
// 3D city, the city map and the corner radar are all drawn from this one list.
// Empty lots carry a number and stay free for what comes next. No DOM or Babylon.
import { gateBridge } from './gateLayout'
import { casiloSite } from './casiloLayout'
import { flightWay } from './flightLayout'
import { cityHomesLot, cityKitePark, festivalZ, type Rect } from './walkmap'

export type CityArea = 'play' | 'shop' | 'care' | 'home' | 'sea'
export type CityLot = { rect: Rect; area: CityArea; free?: number }

const strip = (x0: number, x1: number, z0: number, z1: number): Rect => ({ x0, x1, z0, z1 })

// The wide avenue from the bridge to the beach, on the bridge's centre line, the round square on it, and the
// two avenues crossing it, one of which runs on to the cemetery bridge.
export const cityAvenue: Rect = strip(-170, -36.9, festivalZ - 2.25, festivalZ + 2.25)
export const cityRoundabout = { x: -71, z: festivalZ, r: 6.4 }
export const cityAvenues: readonly Rect[] = [
  cityAvenue, strip(-73.2, -68.8, -9, 77.2), strip(-142.2, -137.8, -10, 77.2),
  strip(-142.2, -68.8, 72.8, 77.2),
  // Along the south shore, past the crossing to the cemetery and on to the bridge of the gate.
  strip(-142.2, gateBridge.x1 + 0.55, -9.2, -5),
]
export const cityLanes: readonly Rect[] = [
  strip(-107.1, -103.9, -5, 72.8), strip(-170, -73.2, 51, 54), strip(-142.2, -36.6, 8.3, 11.3),
  // The ways up to the race gate, the nursing-home door and the lighthouse.
  // The first runs on under the gate and ends below the dark floor of the bowl.
  strip(-57, -53, cityAvenue.z1, 42.7), strip(-76.4, -73.2, 19.3, 22.5), strip(-157.4, -154.6, 54, 57),
  // From the lane behind the shops to the ring flight.
  flightWay,
]

// On the club side of the bridge: straight on from its foot to the way in to the gate.
export const clubSpine: Rect = strip(-1.8, 1.8, 19.8, 39.2)
export const clubLink: Rect = strip(-16.5, clubSpine.x0, festivalZ - 1.3, festivalZ + 1.3)

const columns = { A: [-67.6, -37.5], B: [-102.6, -74.6], C: [-136.4, -108.4], D: [-168.8, -143.6] } as const
const rows = { N2: [55.2, 71.4], N1: [33.2, 49.8], S1: [12.6, 25.6], S2: [-3.6, 7] } as const
const gap = 1

function lots(column: keyof typeof columns, row: keyof typeof rows, area: CityArea, count: number, taken = 0): Omit<CityLot, 'free'>[] {
  const [x0, x1] = columns[column]
  const [z0, z1] = rows[row]
  const width = (x1 - x0 - gap * (count - 1)) / count
  return Array.from({ length: count - taken }, (_, i) => {
    const east = x1 - (i + taken) * (width + gap)
    return { rect: strip(east - width, east, z0, z1), area }
  })
}

const overlaps = (a: Rect, b: Rect) => a.x0 < b.x1 && a.x1 > b.x0 && a.z0 < b.z1 && a.z1 > b.z0
// Casilô's approved mainland parcel (28 x 14 m) spans the two column-C south
// lots. Those two leave the free list; every other lot keeps its number.
const casiloParcel: Rect = casiloSite
const free = [
  ...lots('A', 'S1', 'shop', 4, 2), ...lots('A', 'S2', 'shop', 3),
  ...lots('B', 'N1', 'play', 2), ...lots('B', 'S2', 'care', 2),
  ...lots('C', 'S1', 'home', 2), ...lots('C', 'S2', 'home', 2),
].map((lot, i): CityLot => ({ ...lot, free: i + 1 })).filter((lot) => !overlaps(lot.rect, casiloParcel))
// Lot 6 holds the lake (`parkLake`) and lot 3 the ring flight (flightLayout.ts); the others keep their numbers.
const lakeNumber = 6, flightNumber = 3
export const lakeLot: Rect = free.find((lot) => lot.free === lakeNumber)!.rect
export const flightLot: Rect = free.find((lot) => lot.free === flightNumber)!.rect

const block = (column: keyof typeof columns, row: keyof typeof rows): Rect => (
  strip(columns[column][0], columns[column][1], rows[row][0], rows[row][1])
)
export const cityBeach: Rect = block('D', 'N1')
// Column C, row N2: holds the Jawbreaker Ring ("Đấm vào mồm", boxingLayout.ts); spareLot kept as an alias for existing tests.
export const spareLot: Rect = block('C', 'N2')
export const boxingLot: Rect = spareLot
// The circus tent (circusLayout.ts), beside the race track, behind the lake.
export const circusLot: Rect = block('B', 'N2')
export const cityLots: readonly CityLot[] = [
  { rect: strip(-67.6, -37.5, 33.2, 76.8), area: 'play' },
  { rect: strip(-52.9, -37.5, 12.6, 25.6), area: 'shop' },
  { rect: block('B', 'S1'), area: 'care' },
  { rect: spareLot, area: 'play' },
  { rect: circusLot, area: 'play' }, { rect: cityHomesLot, area: 'home' },
  { rect: block('D', 'N2'), area: 'sea' }, { rect: cityBeach, area: 'sea' }, { rect: cityKitePark, area: 'sea' },
  { rect: lakeLot, area: 'play' }, { rect: flightLot, area: 'play' },
  { rect: casiloParcel, area: 'play' },
  ...free.filter((lot) => lot.free !== lakeNumber && lot.free !== flightNumber),
]
export const freeLots = cityLots.filter((lot) => lot.free !== undefined)
