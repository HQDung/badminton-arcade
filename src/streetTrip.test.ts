import { expect, it } from 'vitest'
import { onSheet, placeOfStop, placePoint, places, streetWay } from './cityPlaces'
import { cityRoundabout } from './cityPlan'
import { walkPolyline } from './robotWalk'
import { tripRoute } from './streetTrip'
import { cityStops, constrain, route, type CityStop, type Point } from './walkmap'

const nearLine = (p: Point, way: readonly { x: number; y: number }[]) => {
  const { x, y } = onSheet(p)
  return Math.min(...way.slice(1).map((b, i) => {
    const a = way[i], dx = b.x - a.x, dy = b.y - a.y
    const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy || 1)))
    return Math.hypot(x - a.x - dx * t, y - a.y - dy * t)
  }))
}

it('walks to every place on the map along the line the map draws', () => {
  const slips: string[] = []
  for (const from of places) for (const to of places) {
    if (from === to) continue
    const start = placePoint(from.id), end = placePoint(to.id)
    const path = tripRoute(start, end, true)
    const trip = walkPolyline(start, path)
    expect(trip.stalled || trip.remaining > 0.6, `${from.id} ${to.id}`).toBe(false)
    const line = streetWay(onSheet(start), to)
    for (const [i, b] of path.entries()) {
      const a = i ? path[i - 1] : start
      for (let k = 0; k <= 20; k++) {
        const p = { x: a.x + (b.x - a.x) * k / 20, z: a.z + (b.z - a.z) * k / 20 }
        // Near either door the walk follows the real way in, and it goes round the round square.
        if (Math.hypot(p.x - start.x, p.z - start.z) < 27 || Math.hypot(p.x - end.x, p.z - end.z) < 27 || Math.hypot(p.x - cityRoundabout.x, p.z - cityRoundabout.z) < cityRoundabout.r) continue
        const off = nearLine(p, line) / 3.7
        if (off > 2.3) { slips.push(`${from.id} ${to.id} ${p.x.toFixed(0)},${p.z.toFixed(0)} off ${off.toFixed(1)}`); break }
      }
    }
  }
  expect(slips).toEqual([])
})

it('reaches the people inside a place too', () => {
  for (const id of Object.keys(cityStops) as CityStop[]) for (const start of [placePoint('court'), placePoint('safari')]) {
    const path = tripRoute(start, placePoint(id), true)
    const trip = walkPolyline(start, path)
    expect(trip.stalled || trip.remaining > 1.5, `${id} of ${placeOfStop(id).id}`).toBe(false)
  }
})

it('goes straight for a few steps, and for a point that is not on the map', () => {
  const at = { x: -50, z: 30 }
  expect(tripRoute(at, placePoint('grocery'), true).length).toBeLessThan(4)
  expect(tripRoute({ x: -60, z: 30 }, { x: -104, z: 40 }, true).length).toBeGreaterThan(0)
})

it('finds its way from anywhere in the city and on the club side', () => {
  const ends = ['garden', 'grocery', 'tuan-tour', 'race', 'nghia-trang', 'ship'] as const
  let i = 0
  for (let x = -165; x <= 20; x += 9.3) for (let z = -8; z <= 74; z += 9.7) {
    const start = constrain({ x, z }, true)
    // A point pushed off open water or a wall is nobody's place to stand.
    if (Math.hypot(start.x - x, start.z - z) > 1) continue
    const end = placePoint(ends[i++ % ends.length])
    const plain = walkPolyline(start, route(start, end, true))
    const trip = walkPolyline(start, tripRoute(start, end, true))
    if (!plain.stalled && plain.remaining < 0.6) expect(trip.stalled || trip.remaining > 0.6, `${start.x},${start.z} to ${end.x},${end.z}`).toBe(false)
  }
  expect(i).toBeGreaterThan(60)
})

// The owner's rule: a way follows the streets and bridges, never a slant across a lot or the water.
it('draws every way along the streets and bridges, never at a slant', () => {
  const slants: string[] = []
  for (const from of places) for (const to of places) {
    if (from === to) continue
    const way = streetWay(onSheet(placePoint(from.id)), to)
    // The first step is from where one stands on to the street.
    way.slice(2).forEach((b, i) => {
      const a = way[i + 1]
      if (Math.abs(a.x - b.x) > 1 && Math.abs(a.y - b.y) > 1) slants.push(`${from.id} ${to.id} ${a.x.toFixed(0)},${a.y.toFixed(0)}>${b.x.toFixed(0)},${b.y.toFixed(0)}`)
    })
  }
  expect(slants).toEqual([])
})
