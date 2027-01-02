// The places shown on the city map, and the sheet it is drawn on. The sheet is
// the real world from above, north up, in its own proportions: every point goes
// through onSheet(). Only the cemetery is drawn a little smaller than it is. The
// safari, far bigger than the city, lies beyond the city's own part of the sheet
// (`sheetSize`), at a quarter of its true area; `sheetWorld` holds both. No DOM or Babylon.
import { circusTent } from './circusLayout'
import { flightRing } from './flightLayout'
import { boxingRing } from './boxingLayout'
import { farGate, gateArrival } from './gateLayout'
import { safariIsland, safariLanding, safariMiddleZ } from './safariLand'
import { wharfMouth } from './wharfLayout'
import { concertBridge, concertStageAnchor } from './games/tuan-tour/layout'
import { casiloCentre } from './casiloLayout'
import { sheetWindow, type SheetView } from './sheetWindow'
import { cemeteryIsland, cityArrival, cityStops, fishingSpot, shipEntry, shipMooring, singlesGate, type CityStop, type Point } from './walkmap'

export type PlaceId = 'court' | 'ship' | 'fish' | 'gate'
  | Extract<CityStop, 'race' | 'garden' | 'park' | 'khu-dan-cu' | 'bus' | 'nursing' | 'pho' | 'grocery' | 'square' | 'nghia-trang' | 'safari' | 'tuan-tour' | 'rap-xiec' | 'flappy-bird' | 'casilo' | 'boxing'>

export type Place = {
  id: PlaceId
  // Where its building or ground really is, in the world and on the sheet.
  at: Point
  x: number
  y: number
  // Where its item is drawn: on the row and in the middle of its lot, so that
  // neighbours line up.
  mark: { x: number; y: number }
  // People and corners found here, each a stop of its own.
  inside?: readonly CityStop[]
}

export const sheetSize = { w: 1024, h: 800 }

type Knot = readonly [world: number, sheet: number]
// West is to the right when north is up, as on the radar.
const across: readonly Knot[] = [[-181, 840], [46, 0]]
const down: readonly Knot[] = [[-106, 800], [-14, 470], [84, 0]]
function along(knots: readonly Knot[], value: number): number {
  let i = 1
  while (i < knots.length - 1 && value > knots[i][0]) i++
  const [a, b] = [knots[i - 1], knots[i]]
  return a[1] + (b[1] - a[1]) * (value - a[0]) / (b[0] - a[0])
}

// West of the landing: the scale the city has from east to west, halved, so that
// the island takes a quarter of the area it really has.
const westEnd = safariLanding.x0
const westScale = (across[0][1] - across[1][1]) / (across[1][0] - across[0][0]) / 2
export const onSheet = ({ x, z }: Point): { x: number; y: number } => (x >= westEnd ? { x: along(across, x), y: along(down, z) } : {
  x: along(across, westEnd) + (westEnd - x) * westScale,
  y: along(down, safariMiddleZ) - (z - safariMiddleZ) * westScale,
})
// The other way round, for the city's own part of the sheet.
export const onGround = ({ x, y }: { x: number; y: number }): Point => {
  const flip = (knots: readonly Knot[]): Knot[] => knots.map(([world, sheet]): Knot => [sheet, world]).sort((a, b) => a[0] - b[0])
  return { x: along(flip(across), x), z: along(flip(down), y) }
}
const farCorner = onSheet({ x: safariIsland.x0, z: safariIsland.z1 })
const nearCorner = onSheet({ x: safariIsland.x0, z: safariIsland.z0 })
// With a strip of sea below the cemetery.
export const sheetWorld = { x: -42, y: farCorner.y, w: farCorner.x + 42, h: Math.max(sheetSize.h + 70, nearCorner.y) - farCorner.y }

