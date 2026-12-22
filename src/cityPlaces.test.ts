import { describe, expect, it } from 'vitest'
import { cityGround } from './cityGround'
import { placeArt, placeGround } from './cityPlaceArt'
import { nearestPlace, onSheet, placeOfStop, placePoint, places, sheetSize } from './cityPlaces'
import { cityStops, cityWestLand, regions, route, type CityStop, type Point } from './walkmap'

// Even-odd test: is a point on this piece of ground?
const covers = (shape: readonly Point[], { x, z }: Point) => {
  let inside = false
  for (let i = 0, j = shape.length - 1; i < shape.length; j = i++) {
    const [a, b] = [shape[i], shape[j]]
    if ((a.z > z) !== (b.z > z) && x < (b.x - a.x) * (z - a.z) / (b.z - a.z) + a.x) inside = !inside
  }
  return inside
}

describe('city map places', () => {
  it('reaches every stop in the city, each from exactly one picture', () => {
    for (const stop of Object.keys(cityStops) as CityStop[]) {
      expect(places.filter((place) => place.id === stop || place.inside?.includes(stop)), stop).toHaveLength(1)
      expect(placeOfStop(stop)).toBeDefined()
    }
  })

  it('draws a picture for every place, inside the sheet and apart from its neighbours', () => {
    for (const place of places) {
      const id = place.id as keyof typeof placeArt
      expect(placeArt[id], place.id).toContain('<polygon')
      expect(placeGround(id), place.id).toContain('<polygon')
      expect(place.x).toBeGreaterThan(30)
      expect(place.x).toBeLessThan(sheetSize.w - 30)
      expect(place.y).toBeGreaterThan(60)
      expect(place.y).toBeLessThan(sheetSize.h - 60)
      for (const other of places) {
        if (other !== place) expect(Math.hypot(other.x - place.x, other.y - place.y), `${place.id} ${other.id}`).toBeGreaterThan(65)
      }
    }
  })

  it('stands every picture where the place really is', () => {
    for (const place of places) {
      const to = placePoint(place.id)
      expect(Math.hypot(place.at.x - to.x, place.at.z - to.z), place.id).toBeLessThan(12)
      expect(onSheet(place.at), place.id).toEqual({ x: place.x, y: place.y })
    }
  })

  it('keeps north up and west to the right, with nothing out of order', () => {
    for (let v = -183; v < 60; v += 0.5) {
      expect(onSheet({ x: v, z: 0 }).x).toBeGreaterThan(onSheet({ x: v + 0.5, z: 0 }).x)
      expect(onSheet({ x: 0, z: v }).y).toBeGreaterThan(onSheet({ x: 0, z: v + 0.5 }).y)
    }
  })

  it('has ground drawn under everywhere one can walk', () => {
    for (const { x0, x1, z0, z1 } of regions.open) {
      const middle = { x: (x0 + x1) / 2, z: (z0 + z1) / 2 }
      expect(cityGround.some(({ shape }) => covers(shape, middle)), JSON.stringify(middle)).toBe(true)
    }
  })

  it('puts the player on the place they stand at', () => {
    for (const place of places) {
      const at = placePoint(nearestPlace(placePoint(place.id)).id)
      expect(at).toEqual(placePoint(place.id))
    }
  })

  it('leads from the west to the park and the arena without a run to the bridge', () => {
    for (const from of ['nghia-trang', 'cho', 'khu-dan-cu'] as const) for (const to of ['park', 'race'] as const) {
      expect(cityStops[from].x).toBeLessThan(cityWestLand.x1)
      for (const path of [route(cityStops[from], cityStops[to], true), route(cityStops[to], cityStops[from], true)]) {
        expect(path.length).toBeGreaterThan(0)
        for (const { x } of path) expect(x, `${from} ${to}`).toBeLessThan(-50)
      }
    }
  })
})
