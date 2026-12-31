import { racePaceForStart } from '../modes/raceModes'
import { describe, expect, it, vi } from 'vitest'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine'
import { Scene } from '@babylonjs/core/scene'
import { makeCity } from '../../../city'
import { makeGeometry } from '../../../geometry'
import { trackLength } from '../track/grandPrix'
import { computeKiteSegment } from '../gameplay/raceKite'
import { raceProgressAt, shortRaceStart, useShortRaceTrial } from '../gameplay/shortRace'

describe('opt-in short Quick Race', () => {
  it('isolates modes and normalizes progress to the real finish', () => {
    expect(useShortRaceTrial(true, 'quick', 'city', 'brisk')).toBe(true)
    expect(useShortRaceTrial(false, 'quick', 'city', 'brisk')).toBe(false)
    expect(useShortRaceTrial(true, 'quick', 'city', 'brisk', true)).toBe(false)
    expect(useShortRaceTrial(true, 'cup', 'city', 'brisk')).toBe(false)
    expect(useShortRaceTrial(true, 'timeTrial', 'city', 'brisk')).toBe(false)
    expect(useShortRaceTrial(true, 'quick', 'city', 'brisk', false, 2)).toBe(false)
    expect(useShortRaceTrial(true, 'quick', 'city', 'express')).toBe(false)
    const len = trackLength()
    const start = shortRaceStart(len)
    const gap = computeKiteSegment()
    expect(start - 10 > gap.gapEndS || start < gap.gapStartS).toBe(true)
    expect(raceProgressAt(start, len, start)).toBe(0)
    expect(raceProgressAt((start + len) / 2, len, start)).toBeCloseTo(0.5)
    expect(raceProgressAt(len, len, start)).toBe(1)
  })

  it('runs both distances with the same input, pauses, finishes and resets without trial coin awards', async () => {
    vi.stubGlobal('OffscreenCanvas', class { getContext() { return {
      fillRect() {}, clearRect() {}, beginPath() {}, arc() {}, stroke() {}, fill() {}, fillText() {},
      moveTo() {}, lineTo() {}, bezierCurveTo() {}, ellipse() {}, closePath() {}, strokeRect() {},
      measureText: () => ({ width: 100 }), createRadialGradient: () => ({ addColorStop() {} }),
      createLinearGradient: () => ({ addColorStop() {} }),
    } } })
    vi.useFakeTimers()
    const engine = new NullEngine()
    const scene = new Scene(engine)
    scene.useRightHandedSystem = true
    try {
      const geometry = makeGeometry(scene)
      const mat = geometry.paint('test', '#ffffff')
      const city = makeCity(scene, geometry, (color, x, y, z, w, h, d, into) => {
        const mesh = geometry.box(color, x, y, z, w, h, d, mat)
        into?.push(mesh)
        return mesh
      })
      let paid = 0
      city.setCoinListener(n => { paid += n })
      async function drive(shortTrial: boolean) {
        const race = city.startRace({ mode: 'quick', trackId: 'city', paceClass: 'brisk', shortTrial, kite: false, neon: false })
        const start = city.racerPose().dist
        city.setRacePaused(true)
        vi.advanceTimersByTime(2000)
        city.stepRaceFrame()
        expect(city.racerPose().dist).toBe(start)
        city.setRacePaused(false)
        city.setThrottle(1)
        vi.advanceTimersByTime(3000)
        city.stepRaceFrame()
        for (let i = 0; i < 6000 && city.raceHud().progress[0] < 1; i++) {
          city.setSteer(0)
          vi.advanceTimersByTime(50)
          city.stepRaceFrame()
        }
        expect(city.raceHud().progress[0]).toBe(1)
        expect(city.racerPose().dist).toBeGreaterThanOrEqual(trackLength())
        vi.advanceTimersByTime(600)
        return { result: await race, start }
      }
      const short = await drive(true)
      expect(short.start).toBeGreaterThan(trackLength() * 0.4)
      expect(paid).toBe(0)
      const normal = await drive(false)
      expect(normal.start).toBeLessThan(0)
      expect(short.result.seconds).toBeLessThan(normal.result.seconds * 0.8)
      expect(short.result.place).toBeGreaterThanOrEqual(1)
      expect(short.result.place).toBeLessThanOrEqual(6)
    } finally {
      scene.dispose()
      engine.dispose()
      vi.useRealTimers()
      vi.unstubAllGlobals()
    }
  }, 30000)
})


it('preserves the shortcut unlock policy and trial eligibility on retry', () => {
  const unlocked = ['stroll', 'brisk'] as const
  const first = racePaceForStart('express', unlocked, true)
  const retry = racePaceForStart('express', unlocked, true)
  expect([first, retry]).toEqual(['brisk', 'brisk'])
  expect(useShortRaceTrial(true, 'quick', 'city', first)).toBe(true)
  expect(useShortRaceTrial(true, 'quick', 'city', retry)).toBe(true)
  expect(racePaceForStart('express', [...unlocked, 'express'], true)).toBe('express')
  expect(racePaceForStart('express', unlocked, false)).toBe('express')
  expect(useShortRaceTrial(true, 'cup', 'city', retry)).toBe(false)
  expect(useShortRaceTrial(true, 'timeTrial', 'city', retry)).toBe(false)
})
