import { expect, it } from 'vitest'
import { tripTurnRate } from './lobbyCamera.hot'

it('takes the short turn across the angle boundary', () => {
  expect(tripTurnRate(Math.PI - 0.1, -Math.PI + 0.1, 0, 1 / 60)).toBeGreaterThan(0)
})

it.each([10, 30, 60, 120])('eases into a bounded turn without overshoot at %i fps', fps => {
  let angle = 0
  let rate = 0
  const target = Math.PI / 2
  for (let i = 0; i < 2 * fps; i++) {
    rate = tripTurnRate(angle, target, rate, 1 / fps)
    if (!i) expect(rate).toBeLessThan(2.4)
    expect(rate).toBeLessThanOrEqual(2.4)
    angle += rate / fps
    expect(angle).toBeLessThanOrEqual(target)
  }
  expect(angle).toBeCloseTo(target, 2)
})
