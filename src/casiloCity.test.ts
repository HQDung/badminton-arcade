// City registration of Casilô on its approved mainland parcel: streets, homes,
// park and cemetery stay clear, the two swallowed free lots leave the list, and
// the stop, maps and routes agree with the same numbers the 3D scene uses.
import { describe, expect, it } from 'vitest'
import { casiloCentre, casiloSite, casiloSize, casiloStop } from './casiloLayout'
import { cityGround } from './cityGround'
import { cityMapGroups, cityMapRows } from './cityMap'
import { placeInk, placeItem } from './cityPlaceArt'
import { placeOfStop } from './cityPlaces'
import { circusLot, cityAvenue, cityAvenues, cityLanes, cityRoundabout, clubLink, clubSpine, concertLot, freeLots, cityLots, lakeLot } from './cityPlan'
import {
  cemeteryBridge, cemeteryIsland, cityArrival, cityBuildingFootprints, cityHomesLot, cityKitePark, citySolids,
  cityStops, constrain, festivalZ, nearbyCityStop, nursingHome, route, type Point, type Rect,
} from './walkmap'

const overlaps = (a: Rect, b: Rect) => a.x0 < b.x1 && a.x1 > b.x0 && a.z0 < b.z1 && a.z1 > b.z0
const covers = (shape: readonly Point[], { x, z }: Point) => {
  let inside = false
  for (let i = 0, j = shape.length - 1; i < shape.length; j = i++) {
    const [a, b] = [shape[i], shape[j]]
    if ((a.z > z) !== (b.z > z) && x < (b.x - a.x) * (z - a.z) / (b.z - a.z) + a.x) inside = !inside
  }
  return inside
}
const solidAt = (point: Point) => citySolids.some((rect) => (
  point.x > rect.x0 && point.x < rect.x1 && point.z > rect.z0 && point.z < rect.z1
))
const circleHits = (x: number, z: number, r: number, rect: Rect) => {
  const cx = Math.max(rect.x0, Math.min(x, rect.x1))
  const cz = Math.max(rect.z0, Math.min(z, rect.z1))
  return Math.hypot(x - cx, z - cz) < r
}

