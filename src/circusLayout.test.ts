import { expect, it } from 'vitest'
import { circusDoor, circusRadius, circusSolids, circusTent } from './circusLayout'
import { standingTent, tentBulbs, tentDark, tentPieces, velvet } from './circusShapes'
import { circusLot, cityAvenue, cityLots, freeLots } from './cityPlan'
import { placeOfStop, places } from './cityPlaces'
import { cityProps, cityStops, constrain, nearbyCityStop } from './walkmap'

it('takes lot 6 and leaves the numbers of the other free lots as they were', () => {
  expect(freeLots.map(({ free }) => free)).toEqual([1, 2, 3, 4, 5, 7, 8, 9, 10, 11, 12, 13])
  expect(freeLots.find(({ free }) => free === 7)!.rect.x0).toBeCloseTo(-102.6)
  expect(cityLots.filter(({ rect }) => rect === circusLot)).toHaveLength(1)
  expect(circusLot.x1).toBeCloseTo(-74.6)
  expect(circusLot.x0).toBeCloseTo(-88.1)
})

it('stands inside its lot with every rope and flag, clear of the bench and the street', () => {
  const { x, z, scale } = circusTent
  for (const { shape } of tentPieces()) for (let i = 0; i < shape.positions.length; i += 3) {
    // Turned half round, so both axes change sides.
    const px = x - shape.positions[i] * scale, pz = z - shape.positions[i + 2] * scale
    expect(px).toBeGreaterThan(circusLot.x0); expect(px).toBeLessThan(circusLot.x1)
    expect(pz).toBeGreaterThan(circusLot.z0); expect(pz).toBeLessThan(circusLot.z1)
  }
  for (const wall of circusSolids) for (const bench of cityProps.benches) expect(wall.x0 < bench.x1 && wall.x1 > bench.x0 && wall.z0 < bench.z1 && wall.z1 > bench.z0).toBe(false)
  expect(circusDoor.z).toBeGreaterThan(cityAvenue.z1)
  expect(tentBulbs().length).toBeGreaterThan(40)
})

it('can be walked up to but not through, and offers its door there', () => {
  expect(nearbyCityStop(circusDoor)).toBe('rap-xiec')
  expect(cityStops['rap-xiec']).toMatchObject(circusDoor)
  const at: { x: number; z: number } = { ...circusDoor }
  for (let i = 0; i < 200; i++) { at.z += 0.1; constrain(at, true) }
  expect(at.z).toBeGreaterThan(circusDoor.z)
  // Up against the door the button is still there, and the tent stays whole: the walker keeps out of its outline.
  expect(nearbyCityStop(at)).toBe('rap-xiec')
  let front = Infinity
  for (const { shape } of standingTent().pieces) for (let i = 2; i < shape.positions.length; i += 3) front = Math.min(front, circusTent.z + shape.positions[i])
  expect(at.z).toBeLessThan(front - 0.2)
})

it('lays the carpet from the door to where one stands, inside the lot and flat on the ground', () => {
  const zs: number[] = [], ys: number[] = []
  for (const { shape } of standingTent().carpet) for (let i = 0; i < shape.positions.length; i += 3) { ys.push(shape.positions[i + 1]); zs.push(circusTent.z + shape.positions[i + 2]) }
  expect(Math.min(...zs)).toBeLessThan(circusDoor.z); expect(Math.min(...zs)).toBeGreaterThan(circusLot.z0)
  expect(Math.max(...zs)).toBeGreaterThan(circusTent.z - circusRadius)
  expect(Math.max(...ys)).toBeLessThan(0.1)
})

it('is on both maps, over its own lot', () => {
  const place = placeOfStop('rap-xiec')
  expect(places.filter(({ id }) => id === 'rap-xiec')).toEqual([place])
  expect(Math.abs(place.mark.x - place.x)).toBeLessThan(12)
})

it('hangs velvet in the door, parted in the middle, and never shows an empty tent behind it', () => {
  const across = (hex: string) => {
    const xs = tentPieces().filter((piece) => piece.hex === hex).flatMap(({ shape }) => {
      const at: number[] = []
      for (let i = 0; i < shape.positions.length; i += 3) if (shape.positions[i + 2] > 4 && shape.positions[i + 1] > 0.5) at.push(shape.positions[i])
      return at
    })
    return { low: Math.min(...xs), high: Math.max(...xs), gap: Math.min(...xs.map(Math.abs)) }
  }
  const drapes = across(velvet), dark = across(tentDark)
  expect(drapes.low).toBeLessThan(-1.15); expect(drapes.high).toBeGreaterThan(1.15)
  expect(drapes.gap).toBeGreaterThan(0.15)
  expect(dark.low).toBeLessThan(-1.2); expect(dark.high).toBeGreaterThan(1.2)
})
