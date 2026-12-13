import { expect, it } from 'vitest'
import { gullPose } from './atmosphere.hot'
import { buoyLift, leafProgress } from './seaBreeze.hot'

it('keeps gulls above the roof or over water and points their beaks along the flight path', () => {
  const a = { x: 0, y: 0, z: 0, yaw: 0, bank: 0 }
  const b = { ...a }
  for (let i = 0; i < 8; i++) {
    for (let t = 0; t < 30; t += 0.5) {
      gullPose(a, i, t)
      gullPose(b, i, t + 0.01)
      if (i < 5) expect(a.y).toBeGreaterThan(12)
      else expect(a.x).toBeLessThan(-36)
      const forward = -(b.x - a.x) * Math.sin(a.yaw) - (b.z - a.z) * Math.cos(a.yaw)
      expect(forward / Math.hypot(b.x - a.x, b.z - a.z)).toBeGreaterThan(0.999)
    }
  }
})

it('keeps the marker base in water and wraps staggered leaves over full cycles', () => {
  for (let i = 0; i < 13; i++) {
    expect(leafProgress(0, i)).toBeCloseTo(leafProgress(5 + i % 4, i))
    for (let t = 0; t < 20; t += 0.25) {
      expect(Math.abs(buoyLift(t, i))).toBeLessThan(0.12)
    }
  }
})
