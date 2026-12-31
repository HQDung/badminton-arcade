// The places shown on the map of the other world, and the sheet it is drawn on: the
// house and its garden from above, 12.8 to the metre, lying the same way round as the
// city map, so the gate is on top and the street below. No DOM or Babylon.
import { areas, brokenNow, mapNow, onOtherSide, otherGate, otherRoute, otherX, settleOver, type Area, type MapId } from './otherSide'
import { sheetWindow } from './sheetWindow'
import type { Point } from './walkmap'

const metre = 12.8
export const overSheet = { w: 1024, h: 1075 }
export const onOverSheet = ({ x, z }: Point) => ({ x: overSheet.w / 2 - (x - otherX) * metre, y: (6 - z) * metre })
export const overWindow = sheetWindow({ x: 0, y: 0, ...overSheet }, overSheet.h / overSheet.w)

export type OverPlaceId = 'gate' | Area['id']
export type OverPlace = {
  id: OverPlaceId
  picture: string
  /** Where its item is drawn on the sheet: in the middle of the place, not at its lamp. */
  mark: { x: number; y: number }
  /** Where one walks to. */
  to: Point
  /** Which of the six places to hold it is, or -1. */
  area: number
}

/** A step from a lamp. */
function beside({ x, z }: Point, area: number): Point {
  for (let i = 0; i < 16; i++) {
    const a = i / 16 * Math.PI * 2, at = { x: x + Math.cos(a) * 1.1, z: z + Math.sin(a) * 1.1 }, stood = settleOver({ ...at }), { x0, x1, z0, z1 } = areas[area].land[0]
    if (stood.x === at.x && stood.z === at.z && at.x > x0 && at.x < x1 && at.z > z0 && at.z < z1) return at
  }
  return { x, z }
}
const makePlaces = (): readonly OverPlace[] => [
  { id: 'gate', picture: 'gate', mark: onOverSheet({ x: otherX, z: -1 }), to: { x: otherGate.x, z: otherGate.z - 1.7 }, area: -1 },
  // Each lane is shown by its lamp, where it stands.
  ...areas.map(({ id, lamp }, area): OverPlace => ({ id, picture: 'over-lamp', mark: onOverSheet(lamp), to: beside(lamp, area), area })),
]

const made: Partial<Record<string, readonly OverPlace[]>> = {}
/** The places of the map that is laid out now. */
export const overPlaces = () => made[`${brokenNow() ? 'broken' : mapNow()} ${areas.length}`] ??= makePlaces()

/** The way there, as it is walked and as it is drawn. */
export const overWay = (from: Point, { to }: OverPlace): Point[] => [{ x: from.x, z: from.z }, ...otherRoute(from, to)]
export const wayLong = (way: readonly Point[]) => way.reduce((sum, p, i) => i ? sum + Math.hypot(p.x - way[i - 1].x, p.z - way[i - 1].z) : 0, 0)

/** The gate, and the places a level holds; all of them when none are named. */
export const placesShown = (places?: readonly number[]) => places ? overPlaces().filter(({ area }) => area < 0 || places.includes(area)) : overPlaces()

/** What the map opens on: the nearest place that was taken, else where one is. */
export function firstOver(from: Point, dark: readonly number[], places?: readonly number[]): OverPlaceId {
  const here = placesShown(places), lost = here.filter(({ area }) => dark.includes(area))
  const near = ({ to }: OverPlace) => onOtherSide(from.x) ? Math.hypot(from.x - to.x, from.z - to.z) : 0
  return (lost.length ? lost : here).reduce((a, b) => near(b) < near(a) ? b : a).id
}
