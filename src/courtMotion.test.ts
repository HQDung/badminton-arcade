import { expect, it } from 'vitest'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { approachDistance, bounceHeight, flagWind, flightDistance, frameMotion, netWave, recoil } from './courtMotion.hot'

it('decelerates without changing either end or reversing the flight', () => {
  for (const drag of [0.16, 0.26, 0.36, 0.46]) {
    expect(flightDistance(0, drag)).toBe(0)
    expect(flightDistance(1, drag)).toBe(1)
    expect(flightDistance(0.5, drag)).toBeGreaterThan(0.5)
    for (let i = 1; i <= 100; i++) expect(flightDistance(i / 100, drag)).toBeGreaterThan(flightDistance((i - 1) / 100, drag))
  }
})

it('preserves the entire reception window', () => {
  expect(approachDistance(0.25, 0.7, 0.5)).toBeGreaterThan(0.25)
  for (const t of [0, 0.7, 0.8, 1]) expect(approachDistance(t, 0.7, 0.5)).toBe(t)
})

it('settles on the floor and clears motion when disabled', () => {
  expect(bounceHeight(110)).toBeGreaterThan(0.12)
  expect(bounceHeight(215)).toBe(0)
  expect(netWave(28)).toBeGreaterThan(0)
  expect(netWave(401)).toBe(0)
  expect(recoil(190)).toBe(0)
  const base = new Vector3(0, 5, 10)
  const out = Vector3.Zero()
  frameMotion(out, base, 2, 10, true, 350, true)
  expect(out).toEqual(base)
  flagWind(out, 300, true)
  expect(out.y).toBe(0)
  expect(out.z).toBe(0)
})
