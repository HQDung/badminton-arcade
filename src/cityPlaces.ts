// The places shown on the city map, and the sheet it is drawn on. The sheet is
// the real world from above, north up, in its own proportions: every point goes
// through onSheet(). Only the cemetery is drawn a little smaller than it is. The
// safari, far bigger than the city, lies beyond the city's own part of the sheet
// (`sheetSize`), at a quarter of its true area; `sheetWorld` holds both. No DOM or Babylon.
import { safariIsland, safariLanding, safariMiddleZ } from './safariLand'
import { casiloCentre } from './casiloLayout'
import { cemeteryIsland, cityArrival, cityStops, fishingSpot, shipEntry, singlesGate, type CityStop, type Point } from './walkmap'

export type PlaceId = 'court' | 'ship' | 'fish'
  | Extract<CityStop, 'race' | 'garden' | 'park' | 'khu-dan-cu' | 'bus' | 'nursing' | 'pho' | 'grocery' | 'square' | 'nghia-trang' | 'safari' | 'tuan-tour' | 'casilo'>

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
const farCorner = onSheet({ x: safariIsland.x0, z: safariIsland.z1 })
const nearCorner = onSheet({ x: safariIsland.x0, z: safariIsland.z0 })
// With a strip of sea below the cemetery.
export const sheetWorld = { x: 0, y: farCorner.y, w: farCorner.x, h: Math.max(sheetSize.h + 70, nearCorner.y) - farCorner.y }

// The part of the sheet in the window, always in the window's own proportions.
export type SheetView = { x: number; y: number; w: number }
const windowShape = sheetSize.h / sheetSize.w
export const viewHeight = (view: SheetView) => view.w * windowShape
// The city, with the near shore of the safari at its edge.
export const cityView: SheetView = { x: 0, y: -61, w: 1180 }
export const worldView = (): SheetView => fitView({ x: 0, y: 0, w: Infinity })
const hold = (from: number, size: number, start: number, length: number) => (
  size >= length ? start + (length - size) / 2 : Math.min(start + length - size, Math.max(start, from))
)
export function fitView({ x, y, w }: SheetView): SheetView {
  const wide = Math.min(Math.max(w, 380), Math.max(sheetWorld.w, sheetWorld.h / windowShape))
  return { x: hold(x, wide, sheetWorld.x, sheetWorld.w), y: hold(y, wide * windowShape, sheetWorld.y, sheetWorld.h), w: wide }
}
// `k` times as much in the window, with the point under (`atX`, `atY`), 0 to 1, staying there.
export const zoomView = (view: SheetView, k: number, atX = 0.5, atY = 0.5): SheetView => {
  const { w } = fitView({ ...view, w: view.w * k })
  return fitView({ x: view.x + (view.w - w) * atX, y: view.y + (view.w - w) * windowShape * atY, w })
}
const place = (id: PlaceId, x: number, z: number, mark: readonly [x: number, y: number], inside?: readonly CityStop[]): Place => (
  { id, at: { x, z }, ...onSheet({ x, z }), mark: { x: mark[0], y: mark[1] }, inside }
)

// Rows on the sheet: along the main street, and the lots above and below it.
const [north, street, south] = [203, 258, 313]
export const places: readonly Place[] = [
  place('race', -53, 55, [367, 136]),
  place('garden', -156, 63, [748, 104]),
  place('khu-dan-cu', -122, 42, [624, north], ['co-lan', 'chu-bay']),
  place('bus', -41.5, 39, [326, north]),
  place('ship', 32.6, 31, [50, street]),
  // The wharf, beyond the south end of the avenue.
  place('fish', -71, -30, [433, 530]),
  place('square', -71, 30.2, [433, street], ['chi-che']),
  place('pho', -41, 18, [331, south]),
  place('grocery', -49.3, 18, [390, south]),
  place('nursing', -88, 19.5, [498, south], ['ba-sau', 'cu-an', 'cu-tap', 'cu-che']),
  place('park', -156, 11, [748, 350], ['bin', 'ong-tu']),
  place('court', 0, 2, [170, 400]),
  place('safari', cityStops.safari.x, cityStops.safari.z, [836, street]),
  place('nghia-trang', cityStops['nghia-trang'].x, -21.5, [688, 535]),
  // The concert stage on Lot 14, named Tuấn Tour on both maps.
  place('tuan-tour', -88.6, 63.3, [498, 108]),
  // Casilô on its approved mainland parcel opposite the cemetery.
  place('casilo', casiloCentre.x, casiloCentre.z, [624, south]),
]

export function placePoint(id: PlaceId | CityStop): Point {
  if (id === 'court') return singlesGate
  if (id === 'ship') return shipEntry
  if (id === 'fish') return fishingSpot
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
  ...([['bus', street], ['khu-dan-cu', street], ['pho', street], ['grocery', street], ['park', street], ['garden', 151], ['race', street], ['court', street], ['safari', street], ['tuan-tour', 151], ['casilo', street], ['fish', 436]] as const)
    .map(([id, y]): Line => { const { mark } = places.find((place) => place.id === id)!; return [mark.x, mark.y + 13, mark.x, y] }),
  [498, 302, 433, 302],
]
const roads: readonly Line[] = [
  ...lanes, [498, 302, 498, 326],
  [50, street, 850, street], [433, 42, 688, 42], [433, 151, 800, 151], [305, 356, 688, 356], [433, 436, 688, 436],
  [433, 42, 433, 436], [560, 42, 560, 436], [688, 42, 688, 660], [170, 215, 170, street],
]
const between = (v: number, a: number, b: number) => Math.min(Math.max(v, Math.min(a, b)), Math.max(a, b))
const nearestOn = ({ x, y }: Spot): Spot => {
  let best = { x, y }, far = Infinity
  for (const [x0, y0, x1, y1] of roads) {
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

// The shortest way along the streets, from a point on the sheet to a place. None
// is drawn for a visitor already at the cemetery.
export function streetWay(from: Spot, to: Place): Spot[] {
  const goal = wayEnd(to)
  // The fishing wharf is as far south, but across the water from it.
  if (to.id === 'nghia-trang' && from.y > goal.y && from.x > onSheet({ x: cemeteryIsland.x1, z: 0 }).x) return [from]
  const spots: Spot[] = [nearestOn(from), nearestOn(goal)]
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
  const way: Spot[] = [goal]
  for (let i = 1; i >= 0; i = back[i]) way.unshift(spots[i])
  return [from, ...way]
}
