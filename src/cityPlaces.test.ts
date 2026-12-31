import { concertStageAnchor, concertStageLot } from './games/tuan-tour/layout'
import { describe, expect, it } from 'vitest'
import { cityGround } from './cityGround'
import { placeInk, placeItem } from './cityPlaceArt'
import { cityView, fitView, gamePlaces, nearestPlace, onSheet, placeOfStop, placePoint, places, sheetSize, sheetWorld, streetWay, viewHeight, wayEnd, worldView, zoomView } from './cityPlaces'
import { habitats, safariIsland, safariOutline } from './safariLand'
import { cityStops, cityWestLand, fishingSpot, shipEntry, regions, route, type CityStop, type Point } from './walkmap'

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
  it('marks both relocated shore destinations at their actual positions', () => {
    expect(places.find((place) => place.id === 'ship')?.at).toEqual(shipEntry)
    expect(places.find((place) => place.id === 'fish')?.at).toEqual(fishingSpot)
  })

  it('lists Phở in Play with the existing restaurant art and destination', () => {
    expect(gamePlaces).toContain('pho')
    expect(placeItem('pho')).toContain('pho')
    expect(placeOfStop('pho').id).toBe('pho')
  })

  it('reaches every stop in the city, each from exactly one item', () => {
    for (const stop of Object.keys(cityStops) as CityStop[]) {
      expect(places.filter((place) => place.id === stop || place.inside?.includes(stop)), stop).toHaveLength(1)
      expect(placeOfStop(stop)).toBeDefined()
    }
  })

  it('has a picture for every place, inside the sheet and apart from its neighbours', () => {
    for (const place of places) {
      expect(placeItem(place.id), place.id).toContain(place.id)
      expect(placeInk[place.id], place.id).toMatch(/^#/)
      expect(Math.hypot(place.mark.x - place.x, place.mark.y - place.y), place.id).toBeLessThan(40)
      expect(place.x).toBeGreaterThan(sheetWorld.x + 30)
      expect(place.x).toBeLessThan(sheetSize.w - 30)
      expect(place.y).toBeGreaterThan(60)
      expect(place.y).toBeLessThan(sheetSize.h - 60)
      for (const other of places) {
        if (other !== place) expect(Math.hypot(other.mark.x - place.mark.x, other.mark.y - place.mark.y), `${place.id} ${other.id}`).toBeGreaterThan(56)
      }
    }
  })

  it('stands every item where the place really is', () => {
    for (const place of places) {
      const to = placePoint(place.id)
      expect(Math.hypot(place.at.x - to.x, place.at.z - to.z), place.id).toBeLessThan(14)
      expect(onSheet(place.at), place.id).toEqual({ x: place.x, y: place.y })
    }
  })

  it('keeps north up and west to the right, with nothing out of order', () => {
    for (let v = -183; v < 60; v += 0.5) {
      expect(onSheet({ x: v, z: 0 }).x).toBeGreaterThan(onSheet({ x: v + 0.5, z: 0 }).x)
      expect(onSheet({ x: 0, z: v }).y).toBeGreaterThan(onSheet({ x: 0, z: v + 0.5 }).y)
    }
  })

  it('draws the safari at a quarter of its true area next to the city', () => {
    const metre = (sheetSize.w - 184) / 227 / 2
    const west = onSheet({ x: safariIsland.x0, z: 0 }), gate = onSheet({ x: safariIsland.x1, z: 0 })
    expect((west.x - gate.x) / (safariIsland.x1 - safariIsland.x0)).toBeCloseTo(metre, 1)
    const north = onSheet({ x: -500, z: safariIsland.z1 }), south = onSheet({ x: -500, z: safariIsland.z0 })
    expect((south.y - north.y) / (safariIsland.z1 - safariIsland.z0)).toBeCloseTo(metre, 1)
    for (const at of safariOutline().map(onSheet)) {
      expect(at.x).toBeLessThanOrEqual(sheetWorld.w)
      expect(at.y).toBeGreaterThanOrEqual(sheetWorld.y)
      expect(at.y).toBeLessThanOrEqual(sheetWorld.y + sheetWorld.h)
    }
  })

  it('never slides off the sheet, and holds what lies under the fingers', () => {
    expect(fitView(cityView)).toEqual(cityView)
    // It opens with the whole city in the window, and a corner of the safari.
    expect(viewHeight(cityView) + cityView.y).toBeGreaterThan(sheetSize.h)
    const shore = safariOutline().map(onSheet).filter(({ x, y }) => x < cityView.x + cityView.w - 60 && y > cityView.y && y < cityView.y + viewHeight(cityView))
    expect(shore.length).toBeGreaterThan(2)
    const me = onSheet(habitats[1]), view = fitView({ x: me.x - 700, y: me.y - 500, w: 1400 })
    const all = worldView()
    expect(all.w).toBeGreaterThanOrEqual(sheetWorld.w)
    expect(viewHeight(all)).toBeGreaterThanOrEqual(sheetWorld.h)
    for (const far of [-9e4, 9e4]) {
      const { x, y, w } = fitView({ x: far, y: far, w: 900 })
      expect(x).toBeGreaterThanOrEqual(sheetWorld.x)
      expect(x + w).toBeLessThanOrEqual(sheetWorld.x + sheetWorld.w + 0.01)
      expect(y).toBeGreaterThanOrEqual(sheetWorld.y - 0.01)
    }
    const near = zoomView(view, 0.6, 0.3, 0.7)
    expect(near.x + near.w * 0.3).toBeCloseTo(view.x + view.w * 0.3, 3)
    expect(near.y + viewHeight(near) * 0.7).toBeCloseTo(view.y + viewHeight(view) * 0.7, 3)
  })

  it('marks the Tuấn Tour concert stage on the floating platform with its own item, colour and footprint', () => {
    const place = places.find((entry) => entry.id === 'tuan-tour')!
    expect(place, 'tuan-tour place').toBeDefined()
    expect(placeOfStop('tuan-tour')).toBe(place)
    expect(place.at.x).toBeCloseTo(concertStageAnchor.x, 6)
    expect(place.at.z).toBeCloseTo(concertStageAnchor.z, 6)
    // The stop pin sits on the walkable apron in front of the catwalk, on the platform.
    const pin = cityStops['tuan-tour']
    expect(pin.x).toBeCloseTo(concertStageAnchor.x, 6)
    expect(pin.z).toBeGreaterThan(concertStageLot.z0)
    expect(pin.z).toBeLessThan(concertStageLot.z0 + 2.2)
    expect(placeItem('tuan-tour')).toContain('tuan-tour')
    expect(placeInk['tuan-tour']).toMatch(/^#/)
    // Its footprint is drawn on both maps (city atlas and radar).
    const footprint = cityGround.filter(({ kind, shape }) => kind === 'stage' && covers(shape, place.at))
    expect(footprint.length).toBeGreaterThan(0)
  })

  it('has ground drawn under everywhere one can walk', () => {
    for (const { x0, x1, z0, z1 } of regions.open) {
      const middle = { x: (x0 + x1) / 2, z: (z0 + z1) / 2 }
      expect(cityGround.some(({ shape }) => covers(shape, middle)), JSON.stringify(middle)).toBe(true)
    }
  })

  it('draws the way to every place along the streets, never across a lot', () => {
    for (const from of places) for (const to of places) {
      const way = streetWay(from.mark, to)
      if (from === to && to.id === 'nghia-trang') { expect(way).toHaveLength(1); continue }
      if ([from.id, to.id].some(id => id === 'fish' || id === 'gate' || id === 'tuan-tour' || id === 'nghia-trang')) {
        expect(way.length, `${from.id} → ${to.id}`).toBeGreaterThan(1)
        continue
      }
      expect(way.at(-1), to.id).toEqual(wayEnd(to))
      // Only the first and last steps, off and onto the street, may be slanted.
      for (let i = 2; i < way.length - 1; i++) {
        expect(way[i].x === way[i - 1].x || way[i].y === way[i - 1].y, `${from.id} ${to.id}`).toBe(true)
      }
      for (const [a, b] of [way.slice(0, 2), way.slice(-2)]) expect(Math.hypot(a.x - b.x, a.y - b.y), `${from.id} ${to.id}`).toBeLessThan(40)
    }
  })

  it('puts the player on the place they stand at', () => {
    for (const place of places) {
      const at = placePoint(nearestPlace(placePoint(place.id)).id)
      expect(at).toEqual(placePoint(place.id))
    }
  })

  it('leads from the west to the park and the arena without a run to the bridge', () => {
    for (const from of ['nghia-trang', 'khu-dan-cu'] as const) for (const to of ['park', 'race'] as const) {
      expect(cityStops[from].x).toBeLessThan(cityWestLand.x1)
      for (const path of [route(cityStops[from], cityStops[to], true), route(cityStops[to], cityStops[from], true)]) {
        expect(path.length).toBeGreaterThan(0)
        for (const { x } of path) expect(x, `${from} ${to}`).toBeLessThan(-50)
      }
    }
  })
})
