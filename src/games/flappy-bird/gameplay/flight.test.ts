import { describe, expect, it } from 'vitest'
import { birdRadius, createFlight, easy, flap, hardness, ringRadius, runUp, speedAt, stepFlight, type Flight } from './flight'

/** Puts the bird `back` metres before a ring, level with `lift` above its middle, flying straight at it. */
function before(f: Flight, n: number, back = 1, lift = 0) {
  const ring = f.rings[n]
  f.state = 'flying'
  f.heading = ring.yaw
  f.x = ring.x - Math.sin(ring.yaw) * back
  f.z = ring.z - Math.cos(ring.yaw) * back
  f.y = ring.y + lift
  f.vy = 1
}

describe('the flight of the bird', () => {
  it('lays the same rings for the same seed, always enough of them', () => {
    expect(createFlight(5).rings).toEqual(createFlight(5).rings)
    expect(createFlight(5).rings).not.toEqual(createFlight(6).rings)
    const f = createFlight(5)
    for (let n = 0; n < 30; n++) { before(f, n); stepFlight(f, 0.2); expect(f.score).toBe(n + 1); expect(f.rings.length).toBeGreaterThanOrEqual(f.next + 8) }
  })
  it('can always be flown from ring to ring', () => {
    const { rings } = createFlight(9)
    rings.slice(1).forEach((ring, i) => {
      const gap = Math.hypot(ring.x - rings[i].x, ring.z - rings[i].z)
      expect(gap).toBeGreaterThanOrEqual(13); expect(gap).toBeLessThanOrEqual(17)
      expect(ring.y).toBeGreaterThanOrEqual(3); expect(ring.y).toBeLessThanOrEqual(13)
      expect(Math.abs(ring.yaw - rings[i].yaw)).toBeLessThanOrEqual(1.0001)
    })
  })
  it('winds both ways and still comes round, so that every flight meets the sun', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const f = createFlight(seed)
      for (let n = 0; n < 60; n++) { before(f, n); stepFlight(f, 0.2) }
      const bends = f.rings.slice(1).map((ring, i) => ring.yaw - f.rings[i].yaw)
      expect(Math.max(...bends)).toBeGreaterThan(0.1); expect(Math.min(...bends)).toBeLessThan(-0.4)
      expect(f.rings.findIndex(({ yaw }) => yaw < -1.8)).toBeGreaterThan(0)
      expect(f.rings.findIndex(({ yaw }) => yaw < -1.8)).toBeLessThan(25)
    }
  })
  it('is as easy for the first 10 rings, then gets harder ring by ring', () => {
    for (let n = 0; n <= easy; n++) { expect(hardness(n)).toBe(0); expect(speedAt(n)).toBe(speedAt(0)) }
    for (let n = easy; n < 100; n++) { expect(speedAt(n + 1)).toBeGreaterThan(speedAt(n)); expect(hardness(n)).toBeLessThan(1) }
    expect(easy).toBe(10); expect(speedAt(0)).toBeLessThan(10); expect(speedAt(75)).toBeGreaterThan(13); expect(speedAt(10000)).toBeLessThan(14.01)
    const gap = (from: number) => {
      let sum = 0
      for (let seed = 1; seed <= 20; seed++) {
        const f = createFlight(seed)
        for (let n = 0; n < 70; n++) { before(f, n); stepFlight(f, 0.2) }
        for (let n = from; n < from + 6; n++) sum += Math.hypot(f.rings[n + 1].x - f.rings[n].x, f.rings[n + 1].z - f.rings[n].z) / 120
      }
      return sum
    }
    expect(gap(0)).toBeGreaterThan(gap(25)); expect(gap(25)).toBeGreaterThan(gap(60))
  })
  it('has high rings and low ones from the start: each a clear climb or drop from the last', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const f = createFlight(seed)
      for (let n = 0; n < 60; n++) { before(f, n); stepFlight(f, 0.2) }
      f.rings.slice(1).forEach((ring, i) => expect(Math.abs(ring.y - f.rings[i].y)).toBeGreaterThan(1.3))
      const first = f.rings.slice(0, 15).map(({ y }) => y)
      expect(Math.max(...first) - Math.min(...first)).toBeGreaterThan(3)
    }
  })
  it('can be flown for 200 rings by one who flaps in time', () => {
    for (const seed of [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]) {
      const f = createFlight(seed)
      flap(f)
      while (f.state === 'flying' && f.next < 200) {
        // Level with the last ring until clear of it, then on to the next, flapping fast on a long way up.
        const last = f.rings[f.next - 1], goal = last && Math.hypot(f.x - last.x, f.z - last.z) < 1 ? last : f.rings[f.next]
        if (f.y < goal.y - 0.7 && f.vy < (goal.y - f.y > 2 ? 4 : 0)) flap(f)
        stepFlight(f, 1 / 60)
      }
      expect([f.state, f.score]).toEqual(['flying', 200])
    }
  })
  it('has open sea before the first ring: some seconds to find the beat', () => {
    const [first] = createFlight(1).rings
    expect([first.x, first.z]).toEqual([0, runUp])
    expect(runUp / speedAt(0)).toBeGreaterThan(4)
  })
  it('waits for the first flap', () => {
    const f = createFlight(1), at = { ...f }
    stepFlight(f, 1)
    expect([f.x, f.y, f.z, f.state]).toEqual([at.x, at.y, at.z, 'ready'])
    flap(f)
    expect(f.state).toBe('flying')
  })
  it('ends on the rim and on the post, and says which ring', () => {
    for (const lift of [ringRadius, -ringRadius - 1]) {
      const f = createFlight(2)
      before(f, 0, 1, lift); stepFlight(f, 0.2)
      expect([f.state, f.cause, f.hit, f.score]).toEqual(['over', 'rim', 0, 0])
    }
  })
  it('ends in the sea', () => {
    const f = createFlight(2)
    flap(f); f.y = birdRadius + 0.01; f.vy = -3; stepFlight(f, 0.1)
    expect([f.state, f.cause]).toEqual(['over', 'sea'])
  })
  it('finds its own way through the middle of every ring: the player only flaps', () => {
    for (const seed of [1, 2, 3]) {
      const f = createFlight(seed)
      flap(f)
      while (f.next < 100) {
        const n = f.next, ring = f.rings[n], last = f.rings[n - 1]
        // At the height of the last ring until it is clear of it.
        f.y = last && Math.hypot(f.x - last.x, f.z - last.z) < 2 ? last.y : ring.y; f.vy = 0
        stepFlight(f, 1 / 120)
        expect(f.state).toBe('flying')
        if (f.next > n) expect(Math.abs((f.x - ring.x) * Math.cos(ring.yaw) - (f.z - ring.z) * Math.sin(ring.yaw))).toBeLessThan(0.4)
      }
      expect(f.score).toBe(100)
    }
  })
  it('gets no point for going over the top of a ring, and flies on to the next', () => {
    const f = createFlight(3)
    before(f, 0, 1, 4); stepFlight(f, 0.2)
    expect([f.state, f.score, f.next]).toEqual(['flying', 0, 1])
    before(f, 1); stepFlight(f, 0.2)
    expect([f.state, f.score, f.next]).toEqual(['flying', 1, 2])
  })
  it('goes the same way at any frame rate, and never through a rim', () => {
    const slow = createFlight(4), fast = createFlight(4)
    for (const f of [slow, fast]) before(f, 0, 1)
    stepFlight(slow, 0.25)
    for (let i = 0; i < 30; i++) stepFlight(fast, 0.25 / 30)
    expect(slow.score).toBe(1); expect(fast.score).toBe(1)
    expect(slow.y).toBeCloseTo(fast.y, 5); expect(slow.z).toBeCloseTo(fast.z, 5)
    const rim = createFlight(4)
    before(rim, 0, 2, ringRadius); stepFlight(rim, 0.25)
    expect(rim.cause).toBe('rim')
  })
})
