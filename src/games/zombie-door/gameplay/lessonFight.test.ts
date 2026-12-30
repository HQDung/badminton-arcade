import { afterAll, expect, it } from 'vitest'
import { useMap } from '../../../otherSide'
import { stepDemo, toStep, type Demo } from './demo.hot'
import { createGuard, goodSpot } from './guard'
import { stepGuard } from './guard.hot'
import { demoLevel, demoMates } from './levels'

afterAll(() => useMap(1))

it('the friend the lesson gives beats both zombies from the plot it points at, and soon', () => {
  for (const seed of [1, 2, 3, 4, 5]) {
    const g = createGuard(demoLevel, demoMates, seed), spot = goodSpot(g)!
    const d: Demo = { step: 2, t: 0, wait: 0, sent: 0, from: 0, stood: 0, foe: -1 }
    Object.assign(g.posts[0], { on: true, id: 'chuoi', hearts: 1, x: spot.x, z: spot.z, yaw: Math.PI })
    Object.assign(g.me, { x: spot.x, z: spot.z + 1.35 })
    toStep(g, d, 3)
    let t = 0
    for (; t < 60 && d.step === 3; t += 1 / 60) {
      stepDemo(g, d, 1 / 60)
      stepGuard(g, 1 / 60)
    }
    expect([d.step, g.fallen], `seed ${seed}`).toEqual([4, 2])
    expect(t).toBeLessThan(20)
  }
})
