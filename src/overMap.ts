// The places shown on the map of the other world, and the sheet it is drawn on: the
// house and its garden from above, 12.8 to the metre, lying the same way round as the
// city map, so the gate is on top and the street below. No DOM or Babylon.
import { areas, bellAt, onOtherSide, otherGate, otherRoute, otherX, settleOver, type Area } from './otherSide'
import { sheetWindow } from './sheetWindow'
import type { Point } from './walkmap'

const metre = 12.8
export const overSheet = { w: 1024, h: 1075 }
export const onOverSheet = ({ x, z }: Point) => ({ x: overSheet.w / 2 - (x - otherX) * metre, y: (6 - z) * metre })
export const overWindow = sheetWindow({ x: 0, y: 0, ...overSheet }, overSheet.h / overSheet.w)

export type OverPlaceId = 'gate' | 'bell' | Area['id']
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

/** A step from a lamp, where standing lights it again. */
function beside({ x, z }: Point, area: number): Point {
  for (let i = 0; i < 16; i++) {
    const a = i / 16 * Math.PI * 2, at = { x: x + Math.cos(a) * 1.1, z: z + Math.sin(a) * 1.1 }, stood = settleOver({ ...at }), { x0, x1, z0, z1 } = areas[area].land[0]
    if (stood.x === at.x && stood.z === at.z && at.x > x0 && at.x < x1 && at.z > z0 && at.z < z1) return at
  }
  return { x, z }
}
const middles: Record<Area['id'], readonly [dx: number, z: number]> = { front: [0, -52], west: [-23.6, -22], east: [23.6, -22], hall: [0, -22.4], left: [-11.6, -21], right: [11.6, -21] }
export const overPlaces: readonly OverPlace[] = [
  { id: 'gate', picture: 'gate', mark: onOverSheet({ x: otherX, z: -1 }), to: { x: otherGate.x, z: otherGate.z - 1.7 }, area: -1 },
  { id: 'bell', picture: 'over-bell', mark: onOverSheet({ x: bellAt.x + 1.6, z: bellAt.z }), to: settleOver({ x: bellAt.x, z: bellAt.z + 1.2 }), area: -1 },
  ...areas.map(({ id, lamp }, area): OverPlace => ({ id, picture: `over-${id}`, mark: onOverSheet({ x: otherX + middles[id][0], z: middles[id][1] }), to: beside(lamp, area), area })),
]

/** The way there, as it is walked and as it is drawn. */
export const overWay = (from: Point, { to }: OverPlace): Point[] => [{ x: from.x, z: from.z }, ...otherRoute(from, to)]
export const wayLong = (way: readonly Point[]) => way.reduce((sum, p, i) => i ? sum + Math.hypot(p.x - way[i - 1].x, p.z - way[i - 1].z) : 0, 0)

/** What the map opens on: the bell while it is quiet, else the nearest place that was taken, else where one is. */
export function firstOver(from: Point, phase: string, dark: readonly number[]): OverPlaceId {
  if (phase === 'calm') return 'bell'
  const lost = overPlaces.filter(({ area }) => dark.includes(area))
  const near = ({ to }: OverPlace) => onOtherSide(from.x) ? Math.hypot(from.x - to.x, from.z - to.z) : 0
  return (lost.length ? lost : overPlaces).reduce((a, b) => near(b) < near(a) ? b : a).id
}
