import { expect, it } from 'vitest'
import { coinIn, prizeFor } from './coins'
import { createFlight, flap, stepFlight, type Flight } from './flight'

it('hangs a coin in every third ring, worth 1, then 2 from the tenth and 3 from the 25th', () => {
  const rings = Array.from({ length: 30 }, (_, n) => coinIn(n))
  expect(rings.map((worth, n) => worth ? n + 1 : 0).filter(Boolean)).toEqual([3, 6, 9, 12, 15, 18, 21, 24, 27, 30])
  expect(rings.filter(Boolean)).toEqual([1, 1, 1, 2, 2, 2, 2, 2, 3, 3])
})
it('gives a prize for a new best only from ten rings on', () => {
  expect([prizeFor(9, 0), prizeFor(10, 0), prizeFor(10, 10), prizeFor(11, 10), prizeFor(5, 20)]).toEqual([0, 5, 0, 5, 0])
})
it('pays only who flies through the ring, not over it', () => {
  const at = (f: Flight, n: number, up: number) => { const ring = f.rings[n]; Object.assign(f, { next: n, state: 'flying', heading: ring.yaw, x: ring.x - Math.sin(ring.yaw), z: ring.z - Math.cos(ring.yaw), y: ring.y + up, vy: 1 }); stepFlight(f, 0.2) }
  const f = createFlight(3)
  flap(f)
  at(f, 1, 0); expect(f.coins).toBe(0)
  at(f, 2, 0); expect(f.coins).toBe(1)
  at(f, 5, 4); expect([f.coins, f.next]).toEqual([1, 6])
})
