import { describe, expect, it, vi } from 'vitest'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine'
import { Scene } from '@babylonjs/core/scene'
import { makeCity } from '../../../city'
import { makeGeometry } from '../../../geometry'
import { pointAt, rollAt } from '../track/grandPrix'

function stubOffscreenCanvas() {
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
}

describe('Wheelchair Race 3D integration (K1-K5)', () => {
  it('spawns 6 articulated chairs, runs 2-lap cup without resetting coinsCollected, and supports Time Trial ghost + thermos3', async () => {
    stubOffscreenCanvas()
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

      expect(city.racers).toHaveLength(6)
      for (const r of city.racers) {
        expect(r.getChildTransformNodes().filter((n) => n.name === 'elbow')).toHaveLength(2)
        expect(r.getChildMeshes().filter((m) => m.name === 'push rim')).toHaveLength(2)
        const front = r.getChildMeshes().filter((m) => m.name === 'racer front wheel')
        expect(front).toHaveLength(1)
        expect(front[0].parent?.name).toContain('front axle')
        const camber = r.getChildTransformNodes().filter((n) => n.name.endsWith(' camber'))
        expect(camber).toHaveLength(2)
        expect(camber.every((node) => node.position.x * node.rotation.z > 0)).toBe(true)
      }

      // Equipping rimGold enables dual wheel rims on both left and right wheels.
      city.setRaceEquippedParts(['rimGold'])
      const goldRims = city.racers[0].getChildMeshes().filter((m) => m.name.startsWith('part rimGold'))
      expect(goldRims).toHaveLength(2)
      expect(goldRims.every((m) => m.isEnabled())).toBe(true)

      // 1) Time Trial: solo, starts with thermos3 (3 charges), records ghostSamples.
      const ttRun = city.startRace({ mode: 'timeTrial', paceClass: 'brisk' })
      expect(city.raceHud().total).toBe(1)
      expect(city.raceHud().item).toBe('thermos3')
      expect(city.raceHud().itemCharges).toBe(3)

      // Hit the 0.25 s push-off window on "2" (between 1350 and 1600 ms remaining).
      vi.advanceTimersByTime(1500)
      city.stepRaceFrame()
      expect(city.raceHud().pushOffOpen).toBe(true)
      city.triggerRaceAction()
      vi.advanceTimersByTime(1500)
      city.stepRaceFrame()
      for (let i = 0; i < 10; i++) {
        vi.advanceTimersByTime(50)
        city.stepRaceFrame()
      }
      expect(city.raceHud().boost).toBe(true)
      expect(city.raceHud().elapsedSec).toBeGreaterThan(0)

      // Use one thermos charge.
      city.useRaceItem()
      city.stepRaceFrame()
      expect(city.raceHud().itemCharges).toBe(2)

      for (let f = 0; f < 3000 && city.raceHud().progress[0] < 1; f++) {
        const pose = city.racerPose()
        const p = pointAt(pose.dist)
        const offset = (pose.x - p.x) * Math.cos(p.yaw) - (pose.z - p.z) * Math.sin(p.yaw)
        const roll = rollAt(pose.dist)
        const lat = offset * Math.cos(roll) + (pose.y - p.y) * Math.sin(roll)
        const guide = city.raceHud().guide
        const target = guide === '→' ? -0.7 : guide === '←' ? 0.7 : guide ? 1.16 : 0
        city.setSteer((lat - target) * 4)
        if (city.raceHud().trickOpen) city.triggerRaceAction()
        vi.advanceTimersByTime(50)
        city.stepRaceFrame()
      }
      vi.advanceTimersByTime(600)
      const ttRes = await ttRun
      expect(ttRes.total).toBe(1)
      expect(ttRes.place).toBe(1)
      expect((ttRes.ghostSamples ?? []).length).toBeGreaterThan(50)
      expect((ttRes.tricksLanded ?? 0)).toBeGreaterThan(0)

      // 2) 2-lap Festival Cup race preserves live coin pickups across lap 1->2 rollover.
      let livePickups = 0
      city.setCoinListener((n) => { livePickups += n })
      const cupRun = city.startRace({ mode: 'cup', laps: 2, extraLanterns: true, paceClass: 'brisk' })
      expect(city.raceHud().total).toBe(6)
      expect(city.raceHud().laps).toBe(2)
      vi.advanceTimersByTime(3000)
      city.stepRaceFrame()
      for (let f = 0; f < 5000 && city.raceHud().progress[0] < 1; f++) {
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
      const cupRes = await cupRun
      expect(cupRes.coins).toBe(livePickups)
      expect(livePickups).toBeGreaterThan(10)
    } finally {
      vi.useRealTimers()
      engine.dispose()
      vi.unstubAllGlobals()
    }
  }, 20000)
})