describe('Casilô city parcel', () => {
  it('uses the approved 28 × 14 m parcel opposite the cemetery, not numbered lot 6', () => {
    expect(casiloSite).toEqual({ x0: -136.5, x1: -108.5, z0: 12, z1: 26 })
    expect(casiloSize).toEqual({ width: 28, depth: 14 })
    expect(casiloSize.width * casiloSize.depth).toBe(392)
    expect(casiloCentre).toEqual({ x: -122.5, z: 19 })
    // The circus tent and the lake sit on their own lots (the lake keeps the
    // number 6); Casilô keeps its own unnumbered parcel and takes no free lot.
    expect(overlaps(casiloSite, concertLot)).toBe(false)
    expect(overlaps(casiloSite, circusLot)).toBe(false)
    expect(overlaps(lakeLot, casiloSite)).toBe(false)
    expect(overlaps(circusLot, casiloSite)).toBe(false)
  })

  it('stands clear of every street, avenue, lane and the roundabout', () => {
    const streets: Rect[] = [cityAvenue, ...cityAvenues, ...cityLanes, clubSpine, clubLink]
    for (const street of streets) expect(overlaps(street, casiloSite), JSON.stringify(street)).toBe(false)
    expect(circleHits(cityRoundabout.x, cityRoundabout.z, cityRoundabout.r, casiloSite)).toBe(false)
    // Measured gaps to the four surrounding roads.
    expect(casiloSite.x0 - -137.8).toBeGreaterThan(1) // cemetery avenue's east edge
    expect(-107.1 - casiloSite.x1).toBeGreaterThan(1) // local north–south lane's west edge
    expect(27.95 - casiloSite.z1).toBeGreaterThan(1) // main avenue's south edge
    expect(casiloSite.z0 - 11.3).toBeGreaterThan(0.5) // cross-lane's north edge
  })

  it('keeps the cemetery, its bridge, the kite park, homes and neighbours untouched', () => {
    const protectedRects: [string, Rect][] = [
      ['cemetery island', cemeteryIsland], ['cemetery bridge', cemeteryBridge], ['kite park', cityKitePark],
      ['homes lot', cityHomesLot], ['nursing home', nursingHome],
    ]
    for (const [name, rect] of protectedRects) expect(overlaps(rect, casiloSite), name).toBe(false)
    for (const rect of cityBuildingFootprints) {
      if (rect === casiloSite) continue
      expect(overlaps(rect, casiloSite), JSON.stringify(rect)).toBe(false)
    }
  })

  it('takes its parcel off the free list without renumbering the other free lots', () => {
    expect(cityLots).toContainEqual({ rect: casiloSite, area: 'play' })
    expect(freeLots.some((lot) => overlaps(lot.rect, casiloSite))).toBe(false)
    expect(cityLots.filter((lot) => lot.free !== undefined && overlaps(lot.rect, casiloSite))).toEqual([])
    // Lots 10 and 11 were the two column-C south lots; the rest keep their numbers.
    expect(freeLots.map((lot) => lot.free)).toEqual([1, 2, 3, 4, 5, 7, 8, 9, 12, 13])
  })

  it('shows on both maps with its own item, colour, ground footprint and stop', () => {
    expect(cityStops.casilo).toBe(casiloStop)
    expect(cityArrival('casilo')).toEqual(casiloStop)
    expect(nearbyCityStop(casiloStop)).toBe('casilo')
    expect(cityMapGroups.find((group) => group.id === 'play')?.stops).toContain('casilo')
    const place = placeOfStop('casilo')
    expect(place.id).toBe('casilo')
    expect(place.at).toEqual(casiloCentre)
    expect(placeItem('casilo')).toContain('casilo')
    expect(placeInk.casilo).toMatch(/^#/)
    const rows = cityMapRows(casiloStop, { step: 0, done: false, day: '2026-12-16' }).flatMap((group) => group.rows)
    expect(rows.some((row) => row.stop === 'casilo')).toBe(true)
    // The building footprint is drawn for the city atlas and the corner radar.
    const footprint = cityGround.filter(({ kind, shape }) => kind === 'building' && covers(shape, casiloCentre))
    expect(footprint.length).toBeGreaterThan(0)
    const lot = cityGround.filter(({ shape }) => covers(shape, casiloCentre))
    expect(lot.some(({ kind }) => kind === 'play')).toBe(true)
  })

  it('blocks walking through the venue and keeps the entry pavement clear', () => {
    expect(citySolids).toContain(casiloSite)
    expect(cityBuildingFootprints).toContain(casiloSite)
    expect(solidAt(casiloCentre)).toBe(true)
    const pushed = constrain(casiloCentre, true)
    expect(solidAt(pushed)).toBe(false)
    expect(solidAt(casiloStop)).toBe(false)
    // The front door is on the south side, facing the cemetery across the lane.
    expect(casiloStop.z).toBeLessThan(casiloSite.z0)
    expect(casiloSite.x0).toBeGreaterThan(-137.8) // west of the lane isn't touched
    expect(casiloSite.x1).toBeLessThan(-107.1) // east of the lane isn't touched
  })

  it('walks to the Casilô door from the city streets and back', () => {
    const probes: Point[] = [
      cityStops.pho, cityStops.nursing, cityStops['khu-dan-cu'], cityStops['nghia-trang'],
      { x: casiloCentre.x, z: casiloSite.z0 - 2.2 },
    ]
    for (const from of probes) {
      for (const [a, b] of [[from, casiloStop], [casiloStop, from]] as const) {
        const path = route(a, b, true)
        expect(path.length, JSON.stringify(a)).toBeGreaterThan(0)
        const end = path[path.length - 1]
        const legs = [a, ...path]
        for (let leg = 1; leg < legs.length; leg++) {
          const steps = Math.max(1, Math.ceil(Math.hypot(legs[leg].x - legs[leg - 1].x, legs[leg].z - legs[leg - 1].z) / 0.25))
          for (let step = 1; step < steps; step++) {
            const t = step / steps
            const at = {
              x: legs[leg - 1].x + (legs[leg].x - legs[leg - 1].x) * t,
              z: legs[leg - 1].z + (legs[leg].z - legs[leg - 1].z) * t,
            }
            expect(solidAt(at), `leg crosses a solid at ${at.x.toFixed(2)}, ${at.z.toFixed(2)}`).toBe(false)
          }
        }
        expect(Math.hypot(end.x - b.x, end.z - b.z)).toBeLessThan(0.1)
      }
    }
    // The lane the stop sits on is still the cross-lane, not a building.
    expect(festivalZ).toBeGreaterThan(casiloSite.z1)
  })
})