// The part of the sheet in the window.
export const cityWindow = sheetWindow(sheetWorld, sheetSize.h / sheetSize.w)
export const { fit: fitView, zoom: zoomView, height: viewHeight } = cityWindow
// The city, with the near shore of the safari at its edge.
export const cityView: SheetView = { x: -42, y: -84.6875, w: 1222 }
/** The safari alone, for whoever is there. */
export const islandView: SheetView = cityWindow.fit({ x: 880, y: -105, w: 980 })
export const worldView = (): SheetView => cityWindow.whole
const place = (id: PlaceId, x: number, z: number, mark: readonly [x: number, y: number], inside?: readonly CityStop[]): Place => (
  { id, at: { x, z }, ...onSheet({ x, z }), mark: { x: mark[0], y: mark[1] }, inside }
)

// Rows on the sheet: along the main street, and the lots above and below it.
const [north, street, south] = [203, 258, 313]
const markAt = (point: Point): [number, number] => {
  const { x, y } = onSheet(point)
  return [x, y]
}
export const places: readonly Place[] = [
  place('race', -53, 55, [367, 136]),
  place('garden', -156, 63, [748, 104]),
  place('khu-dan-cu', -122, 42, [624, north], ['co-lan', 'chu-bay']),
  place('bus', -41.5, 39, [326, north]),
  place('ship', shipEntry.x, shipEntry.z, markAt(shipEntry)),
  place('fish', fishingSpot.x, fishingSpot.z, markAt(fishingSpot)),
  // The old gate, at the end of the next bridge along.
  place('gate', farGate.x, farGate.z, markAt(farGate)),
  place('square', -71, 30.2, [433, street], ['chi-che']),
  place('pho', -41, 18, [331, south]),
  place('grocery', -49.3, 18, [390, south]),
  place('nursing', -88, 19.5, [498, south], ['ba-sau', 'cu-an', 'cu-tap', 'cu-che']),
  place('park', -156, 11, [748, 350], ['bin', 'ong-tu']),
  place('court', 0, 2, [170, 400]),
  place('safari', cityStops.safari.x, cityStops.safari.z, [836, street]),
  place('nghia-trang', cityStops['nghia-trang'].x, -21.9, markAt({ x: cityStops['nghia-trang'].x, z: -33 })),
  // The concert stage on Lot 14, named Tuấn Tour on both maps.
  place('tuan-tour', concertStageAnchor.x, concertStageAnchor.z, markAt(concertStageAnchor)),
  place('rap-xiec', circusTent.x, circusTent.z, [498, 108]),
  // Behind the pho shop.
  place('flappy-bird', flightRing.x, flightRing.z, [326, 404]),
  // Casilô on its approved mainland parcel opposite the cemetery.
  place('casilo', casiloCentre.x, casiloCentre.z, [624, south]),
  // Jawbreaker Ring ("Đấm vào mồm") on column C, row N2.
  place('boxing', boxingRing.x, boxingRing.z, [624, 108]),
]

// Every place says whether there is a game to play there. The games are listed
// on the Menu's Play tab in this order, so a new place cannot be left out of it.
export const placeKind = {
  court: 'game', race: 'game', boxing: 'game', 'rap-xiec': 'game', 'flappy-bird': 'game', gate: 'game', safari: 'game', 'nghia-trang': 'game', casilo: 'game', fish: 'game', 'tuan-tour': 'game', pho: 'game',
  ship: 'walk', garden: 'walk', park: 'walk', 'khu-dan-cu': 'walk', bus: 'walk', nursing: 'walk', grocery: 'walk', square: 'walk',
} as const satisfies Record<PlaceId, 'game' | 'walk'>
export type GamePlaceId = { [Id in PlaceId]: (typeof placeKind)[Id] extends 'game' ? Id : never }[PlaceId]
export const gamePlaces = (Object.keys(placeKind) as PlaceId[]).filter((id): id is GamePlaceId => placeKind[id] === 'game')

