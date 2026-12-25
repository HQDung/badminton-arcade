import { expect, it } from 'vitest'
import { pointAt, rockBlocks, rockObstacles, trackLength } from '../../track/grandPrix'
import { aimRaceView, bubbleInterval, raceView, rockGuide } from './raceView.hot'

it('indicates a clear side before and during every rock collision', () => {
  const rocks = rockObstacles()
  for (const rock of rocks) {
    const guide = rockGuide(rock.s - 15, rocks)
    expect(guide).toBeTruthy()
    expect(rockGuide(rock.s + 1, rocks)).toBe(guide)
    expect(rockGuide(rock.s + 2, rocks)).toBe('')
    for (const lat of [-1.5, 1.5]) {
      expect(guide.includes(lat > 0 ? '←' : '→')).toBe(!rockBlocks(rock.s, lat, rocks, trackLength()))
    }
  }
})

it('bounds camera correction on crests, tight bends and the roll', () => {
  for (let s = -6; s < trackLength(); s++) {
    const yaw = pointAt(s).yaw
    aimRaceView(s, yaw, false)
    expect(Math.abs(raceView.yaw - yaw)).toBeLessThan(0.33)
    expect(Math.abs(raceView.lift)).toBeLessThanOrEqual(1.35)
  }
})

it('stops bubbles while wedged and reduces them at lower quality', () => {
  expect(bubbleInterval(0, 0)).toBe(Infinity)
  expect(bubbleInterval(9, 2)).toBe(Infinity)
  expect(bubbleInterval(9, 1)).toBeGreaterThan(bubbleInterval(9, 0))
})
