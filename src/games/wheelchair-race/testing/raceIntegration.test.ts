import { describe, expect, it, vi } from 'vitest'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine'
import { Scene } from '@babylonjs/core/scene'
import { makeCity } from '../../../city'
import { makeGeometry } from '../../../geometry'
import { pointAt, rollAt, turnDelta } from '../track/grandPrix'

function steerToLane(city: ReturnType<typeof makeCity>, target: number, limit = 1) {
  const pose = city.racerPose(), point = pointAt(pose.dist), roll = rollAt(pose.dist)
  const offset = (pose.x - point.x) * Math.cos(point.yaw) - (pose.z - point.z) * Math.sin(point.yaw)
  const lat = offset * Math.cos(roll) + (pose.y - point.y) * Math.sin(roll)
  const headingErr = turnDelta(point.yaw, pose.yaw)
  city.setSteer(Math.max(-limit, Math.min(limit, (lat - target) * 0.6 + headingErr * 2.2)))
}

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

describe('race item pause regression', () => {
  it('keeps the player roulette spinning for its remaining time after a pause', async () => {
    stubOffscreenCanvas()
    vi.useFakeTimers()
    const engine = new NullEngine(), scene = new Scene(engine)
    scene.useRightHandedSystem = true
    try {
      const geometry = makeGeometry(scene), material = geometry.paint('test', '#ffffff')
      const city = makeCity(scene, geometry, (color, x, y, z, w, h, d, into) => {
        const mesh = geometry.box(color, x, y, z, w, h, d, material)
        into?.push(mesh)
        return mesh
      })
      // Player and online rival use the same independent visual pivot; the camera anchor stays outside it.
      for (const number of ['1', '2']) {
        const visual = scene.getTransformNodeByName(`racer ${number} trick visual`)!
        expect(visual.parent?.name).toBe(`wheelchair racer ${number}`)
        expect(scene.getTransformNodeByName(`racer ${number} chair`)?.parent).toBe(visual)
        expect(scene.getTransformNodeByName(`racer ${number} front axle`)?.parent).toBe(visual)
        expect(scene.getTransformNodeByName(`racer ${number} char`)?.parent?.parent).toBe(visual)
      }
      const race = city.startRace({ mode: 'quick', trackId: 'city', paceClass: 'brisk', kite: false, neon: false })
      city.setThrottle(1)
      vi.advanceTimersByTime(3000)
      city.stepRaceFrame()
      for (let i = 0; i < 2000 && !city.raceHud().itemSpinning; i++) {
        steerToLane(city, i < 1000 ? 1.55 : -1.55)
        vi.advanceTimersByTime(25)
        city.stepRaceFrame()
      }
      expect(city.raceHud().itemSpinning).toBe(true)
      const item = city.raceHud().item
      city.setRacePaused(true)
      city.setRacePaused(true)
      vi.advanceTimersByTime(2000)
      city.setRacePaused(false)
      city.setRacePaused(false)
      city.useRaceItem()
      vi.advanceTimersByTime(25)
      city.stepRaceFrame()
      expect(city.raceHud().item).toBe(item)
      expect(city.raceHud().itemSpinning).toBe(true)
      // Progress in bounded frames so this tests the spin, not hitch clipping.
      for (let i = 0; i < 7; i++) { vi.advanceTimersByTime(100); city.stepRaceFrame() }
      expect(city.raceHud().itemSpinning).toBe(true)
      vi.advanceTimersByTime(100)
      city.stepRaceFrame()
      expect(city.raceHud().itemSpinning).toBe(false)
      city.quitRace()
      await race
    } finally { scene.dispose(); engine.dispose(); vi.useRealTimers(); vi.unstubAllGlobals() }
  }, 30000)
})

