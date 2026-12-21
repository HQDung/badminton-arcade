import { expect, it } from 'vitest'
import { cabinSeats } from './cabinV7'
it('anchors both seats to their own atlas cells and preserves hand alignment', () => {
  expect(cabinSeats.map(s => s.cell)).toEqual([7, 10])
  for (const s of cabinSeats) {
    const scale = (s.handX - s.headX) / 27
    const shear = (s.handY - s.headY - 14 * scale) / 27
    expect(s.headX + 27 * scale).toBeCloseTo(s.handX)
    expect(s.headY + 27 * shear + 14 * scale).toBeCloseTo(s.handY)
    expect(s.handX).toBeLessThan(128)
  }
})
