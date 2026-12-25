import { describe, expect, it, vi } from 'vitest'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine'
import { Scene } from '@babylonjs/core/scene'
import { createWallet, earn } from '../../../cityGame'
import { makeCity } from '../../../city'
import { makeGeometry } from '../../../geometry'
import { pointAt, racePlacementPayout, racePrize, rollAt } from '../track/grandPrix'

describe('Grand Prix wallet ledger (K0)', () => {
  it('pays placement prize only once on finish and zero when aborted or 0s', () => {
    expect(racePlacementPayout({ seconds: 0, place: 1, aborted: true, coins: 12 })).toBe(0)
    expect(racePlacementPayout({ seconds: 0, place: 1, coins: 12 })).toBe(0)
    expect(racePlacementPayout({ seconds: 42.5, place: 1, coins: 12 })).toBe(racePrize(1))
    expect(racePlacementPayout({ seconds: 42.5, place: 4, coins: 5 })).toBe(racePrize(4))
    expect(racePlacementPayout({ seconds: 42.5, place: 6, coins: 0 })).toBe(racePrize(6))
  })

  it('keeps wallet delta equal to pickups + placement prize across finish, quit, line-0 and replay', async () => {
    vi.stubGlobal('OffscreenCanvas', class {
      getContext() {
        return {
          fillRect() {}, clearRect() {}, beginPath() {}, arc() {}, stroke() {}, fill() {}, fillText() {},
          moveTo() {}, lineTo() {}, bezierCurveTo() {}, ellipse() {}, closePath() {},
          measureText: () => ({ width: 100 }), createRadialGradient: () => ({ addColorStop() {} }), strokeRect() {},
          createLinearGradient: () => ({ addColorStop() {} }),
        }
      }
    })
    const engine = new NullEngine()
    const scene = new Scene(engine)
    scene.useRightHandedSystem = true
    vi.useFakeTimers()
    try {
      const geometry = makeGeometry(scene)
      const material = geometry.paint('test', '#ffffff')
      const city = makeCity(scene, geometry, (color, x, y, z, w, h, d, into) => {
        const mesh = geometry.box(color, x, y, z, w, h, d, material)
        into?.push(mesh)
        return mesh
      })

      let wallet = createWallet(20)
      let livePickups = 0
      city.setCoinListener((n) => {
        livePickups += n
        wallet = earn(wallet, n)
      })

      // 1) Normal finish: drive down the center line picking up Xu, cross line 0 at finish.
      const run1 = city.startRace()
      city.setBoost(true)
      vi.advanceTimersByTime(3000)
      city.stepRaceFrame()
      for (let f = 0; f < 3000 && city.raceHud().progress[0] < 1; f++) {
        const pose = city.racerPose()
        const p = pointAt(pose.dist)
        const offset = (pose.x - p.x) * Math.cos(p.yaw) - (pose.z - p.z) * Math.sin(p.yaw)
        const roll = rollAt(pose.dist)
        const lat = offset * Math.cos(roll) + (pose.y - p.y) * Math.sin(roll)
        const guide = city.raceHud().guide
        const target = guide === '→' ? -0.7 : guide === '←' ? 0.7 : guide ? 1.16 : 0
        city.setSteer((lat - target) * 4)
        vi.advanceTimersByTime(50)
        city.stepRaceFrame()
      }
      vi.advanceTimersByTime(600)
      const res1 = await run1
      const placement1 = racePlacementPayout(res1)
      wallet = earn(wallet, placement1)
      expect(livePickups).toBeGreaterThan(0)
      expect(res1.coins).toBe(livePickups)
      expect(wallet.xu).toBe(20 + livePickups + placement1)

      // 2) Quit mid-lap: keep live pickups, add 0 placement prize.
      const beforeQuit = wallet.xu
      const pickupsBeforeQuit = livePickups
      const run2 = city.startRace()
      vi.advanceTimersByTime(3000)
      city.stepRaceFrame()
      for (let f = 0; f < 160; f++) {
        const pose = city.racerPose()
        const p = pointAt(pose.dist)
        const offset = (pose.x - p.x) * Math.cos(p.yaw) - (pose.z - p.z) * Math.sin(p.yaw)
        const roll = rollAt(pose.dist)
        const lat = offset * Math.cos(roll) + (pose.y - p.y) * Math.sin(roll)
        city.setSteer(lat * 4)
        vi.advanceTimersByTime(50)
        city.stepRaceFrame()
      }
      city.quitRace()
      const res2 = await run2
      expect(res2.aborted).toBe(true)
      const pickupsRun2 = livePickups - pickupsBeforeQuit
      expect(res2.coins).toBe(pickupsRun2)
      expect(racePlacementPayout(res2)).toBe(0)
      expect(wallet.xu).toBe(beforeQuit + pickupsRun2)

      // 3) Replay: coin counter resets cleanly to 0 for the new race.
      const run3 = city.startRace()
      vi.advanceTimersByTime(3000)
      city.stepRaceFrame()
      city.quitRace()
      const res3 = await run3
      expect(res3.coins).toBe(0)
    } finally {
      vi.useRealTimers()
      engine.dispose()
      vi.unstubAllGlobals()
    }
  }, 15000)
})
