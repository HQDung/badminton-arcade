import { afterEach, describe, expect, it } from 'vitest'
import { areaAt, areas, garden, useMap, otherGate, otherSolids, settleOver, street, toTheGate } from './otherSide'
import { mapPicture } from './cityPlaceArt'
import { firstOver, onOverSheet, overPlaces, overSheet, overWay, overWindow } from './overMap'
import { overScenery } from './overScenery'
import { tripRoute } from './streetTrip'

// A finger needs 44 px, and the sheet is about 358 px wide on a phone.
const finger = 44 / 358 * overSheet.w

describe('the map of the other world', () => {
  it('holds the garden and the street, the gate on top and west to the right like the city map', () => {
    for (const r of [garden, street]) for (const x of [r.x0, r.x1]) for (const z of [r.z0, r.z1]) {
      const at = onOverSheet({ x, z })
      expect(at.x).toBeGreaterThan(8)
      expect(at.x).toBeLessThan(overSheet.w - 8)
      expect(at.y).toBeGreaterThan(8)
      expect(at.y).toBeLessThan(overSheet.h - 8)
    }
    expect(onOverSheet(otherGate).y).toBeLessThan(onOverSheet({ x: otherGate.x, z: -30 }).y)
    expect(onOverSheet({ x: otherGate.x - 1, z: 0 }).x).toBeGreaterThan(onOverSheet(otherGate).x)
  })

  it('has the gate and the three lanes to hold, each with a picture and room for a finger', () => {
    expect(overPlaces().map(({ id }) => id)).toEqual(['gate', ...areas.map(({ id }) => id)])
    for (const place of overPlaces()) {
      expect(mapPicture(place.picture), place.id).toMatch(/webp|data:/)
      const half = finger / 2
      expect(place.mark.x).toBeGreaterThan(half)
      expect(place.mark.x).toBeLessThan(overSheet.w - half)
      expect(place.mark.y).toBeGreaterThan(half)
      expect(place.mark.y).toBeLessThan(overSheet.h - half)
      for (const other of overPlaces()) if (other !== place) expect(Math.hypot(other.mark.x - place.mark.x, other.mark.y - place.mark.y), `${place.id} ${other.id}`).toBeGreaterThan(finger)
    }
  })

  it('leads to where the thing can be done: beside the lamp, before the gate', () => {
    for (const { id, to, area } of overPlaces()) {
      const stood = settleOver({ ...to })
      expect(Math.hypot(stood.x - to.x, stood.z - to.z), id).toBeLessThan(1e-6)
      if (area >= 0) {
        expect(areaAt(to.x, to.z), id).toBe(area)
        expect(Math.hypot(to.x - areas[area].lamp.x, to.z - areas[area].lamp.z), id).toBeLessThan(1.5)
      }
    }
    const to = (id: string) => overPlaces().find((place) => place.id === id)!.to
    // Not through it: going home is a step of one's own.
    expect(to('gate').z).toBeLessThan(otherGate.z - 1.2)
  })

  it('walks the very way it draws, from anywhere to anywhere, through no wall', () => {
    const starts = [{ x: otherGate.x, z: -3 }, ...overPlaces().map(({ to }) => to), { x: otherGate.x - 28, z: -58 }]
    for (const from of starts) for (const place of overPlaces()) {
      if (Math.hypot(from.x - place.to.x, from.z - place.to.z) < 0.1) continue
      const way = overWay(from, place), last = way.at(-1)!
      expect(Math.hypot(last.x - place.to.x, last.z - place.to.z), place.id).toBeLessThan(0.01)
      expect(tripRoute(from, place.to, true), place.id).toEqual(way.slice(1))
      for (let i = 1; i < way.length; i++) for (let t = 0; t <= 1; t += 0.1) {
        const x = way[i - 1].x + (way[i].x - way[i - 1].x) * t, z = way[i - 1].z + (way[i].z - way[i - 1].z) * t
        expect(otherSolids.some((r) => x > r.x0 && x < r.x1 && z > r.z0 && z < r.z1), `${place.id} ${x} ${z}`).toBe(false)
      }
    }
    expect(toTheGate({ x: otherGate.x, z: -30 }).length).toBeGreaterThan(0)
  })

  it('opens on what comes next: the nearest place that was taken in a wave, else where one is', () => {
    const inHall = { x: otherGate.x, z: -20 }
    expect(firstOver(inHall, [])).toBe('hall')
    expect(firstOver(inHall, [1])).toBe('left')
    expect(firstOver(inHall, [])).toBe('hall')
    expect(firstOver({ x: otherGate.x, z: -2 }, [])).toBe('gate')
  })

  it('zooms in with a finger and never shows more than the sheet', () => {
    const whole = overWindow.whole
    expect(whole).toEqual({ x: 0, y: 0, w: overSheet.w })
    expect(overWindow.height(whole)).toBeCloseTo(overSheet.h)
    const near = overWindow.zoom(whole, 0.5, 0, 0)
    expect(near).toEqual({ x: 0, y: 0, w: overSheet.w / 2 })
    expect(overWindow.zoom(near, 9)).toEqual(whole)
    expect(overWindow.fit({ x: 9999, y: 9999, w: 512 })).toEqual({ x: 512, y: overSheet.h / 2, w: 512 })
  })
})

describe('the map of the pho street', () => {
  afterEach(() => useMap(1))
  it('has the gate and a lamp for each alley, and walks there by the streets', () => {
    useMap(2)
    expect(overPlaces().map(({ id }) => id)).toEqual(['gate', 'left', 'right', 'hall'])
    for (const place of overPlaces()) {
      for (const other of overPlaces()) if (other !== place) expect(Math.hypot(other.mark.x - place.mark.x, other.mark.y - place.mark.y), `${place.id} ${other.id}`).toBeGreaterThan(finger)
      if (place.area >= 0) expect(areaAt(place.to.x, place.to.z), place.id).toBe(place.area)
      const way = overWay({ x: otherGate.x + 10, z: -70 }, place)
      expect(Math.hypot(way.at(-1)!.x - place.to.x, way.at(-1)!.z - place.to.z)).toBeLessThan(0.01)
      for (let i = 1; i < way.length; i++) for (let t = 0; t <= 1; t += 0.1) {
        const x = way[i - 1].x + (way[i].x - way[i - 1].x) * t, z = way[i - 1].z + (way[i].z - way[i - 1].z) * t
        expect(otherSolids.some((r) => x > r.x0 && x < r.x1 && z > r.z0 && z < r.z1), `${place.id} ${x} ${z}`).toBe(false)
      }
    }
    expect(overScenery(2)).not.toBe(overScenery(1))
    useMap(1)
    expect(overPlaces().map(({ id }) => id)).toContain('hall')
  })
})