describe('race frame pacing regression', () => {
  it('keeps 20/10 FPS and a 200 ms hitch within 5% of 60 FPS for 10 s distance and time to 35 m', async () => {
    stubOffscreenCanvas()
    vi.useFakeTimers()
    const engine = new NullEngine()
    const scene = new Scene(engine)
    scene.useRightHandedSystem = true
    try {
      const geometry = makeGeometry(scene)
      const material = geometry.paint('test', '#ffffff')
      const city = makeCity(scene, geometry, (color, x, y, z, w, h, d, into) => {
        const mesh = geometry.box(color, x, y, z, w, h, d, material)
        into?.push(mesh)
        return mesh
      })
      const samples: number[] = []
      const timeTo35: number[] = []
      for (const frameMs of [1000 / 60, 50, 100, 1000 / 60]) {
        const race = city.startRace({ mode: 'quick', trackId: 'city', paceClass: 'brisk', kite: false, neon: false })
        city.setThrottle(1)
        vi.advanceTimersByTime(3000)
        city.stepRaceFrame()
        const start = city.racerPose().dist
        let elapsed = 0
        let reached35 = 0
        while (elapsed < 10000 - 0.00001) {
          const target = samples.length === 3 && elapsed >= 5000 && elapsed < 5020
            ? Math.min(10000, elapsed + 200)
            : Math.min(10000, Math.round(elapsed + frameMs))
          const dt = target - elapsed
          vi.advanceTimersByTime(dt)
          city.setSteer(0)
          city.stepRaceFrame()
          elapsed += dt
          if (!reached35 && city.racerPose().dist - start >= 35) reached35 = elapsed
        }
        timeTo35.push(reached35)
        samples.push(city.racerPose().dist - start)
        city.quitRace()
        await race
      }
      console.info('Race substepped: 60/20/10 FPS, 60 FPS + 200 ms hitch', { distanceIn10s: samples, timeTo35Ms: timeTo35 })
      expect(samples.every(Number.isFinite)).toBe(true)
      expect(timeTo35.every(time => time > 0)).toBe(true)
      for (const i of [1, 2, 3]) {
        expect(Math.abs(samples[i] - samples[0]) / samples[0]).toBeLessThanOrEqual(0.05)
        expect(Math.abs(timeTo35[i] - timeTo35[0]) / timeTo35[0]).toBeLessThanOrEqual(0.05)
      }
    } finally {
      scene.dispose()
      engine.dispose()
      vi.useRealTimers()
      vi.unstubAllGlobals()
    }
  }, 30000)

  it('caps large tab-hidden jumps, preserves pause/resume timing, and finishes short/normal races cleanly', async () => {
    stubOffscreenCanvas()
    vi.useFakeTimers()
    const engine = new NullEngine()
    const scene = new Scene(engine)
    scene.useRightHandedSystem = true
    try {
      const geometry = makeGeometry(scene)
      const material = geometry.paint('test', '#ffffff')
      const city = makeCity(scene, geometry, (color, x, y, z, w, h, d, into) => {
        const mesh = geometry.box(color, x, y, z, w, h, d, material)
        into?.push(mesh)
        return mesh
      })

      // 1. Tab-hidden jump (5000 ms) is capped to 250 ms simulation and does not leak 4.75 s into elapsedSec.
      const hiddenRace = city.startRace({ mode: 'quick', trackId: 'city', paceClass: 'brisk', kite: false, neon: false })
      city.setThrottle(1)
      vi.advanceTimersByTime(3000)
      city.stepRaceFrame()
      for (let i = 0; i < 10; i++) {
        vi.advanceTimersByTime(100)
        city.stepRaceFrame()
      }
      const distBeforeJump = city.racerPose().dist
      const elapsedBeforeJump = city.raceHud().elapsedSec
      vi.advanceTimersByTime(5000)
      city.stepRaceFrame()
      const distAfterJump = city.racerPose().dist
      const elapsedAfterJump = city.raceHud().elapsedSec
      expect(elapsedAfterJump - elapsedBeforeJump).toBeCloseTo(0.25, 1)
      expect(distAfterJump - distBeforeJump).toBeLessThan(4)
      city.quitRace()
      await hiddenRace

      // 2. Pause/resume followed by 10 FPS steps keeps elapsedSec accurate.
      const pausedRace = city.startRace({ mode: 'quick', trackId: 'city', paceClass: 'brisk', kite: false, neon: false })
      city.setThrottle(1)
      vi.advanceTimersByTime(3000)
      city.stepRaceFrame()
      for (let i = 0; i < 10; i++) {
        vi.advanceTimersByTime(100)
        city.stepRaceFrame()
      }
      city.setRacePaused(true)
      vi.advanceTimersByTime(3000)
      city.setRacePaused(false)
      for (let i = 0; i < 10; i++) {
        vi.advanceTimersByTime(100)
        city.stepRaceFrame()
      }
      expect(city.raceHud().elapsedSec).toBeCloseTo(2.0, 1)
      city.quitRace()
      await pausedRace

      // 3. Short race at 10 FPS + 200 ms hitch finishes cleanly without double-finishing, and Time Trial ghost is bounded.
      const shortRace = city.startRace({ mode: 'quick', trackId: 'city', paceClass: 'brisk', shortTrial: true, kite: false, neon: false })
      city.setThrottle(1)
      vi.advanceTimersByTime(3000)
      city.stepRaceFrame()
      for (let i = 0; i < 600 && city.raceHud().progress[0] < 1; i++) {
        steerToLane(city, 0)
        vi.advanceTimersByTime(i === 10 ? 200 : 100)
        city.stepRaceFrame()
      }
      expect(city.raceHud().progress[0]).toBe(1)
      vi.advanceTimersByTime(700)
      const shortResult = await shortRace
      expect(shortResult.seconds).toBeGreaterThan(1)
      expect(shortResult.seconds).toBeLessThan(60)

      const ttRace = city.startRace({ mode: 'timeTrial', trackId: 'city', paceClass: 'brisk', kite: false, neon: false })
      city.setThrottle(1)
      vi.advanceTimersByTime(3000)
      city.stepRaceFrame()
      for (let i = 0; i < 1200 && city.raceHud().progress[0] < 1; i++) {
        vi.advanceTimersByTime(i === 20 ? 200 : 100)
        steerToLane(city, i % 20 < 10 ? 0.6 : -0.6)
        city.stepRaceFrame()
      }
      expect(city.raceHud().progress[0]).toBe(1)
      vi.advanceTimersByTime(700)
      const ttResult = await ttRace
      expect(ttResult.ghostSamples?.length).toBeGreaterThan(5)
      expect(ttResult.ghostSamples?.length).toBeLessThanOrEqual(Math.ceil(ttResult.seconds / 0.1) + 2)
    } finally {
      scene.dispose()
      engine.dispose()
      vi.useRealTimers()
      vi.unstubAllGlobals()
    }
  }, 30000)
})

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

      // The countdown reports only an actual attempt, without changing its timing.
      for (const [pressAt, expected] of [[500, 'pushOffEarly'], [1500, 'pushOff'], [2000, 'pushOffLate'], [-1, '']] as const) {
        const attempt = city.startRace({ mode: 'timeTrial', paceClass: 'brisk' })
        if (pressAt >= 0) {
          vi.advanceTimersByTime(pressAt)
          city.stepRaceFrame()
          city.triggerRaceAction()
        }
        vi.advanceTimersByTime(3000 - Math.max(pressAt, 0))
        city.stepRaceFrame()
        expect(city.raceHud().callout).toBe(expected)
        if (pressAt === 500) {
          vi.advanceTimersByTime(50)
          city.stepRaceFrame()
          expect(city.raceHud().wobble).toBe(true)
          const elapsed = city.raceHud().elapsedSec
          city.setRacePaused(true)
          vi.advanceTimersByTime(2000)
          city.stepRaceFrame()
          expect(city.raceHud().elapsedSec).toBe(elapsed)
          city.setRacePaused(false)
          vi.advanceTimersByTime(50)
          city.stepRaceFrame()
          expect(city.raceHud().wobble).toBe(true)
        }
        city.quitRace()
        await attempt
      }

      // Paused input alone does not count as participation; active throttle in free-driving does.
      for (const [participated, assisted] of [[false, false], [true, true], [false, true]] as const) {
        const race = city.startRace({ mode: 'quick', steadyHands: assisted, kite: false })
        city.setRacePaused(true)
        city.setSteer(1)
        city.triggerRaceAction()
        city.useRaceItem()
        city.setSteer(0)
        city.setRacePaused(false)
        if (!participated && !assisted) {
          vi.advanceTimersByTime(3000)
          city.stepRaceFrame()
          const startDist = city.racerPose().dist
          for (let f = 0; f < 20; f++) {
            vi.advanceTimersByTime(50)
            city.stepRaceFrame()
          }
          expect(city.racerPose().dist).toBe(startDist)
          city.quitRace()
          expect((await race).playerParticipated).toBe(false)
          continue
        }
        if (participated) city.triggerRaceAction()
        city.setThrottle(1)
        vi.advanceTimersByTime(3000)
        city.stepRaceFrame()
        let sawGuide = false
        for (let f = 0; f < 6000 && city.raceHud().progress[0] < 1; f++) {
          steerToLane(city, 0)
          vi.advanceTimersByTime(50)
          city.stepRaceFrame()
          sawGuide ||= city.raceHud().driftGuide === true
        }
        expect(city.raceHud().progress[0]).toBe(1)
        vi.advanceTimersByTime(600)
        const result = await race
        expect(result.playerParticipated).toBe(true)
        expect(result.drifts).toBe(0)
        expect(result.driftBoosts).toBe(0)
        expect(result.tricksLanded).toBe(0)
        expect(sawGuide).toBe(!assisted)
      }

      // Drive a full charge through actual frame steps, then release once.
      const driftRace = city.startRace({ mode: 'timeTrial', paceClass: 'brisk', kite: false })
      city.setThrottle(1)
      const frames = (n: number) => { for (let i = 0; i < n; i++) { vi.advanceTimersByTime(50); city.stepRaceFrame() } }
      vi.advanceTimersByTime(3000)
      city.stepRaceFrame()
      for (let i = 0; i < 40; i++) {
        steerToLane(city, -1.5)
        frames(1)
      }
      city.setSteer(-0.56)
      city.setDrift(true)
      const levels = new Set<number>()
      for (let i = 0; i < 40; i++) {
        frames(1)
        levels.add(city.raceHud().carveLevel)
        if (city.raceHud().carveLevel === 2) break
      }
      expect([...levels]).toEqual(expect.arrayContaining([1, 2]))
      city.setDrift(false)
      city.setSteer(0)
      frames(1)
      expect(city.raceHud().boost).toBe(true)
      expect(city.raceHud().callout).toBe('driftBoost2')
      // Return toward center, then press Drift opposite the first drift to charge/release tier 1.
      for (let i = 0; i < 40; i++) {
        steerToLane(city, 0)
        frames(1)
      }
      city.setSteer(0.56)
      city.setDrift(true)
      for (let i = 0; i < 30 && city.raceHud().carveLevel < 1; i++) frames(1)
      expect(city.raceHud().carveLevel).toBe(1)
      city.setDrift(false)
      city.setSteer(0)
      frames(1)
      expect(city.raceHud().boost).toBe(true)
      for (let i = 0; i < 6000 && city.raceHud().progress[0] < 1; i++) {
        steerToLane(city, 0, 0.5)
        frames(1)
      }
      expect(city.raceHud().progress[0]).toBe(1)
      vi.advanceTimersByTime(600)
      const driftResult = await driftRace
      expect(driftResult).toMatchObject({ playerParticipated: true, drifts: 2, driftBoosts: 2 })

      // Online results are server-owned; closing the scene returns no offline telemetry.
      const online = {
        active: true, seat: 'player', steer: vi.fn(), useItem: vi.fn(), trick: vi.fn(),
        snapshot: {
          type: 'race_state' as const, phase: 'running' as const, round: 1, countdownMs: 0, tick: 1,
          seats: [{ id: 'player', pace: 'brisk' as const, ready: true, connected: true }],
          cars: [{ id: 'player', total: 10, lat: 0, speed: 8, lap: 0, finishTick: null, bot: false }],
          order: ['player'],
        },
      }
      const onlineRace = city.startRace({ online })
      city.setSteer(1)
      city.setThrottle(1)
      city.setDrift(true)
      online.steer.mockClear()
      frames(4)
      expect(online.steer).toHaveBeenCalled()
      for (const call of online.steer.mock.calls) {
        expect(call[4]).toBe(true)
      }
      city.resetDrift()
      expect(online.steer.mock.calls.at(-1)?.[4]).toBe(false)
      expect(online.steer.mock.calls.at(-1)?.[5]).toBe(true)
      city.quitRace()
      const onlineResult = await onlineRace
      expect(onlineResult.aborted).toBe(true)
      expect(onlineResult.drifts).toBeUndefined()
      expect(onlineResult.driftBoosts).toBeUndefined()
      expect(onlineResult.playerParticipated).toBeUndefined()

      // A subsequent assisted run cannot charge, and does not inherit the prior counts.
      const steadyRace = city.startRace({ mode: 'timeTrial', steadyHands: true, kite: false })
      city.setThrottle(1)
      vi.advanceTimersByTime(3000)
      city.stepRaceFrame()
      frames(50)
      city.setSteer(0.56)
      frames(35)
      expect(city.raceHud().carveLevel).toBe(0)
      city.setSteer(0)
      for (let i = 0; i < 6000 && city.raceHud().progress[0] < 1; i++) {
        steerToLane(city, 0, 0.5)
        frames(1)
      }
      expect(city.raceHud().progress[0]).toBe(1)
      vi.advanceTimersByTime(600)
      expect(await steadyRace).toMatchObject({ playerParticipated: true, drifts: 0, driftBoosts: 0 })

      // 1) Time Trial: solo, starts with thermos3 (3 charges), records ghostSamples.
      const ttRun = city.startRace({ mode: 'timeTrial', paceClass: 'brisk' })
      city.setThrottle(1)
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
      expect(city.raceHud().callout).toBe('itemUsed')

      for (let f = 0; f < 3000 && city.raceHud().progress[0] < 1; f++) {
        const guide = city.raceHud().guide
        const target = guide === '→' ? -0.7 : guide === '←' ? 0.7 : guide ? 1.16 : 0
        steerToLane(city, target)
        if (city.raceHud().trickOpen) {
          city.setBoost(true); city.setBoost(false)
          expect(city.isTrickZoneActive()).toBe(true) // gas / legacy boost is not a trick press
          city.setDrift(true); city.setDrift(false)
        }
        vi.advanceTimersByTime(50)
        city.stepRaceFrame()
      }
      vi.advanceTimersByTime(600)
      const ttRes = await ttRun
      expect(ttRes.playerParticipated).toBe(true)
      expect(ttRes.total).toBe(1)
      expect(ttRes.place).toBe(1)
      expect((ttRes.ghostSamples ?? []).length).toBeGreaterThan(50)
      expect((ttRes.tricksLanded ?? 0)).toBeGreaterThan(0)

      // 2) 2-lap Festival Cup race preserves live coin pickups across lap 1->2 rollover.
      let livePickups = 0
      city.setCoinListener((n) => { livePickups += n })
      const cupRun = city.startRace({ mode: 'cup', laps: 2, extraLanterns: true, paceClass: 'brisk' })
      city.setThrottle(1)
      expect(city.raceHud().total).toBe(6)
      expect(city.raceHud().laps).toBe(2)
      vi.advanceTimersByTime(3000)
      city.stepRaceFrame()
      for (let f = 0; f < 5000 && city.raceHud().progress[0] < 1; f++) {
        const guide = city.raceHud().guide
        const target = guide === '→' ? -0.7 : guide === '←' ? 0.7 : guide ? 1.16 : 0
        steerToLane(city, target)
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
