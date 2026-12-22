import { describe, expect, it } from 'vitest'
import { placeArt } from './cityPlaceArt'
import { nearestPlace, placeOfStop, placePoint, places } from './cityPlaces'
import { cityStops, type CityStop } from './walkmap'

describe('city map places', () => {
  it('reaches every stop in the city, each from exactly one picture', () => {
    for (const stop of Object.keys(cityStops) as CityStop[]) {
      expect(places.filter((place) => place.id === stop || place.inside?.includes(stop)), stop).toHaveLength(1)
      expect(placeOfStop(stop)).toBeDefined()
    }
  })

  it('draws a picture for every place, inside the sheet and apart from its neighbours', () => {
    for (const place of places) {
      expect(placeArt[place.id as keyof typeof placeArt], place.id).toContain('<polygon')
      expect(place.x).toBeGreaterThan(0)
      expect(place.x).toBeLessThan(790)
      expect(place.y).toBeLessThan(1270)
      for (const other of places) {
        if (other !== place) expect(Math.hypot(other.x - place.x, other.y - place.y), `${place.id} ${other.id}`).toBeGreaterThan(95)
      }
    }
  })

  it('puts the player on the place they stand at', () => {
    for (const place of places) {
      const at = placePoint(nearestPlace(placePoint(place.id)).id)
      expect(at).toEqual(placePoint(place.id))
    }
  })
})