export function placePoint(id: PlaceId | CityStop): Point {
  if (id === 'court') return singlesGate
  if (id === 'ship') return shipEntry
  if (id === 'fish') return fishingSpot
  if (id === 'gate') return gateArrival
  return cityArrival(id)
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

// --- The streets as lines on the sheet, all level or upright, so the way to a
// place can be drawn along them. ---
type Spot = { x: number; y: number }
type Line = readonly [x0: number, y0: number, x1: number, y1: number]
// From each place's item to its street.
export const lanes: readonly Line[] = [
  ...([['bus', street], ['khu-dan-cu', street], ['pho', street], ['grocery', street], ['park', street], ['garden', 151], ['race', street], ['court', street], ['safari', street], ['rap-xiec', 151], ['flappy-bird', 356], ['boxing', 151], ['casilo', street]] as const)
    .map(([id, y]): Line => { const { mark } = places.find((place) => place.id === id)!; return [mark.x, mark.y + 13, mark.x, y] }),
  [498, 302, 433, 302],
]
const shoreWays: Line[] = (['ship', 'fish'] as const).flatMap((id) => {
  const { mark } = places.find((place) => place.id === id)!
  const y = mark.y + 13
  return [[mark.x, y, 105, y], [105, y, 105, street]]
})
const streets: readonly Line[] = [
  ...shoreWays,
  [50, street, 850, street], [433, 42, 688, 42], [433, 151, 800, 151], [305, 356, 688, 356], [433, 436, 688, 436],
  [433, 42, 433, 436], [560, 42, 560, 436], [688, 42, 688, 660], [170, 134, 170, street],
  // The bridge to the cemetery, and the way round to the wharf.
  [433, 436, 433, 442], [105, street, 105, 417], [10, 417, 105, 417],
]
const roads: readonly Line[] = [...lanes, [498, 302, 498, 326], ...streets]
const between = (v: number, a: number, b: number) => Math.min(Math.max(v, Math.min(a, b)), Math.max(a, b))
const nearestOn = ({ x, y }: Spot, lines = roads): Spot => {
  let best = { x, y }, far = Infinity
  for (const [x0, y0, x1, y1] of lines) {
    const p = { x: between(x, x0, x1), y: between(y, y0, y1) }
    const d = Math.hypot(p.x - x, p.y - y)
    if (d < far) { best = p; far = d }
  }
  return best
}

// Where the way to a place ends: at its item, but for the cemetery at the near end
// of its bridge, where the walk stops.
export const wayEnd = ({ id, mark }: Place): Spot => (
  id === 'nghia-trang' ? { x: mark.x, y: onSheet(cityArrival(id)).y } : { x: mark.x, y: mark.y + 13 }
)

const inCemetery = ({ x, z }: Point) => x >= cemeteryIsland.x0 && x <= cemeteryIsland.x1
  && z >= cemeteryIsland.z0 && z <= cemeteryIsland.z1
// The shortest way along the streets, from a point on the sheet to a place. None
// is drawn for a visitor already at the cemetery.
export function streetWay(from: Spot, to: Place): Spot[] {
  const goal = wayEnd(to)
  const start = onGround(from)
  if (to.id === 'nghia-trang' && inCemetery(start)) return [from]
  return [from, ...alongRoads(nearestOn(from), nearestOn(goal)), goal]
}

// The shortest way between two points on the roads, with a spot at every turn.
function alongRoads(from: Spot, to: Spot): Spot[] {
  const spots: Spot[] = [from, to]
  const add = (x: number, y: number) => { if (!spots.some((s) => s.x === x && s.y === y)) spots.push({ x, y }) }
  for (const a of roads) {
    add(a[0], a[1]); add(a[2], a[3])
    for (const b of roads) {
      const [x, y] = [b[0], a[1]]
      if (a[1] === a[3] && b[0] === b[2] && between(x, a[0], a[2]) === x && between(y, b[1], b[3]) === y) add(x, y)
    }
  }
  const joined = (p: Spot, q: Spot) => roads.some(([x0, y0, x1, y1]) => [p, q].every((s) => between(s.x, x0, x1) === s.x && between(s.y, y0, y1) === s.y))
  const cost = spots.map((_, i) => (i ? Infinity : 0)), back = spots.map(() => -1), open = new Set(spots.keys())
  while (open.size) {
    const i = [...open].reduce((a, b) => (cost[b] < cost[a] ? b : a))
    open.delete(i)
    if (i === 1) break
    for (const j of open) {
      const d = cost[i] + Math.hypot(spots[j].x - spots[i].x, spots[j].y - spots[i].y)
      if (d < cost[j] && joined(spots[i], spots[j])) { cost[j] = d; back[j] = i }
    }
  }
  const way: Spot[] = []
  for (let i = 1; i >= 0; i = back[i]) way.unshift(spots[i])
  return way
}

// Where one turns off the street for a point at a place, in the world: straight
// out from it, but at the race gate, the nursing-home door and the cemetery bridge.
function turnOff({ id, mark }: Place, point: Point): Point {
  if (id === 'race') return { x: -55, z: 29.5 }
  if (id === 'nursing') return onGround({ x: 433, y: 302 })
  if (id === 'nghia-trang') return cityArrival(id)
  // The foot of each bridge.
  if (id === 'gate') return { x: farGate.x, z: -7.1 }
  if (id === 'tuan-tour') return { x: 0, z: concertBridge.z0 }
  if (id === 'fish') return wharfMouth
  if (id === 'ship') return { x: 17.5, z: shipMooring.z }
  const lane = lanes.find(([x, y]) => x === mark.x && y === mark.y + 13)
  const y = lane ? lane[3] : street
  const line = streets.find(([, y0, , y1]) => y0 === y && y1 === y)!
  const { x } = onSheet(point)
  return onGround({ x: between(x, line[0], line[2]), y })
}

const placeIds = [...places.map(({ id }) => id), ...places.flatMap(({ inside = [] }) => inside)]
const placeAt = ({ x, z }: Point) => {
  const id = placeIds.find((id) => { const p = placePoint(id); return Math.hypot(p.x - x, p.z - z) < 0.01 })
  return id && (places.find((place) => place.id === id) ?? placeOfStop(id as CityStop))
}

// The street corners a walk to a place on the map goes by, in the world: the same
// streets its way is drawn along. None for a point that is on no map, or for a few steps.
export function streetCorners(from: Point, to: Point): Point[] {
  const goal = placeAt(to)
  if (!goal || Math.hypot(from.x - to.x, from.z - to.z) < 14 || (goal.id === 'court' && from.x > -18 && from.z < 20)) return []
  const here = onSheet(from)
  const near = onGround(nearestOn(here, streets))
  const start = from.x >= westEnd && Math.hypot(near.x - from.x, near.z - from.z) < 4 ? near : turnOff(nearestPlace(from), from)
  const end = turnOff(goal, to)
  // The turns of the very way the map draws, from crossing to crossing.
  const turns = streetWay(here, goal).slice(1, -1).filter(({ x, y }) => (
    streets.some((s) => s[0] === s[2] && s[0] === x && between(y, s[1], s[3]) === y) && streets.some((s) => s[1] === s[3] && s[1] === y && between(x, s[0], s[2]) === x)
  )).map(onGround)
  // No running past a door and back.
  const way = [start, ...turns, end]
  for (let i = 1; i < way.length - 1;) {
    const [a, b, c] = way.slice(i - 1, i + 2)
    if (Math.abs(a.x - b.x) + Math.abs(b.x - c.x) < 1.5 || Math.abs(a.z - b.z) + Math.abs(b.z - c.z) < 1.5) { way.splice(i, 1); i = Math.max(1, i - 1) } else i++
  }
  return way
}
