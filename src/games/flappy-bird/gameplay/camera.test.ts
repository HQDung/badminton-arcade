import { describe, expect, it } from 'vitest'
import { createEye, eyeBack, heightAt, placeOf, stepEye } from './camera'
import { createFlight, flap, stepFlight } from './flight'

describe('the eye behind the bird', () => {
  it('has the height of every ring at that ring, and is smooth between', () => {
    const f = createFlight(7)
    f.rings.slice(0, 6).forEach((ring, i) => expect(heightAt(f, i + 1)).toBeCloseTo(ring.y))
    for (let t = 0; t < 6; t += 0.01) expect(Math.abs(heightAt(f, t + 0.01) - heightAt(f, t))).toBeLessThan(0.2)
  })
  it('is thrown about by the way: late in a flight the view swings far up and down and round', () => {
    const f = createFlight(4), eye = createEye(f), slants: number[] = []
    let quickest = 0
    flap(f)
    while (f.next < 40) {
      const last = f.rings[f.next - 1], goal = last && Math.hypot(f.x - last.x, f.z - last.z) < 1 ? last : f.rings[f.next], was = eye.azimuth
      if (f.y < goal.y - 0.7 && f.vy < (goal.y - f.y > 2 ? 4 : 0)) flap(f)
      stepFlight(f, 1 / 60); stepEye(eye, f, 1 / 60)
      expect(f.state).toBe('flying')
      if (f.next > 20) { slants.push(eye.pitch); quickest = Math.max(quickest, Math.abs(eye.azimuth - was) * 60) }
    }
    expect(Math.max(...slants) - Math.min(...slants)).toBeGreaterThan(0.5)
    expect(quickest).toBeGreaterThan(2)
  })
  it('stays as far behind as ever', () => {
    const f = createFlight(7), eye = createEye(f)
    flap(f)
    for (let i = 0; i < 20; i++) { stepFlight(f, 1 / 60); stepEye(eye, f, 1 / 60); expect(Math.hypot(eye.x - f.x, eye.z - f.z)).toBeCloseTo(eyeBack) }
  })
  it('comes round by itself behind the way the bird flies', () => {
    const f = createFlight(7), eye = createEye(f)
    flap(f); f.heading = 1
    stepEye(eye, f, 0)
    expect(eye.azimuth).toBeCloseTo(0)
    let was = 0
    for (let i = 0; i < 240; i++) {
      stepEye(eye, f, 1 / 60)
      expect(eye.azimuth).toBeGreaterThanOrEqual(was); expect(eye.azimuth - was).toBeLessThan(0.3)
      expect(Math.atan2(f.x - eye.x, f.z - eye.z)).toBeCloseTo(eye.azimuth)
      was = eye.azimuth
      if (i === 5) { expect(was).toBeGreaterThan(0.6); expect(was).toBeLessThan(0.9) }
    }
    expect(eye.azimuth).toBeCloseTo(1, 1)
  })
  it('comes round the short way, also when the bird turns right back, and rests when the round is over', () => {
    for (const way of [2.8, -2.8]) {
      const f = createFlight(7), eye = createEye(f)
      flap(f); f.heading = way
      for (let i = 0; i < 300; i++) stepEye(eye, f, 1 / 60)
      expect(eye.azimuth).toBeCloseTo(way, 1)
      f.heading += 1; f.state = 'over'
      const rest = eye.azimuth
      stepEye(eye, f, 1)
      expect(eye.azimuth).toBe(rest)
    }
  })
  it('does not jump when a ring is crossed', () => {
    const f = createFlight(8), ring = f.rings[0]
    flap(f); f.z = ring.z - 0.5; f.y = ring.y; f.vy = 1
    let was = heightAt(f, placeOf(f))
    for (let i = 0; i < 20; i++) { stepFlight(f, 1 / 120); const now = heightAt(f, placeOf(f)); expect(Math.abs(now - was)).toBeLessThan(0.1); was = now }
    expect(f.next).toBe(1)
  })
  it('settles its slant on the bird like a loose spring, a little past it first', () => {
    const f = createFlight(7), eye = createEye(f), goal = eye.pitch
    eye.pitch = goal + 0.5
    let past = 0
    for (let i = 0; i < 150; i++) { stepEye(eye, f, 1 / 60); past = Math.max(past, goal - eye.pitch) }
    expect(Math.abs(eye.pitch - goal)).toBeLessThan(0.01); expect(past).toBeGreaterThan(0.03); expect(past).toBeLessThan(0.15)
  })
})
