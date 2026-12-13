import { describe, expect, it } from 'vitest'
import { flightSpin, stepSea } from './flight.hot'

describe('flight and sea motion', () => {
  it('starts at contact and loses spin without reversing', () => {
    expect(flightSpin(-15, false)).toBe(0)
    const initial = flightSpin(100, false)
    const middle = flightSpin(400, false) - flightSpin(300, false)
    const late = flightSpin(1500, false) - flightSpin(1400, false)
    expect(initial).toBeGreaterThan(middle)
    expect(middle).toBeGreaterThan(late)
    expect(late).toBeCloseTo(1.2, 2)
  })

  it('keeps wave time bounded and honors reduced motion', () => {
    const sea = { time: 0 }
    stepSea(sea, 20000 * Math.PI + 500, false)
    expect(sea.time).toBeCloseTo(0.5)
    stepSea(sea, 500, true)
    expect(sea.time).toBe(0)
    expect(flightSpin(400, true)).toBe(0)
  })
})
