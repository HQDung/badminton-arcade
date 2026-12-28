import { expect, it } from 'vitest'
import { circusDoor, circusFront, circusSolids, circusTent, insideCircus, tentOutline, tentThings } from './circusLayout'
import { standingTent, tentBulbs, tentCarpet, tentDark, tentPieces, velvet } from './circusShapes'
import { circusLot, cityLots, freeLots, spareLot, lakeLot } from './cityPlan'
import { placeOfStop, places } from './cityPlaces'
import { cityBuildings, cityProps, cityStops, constrain, nearbyCityStop, parkLake, playerRadius, route, type Point } from './walkmap'

const points = (pieces: readonly { shape: { positions: ArrayLike<number> } }[]) => pieces.flatMap(({ shape: { positions } }) => (
  Array.from({ length: positions.length / 3 }, (_, i) => ({ x: circusTent.x + positions[i * 3], y: positions[i * 3 + 1], z: circusTent.z + positions[i * 3 + 2] }))
))
const cuts = (a: { x0: number; x1: number; z0: number; z1: number }, b: typeof a) => a.x0 < b.x1 && a.x1 > b.x0 && a.z0 < b.z1 && a.z1 > b.z0

it('stands beside the race track, behind the lake, on the lot the concert left, and no other number moved', () => {
  expect(freeLots.map(({ free }) => free)).toEqual([1, 2, 3, 4, 5, 7, 8, 9, 12, 13])
  expect(circusLot).toEqual({ x0: -102.6, x1: -74.6, z0: 55.2, z1: 71.4 })
  expect(circusLot.z0).toBeGreaterThan(lakeLot.z1); expect(circusTent.x).toBeCloseTo(-88.6)
  expect(lakeLot.x1).toBeCloseTo(-74.6); expect(lakeLot.x0).toBeCloseTo(-88.1)
  for (const lot of [circusLot, lakeLot]) expect(cityLots.filter(({ rect }) => rect === lot)).toHaveLength(1)
  expect(parkLake.x0).toBeGreaterThan(lakeLot.x0); expect(parkLake.x1).toBeLessThan(lakeLot.x1)
  expect(parkLake.z0).toBeGreaterThan(lakeLot.z0); expect(parkLake.z1).toBeLessThan(lakeLot.z1)
})

it('is a big top: twice as wide as before, higher than any shop, and inside its lot with every rope and flag', () => {
  const all = points(standingTent().pieces), xs = all.map(({ x }) => x), zs = all.map(({ z }) => z), top = Math.max(...all.map(({ y }) => y))
  expect(Math.max(...xs) - Math.min(...xs)).toBeGreaterThan(25)
  expect(top).toBeGreaterThan(13)
  expect(top).toBeGreaterThan(2 * Math.max(...cityBuildings.map(({ height }) => height)))
  // The race track passes 19 m up beyond the lot.
  expect(top).toBeLessThan(16)
  expect(Math.min(...xs)).toBeGreaterThan(circusLot.x0); expect(Math.max(...xs)).toBeLessThan(circusLot.x1)
  expect(Math.min(...zs)).toBeGreaterThan(circusLot.z0); expect(Math.max(...zs)).toBeLessThan(circusLot.z1)
  for (const wall of circusSolids) for (const bench of cityProps.benches) expect(cuts(wall, bench)).toBe(false)
  expect(cuts(circusLot, spareLot)).toBe(false)
  expect(tentBulbs().length).toBeGreaterThan(80)
})

it('can be walked into: up the carpet, through the velvet, and there the game begins', () => {
  expect(nearbyCityStop(circusDoor)).toBe('rap-xiec')
  expect(cityStops['rap-xiec']).toMatchObject(circusDoor)
  const at: Point = { ...circusDoor }
  expect(insideCircus(at)).toBe(false)
  let entered = 0
  for (let i = 0; i < 200; i++) {
    at.z += 0.1
    constrain(at, true)
    if (!entered && insideCircus(at)) entered = at.z
    // The button stays there all the way, for whoever would rather press it.
    expect(nearbyCityStop(at)).toBe('rap-xiec')
  }
  // Between the curtains, not before the porch.
  expect(entered).toBeGreaterThan(circusFront - 0.4)
  // Not through the dark behind the door.
  expect(at.z).toBeLessThan(circusFront + 1.2)
  expect(Math.abs(at.x - circusDoor.x)).toBeLessThan(0.01)
  // Coming out, they stand outside again.
  expect(insideCircus(constrain({ ...circusDoor }, true) ?? circusDoor)).toBe(false)
})

it('is entered by its door alone', () => {
  for (let i = 0; i < 72; i++) {
    const a = i / 72 * Math.PI * 2, at: Point = { x: circusTent.x + Math.sin(a) * 20, z: circusTent.z + Math.cos(a) * 20 }
    for (let k = 0; k < 260; k++) {
      const dx = circusTent.x - at.x, dz = circusTent.z - at.z, long = Math.hypot(dx, dz)
      if (long < 0.2) break
      at.x += dx / long * 0.1; at.z += dz / long * 0.1
      constrain(at, true)
      if (insideCircus(at)) { expect(Math.abs(at.x - circusDoor.x)).toBeLessThan(1.4); break }
    }
    expect(Math.hypot(at.x - circusTent.x, at.z - circusTent.z)).toBeGreaterThan(4)
  }
  // Walking past it along the lane or behind it opens nothing.
  for (const z of [52.5, 75]) for (let x = -138; x < -106; x += 0.5) expect(insideCircus({ x, z })).toBe(false)
  const past = route({ x: -138, z: 52.5 }, { x: -106, z: 52.5 }, true)
  expect(past.some(insideCircus)).toBe(false)
})

it('turns see-through as one thing, and its porch as another, so that the tent stays whole for whoever walks in', () => {
  const boxes = tentThings(), [body, porch] = [boxes.slice(0, 6), boxes.slice(6)]
  const within = (b: number[], p: { x: number; y: number; z: number }) => p.x >= b[0] && p.x <= b[3] && p.y >= b[1] - 0.06 && p.y <= b[4] && p.z >= b[2] && p.z <= b[5]
  expect(points(standingTent().pieces).filter((p) => !within(body, p) && !within(porch, p))).toEqual([])
  // They are in the game before the tent in front of them could fade: see `hides` in seeThrough.hot.ts.
  const at: Point = { ...circusDoor }
  while (!insideCircus(at)) at.z += 0.05
  expect(at.z).toBeLessThan(body[2] + 0.5 - 0.2 + 0.06)
})

it('lays the carpet from inside the door to where one stands, inside the lot and flat on the ground', () => {
  const all = points(standingTent().carpet), zs = all.map(({ z }) => z)
  expect(Math.min(...zs)).toBeLessThan(circusDoor.z); expect(Math.min(...zs)).toBeGreaterThan(circusLot.z0)
  expect(Math.max(...zs)).toBeGreaterThan(circusFront)
  expect(Math.max(...all.map(({ y }) => y))).toBeLessThan(0.1)
})

it('is on both maps, over its own lot and in its own shape', () => {
  const place = placeOfStop('rap-xiec')
  expect(places.filter(({ id }) => id === 'rap-xiec')).toEqual([place])
  expect(Math.abs(place.mark.x - place.x)).toBeLessThan(12)
  const xs = tentOutline().map(({ x }) => x), zs = tentOutline().map(({ z }) => z)
  expect(Math.max(...xs) - Math.min(...xs)).toBeGreaterThan(1.9 * (Math.max(...zs) - Math.min(...zs)))
})

it('hangs velvet in the door, parted wide enough for a person, and never shows an empty tent behind it', () => {
  const across = (hex: string) => {
    const xs = points(tentPieces().filter((piece) => piece.hex === hex)).filter(({ y, z }) => z - circusTent.z > circusTent.z - circusFront - 1.6 && y > 0.6).map(({ x }) => x - circusTent.x)
    return { low: Math.min(...xs), high: Math.max(...xs), gap: Math.min(...xs.map(Math.abs)) }
  }
  const drapes = across(velvet), dark = across(tentDark)
  expect(drapes.low).toBeLessThan(-1.4); expect(drapes.high).toBeGreaterThan(1.4)
  expect(drapes.gap).toBeGreaterThan(playerRadius)
  expect(dark.low).toBeLessThan(-1.4); expect(dark.high).toBeGreaterThan(1.4)
  // The carpet runs on into it: no paving in between.
  const floor = points(tentPieces().filter((piece) => piece.hex === tentDark)).filter(({ y }) => y < 0.1).map(({ z }) => z - circusTent.z)
  expect(Math.max(...floor)).toBeGreaterThan(Math.min(...points(tentCarpet()).map(({ z }) => z - circusTent.z)))
})
