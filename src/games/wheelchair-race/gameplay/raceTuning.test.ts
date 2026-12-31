import { describe, expect, it } from 'vitest'
import {
  RACE_ANIM_TUNING,
  RACE_DRIVE_TUNING,
  createManualDriftState,
  createRacerAnimState,
  resetRacerAnimState,
  steerRateForSpeed,
  stepFreeDrive,
  stepManualDrift,
  stepRacerAnim,
  type FreeDriveState,
} from './raceTuning'
import { isInRumbleZone } from './raceRules'
import { createRaceSimulation, stepRaceSimulation } from './raceSimulation'
import { parseRaceRoomCommand } from './raceRoomProtocol'
import { interpolateRaceCar } from '../app/onlineRace.hot'
import { raceDriveControls, streetHalfWidth } from '../track/grandPrix'

function makeCar(overrides?: Partial<FreeDriveState>): FreeDriveState {
  return {
    total: 0,
    lat: 0,
    speed: 0,
    heading: 0,
    yawRate: 0,
    velS: 0,
    velLat: 0,
    ...overrides,
  }
}

describe('raceTuning free-driving model', () => {
  it('stays completely stationary when no throttle or brake is pressed', () => {
    const car = makeCar()
    for (let i = 0; i < 120; i++) {
      stepFreeDrive(car, { steer: 1, throttle: 0, brake: 0, maxSpeed: 9, dt: 1 / 60, trackTurn: 0, halfWidth: streetHalfWidth })
    }
    expect(car.speed).toBe(0)
    expect(car.total).toBe(0)
    expect(car.lat).toBe(0)
    expect(car.heading).toBe(0)
    expect(car.yawRate).toBe(0)
  })

  it('accelerates snappily off the line and tapers smoothly toward max speed', () => {
    const car = makeCar()
    const dt = 0.05
    stepFreeDrive(car, { steer: 0, throttle: 1, brake: 0, maxSpeed: 9, dt, trackTurn: 0, halfWidth: streetHalfWidth })
    const firstGain = car.speed
    for (let i = 0; i < 36; i++) {
      stepFreeDrive(car, { steer: 0, throttle: 1, brake: 0, maxSpeed: 9, dt, trackTurn: 0, halfWidth: streetHalfWidth })
    }
    const speedBeforeLate = car.speed
    stepFreeDrive(car, { steer: 0, throttle: 1, brake: 0, maxSpeed: 9, dt, trackTurn: 0, halfWidth: streetHalfWidth })
    const lateGain = car.speed - speedBeforeLate
    expect(firstGain).toBeGreaterThan(lateGain * 2)
    expect(car.speed).toBeLessThanOrEqual(9)
    expect(car.speed).toBeGreaterThan(8.2)
  })

  it('coasts smoothly to a full stop after releasing throttle', () => {
    const car = makeCar({ speed: 8.5, velS: 8.5 })
    let prev = car.speed
    for (let i = 0; i < 120; i++) {
      stepFreeDrive(car, { steer: 0, throttle: 0, brake: 0, maxSpeed: 9, dt: 0.05, trackTurn: 0, halfWidth: streetHalfWidth })
      expect(car.speed).toBeLessThanOrEqual(prev)
      prev = car.speed
    }
    expect(car.speed).toBe(0)
    expect(car.velS).toBe(0)
  })

  it('brakes to zero and then reverses when holding S/Down', () => {
    const car = makeCar({ total: 10, speed: 6, velS: 6 })
    stepFreeDrive(car, { steer: 0, throttle: 0, brake: 1, maxSpeed: 9, dt: 0.05, trackTurn: 0, halfWidth: streetHalfWidth })
    expect(car.speed).toBeLessThan(6)
    expect(car.speed).toBeGreaterThan(0)
    for (let i = 0; i < 35; i++) {
      stepFreeDrive(car, { steer: 0, throttle: 0, brake: 1, maxSpeed: 9, dt: 0.05, trackTurn: 0, halfWidth: streetHalfWidth })
    }
    expect(car.speed).toBeLessThan(0)
    expect(car.speed).toBeGreaterThanOrEqual(-9 * RACE_DRIVE_TUNING.reverseSpeedRatio - 1e-6)
  })

  it('steers responsively at medium speed and feels planted at high speed', () => {
    expect(steerRateForSpeed(0)).toBe(0)
    expect(steerRateForSpeed(RACE_DRIVE_TUNING.steerMinSpeed)).toBe(0)
    const med = steerRateForSpeed(4.0)
    const high = steerRateForSpeed(11.0)
    expect(med).toBeGreaterThan(high)
    expect(high).toBeCloseTo(RACE_DRIVE_TUNING.steerRateHigh, 5)
  })

  it('decouples heading from velocity vector during a turn', () => {
    const car = makeCar({ speed: 8, velS: 8 })
    for (let i = 0; i < 6; i++) {
      stepFreeDrive(car, { steer: 1, throttle: 1, brake: 0, maxSpeed: 9, dt: 0.05, trackTurn: 0, halfWidth: streetHalfWidth })
    }
    const velAngle = Math.atan2(car.velLat, car.velS)
    expect(car.heading).toBeGreaterThan(0.1)
    expect(velAngle).toBeGreaterThan(0)
    // Heading turns ahead of the velocity vector because of lateral inertia.
    expect(car.heading).toBeGreaterThan(velAngle)
  })

  it('allows reversing freely behind -8m without snapping or awarding laps/coins', () => {
    const sim = createRaceSimulation([{ id: 'p1' }, { id: 'p2' }], 7, 2, 2)
    const car = sim.cars[0]
    car.total = -9.5
    car.lap = 0
    car.coinMask = 4
    // Stationary at -9.5m must not snap forward to -8m.
    stepRaceSimulation(sim, new Map([['p1', { steer: 0, throttle: 0, brake: 0 }]]))
    expect(car.total).toBe(-9.5)
    const reverseInputs = new Map([['p1', { steer: 0, throttle: 0, brake: 1 }]])
    for (let i = 0; i < 120; i++) stepRaceSimulation(sim, reverseInputs)
    expect(car.total).toBeLessThan(-9.5)
    expect(car.lap).toBe(0)
    expect(car.coinMask).toBe(4)
    expect(car.coinsCollected).toBe(0)
    expect(car.finishTick).toBeNull()
  })

  it('allows turning past 66 degrees and full 360 degree rotation without clamping', () => {
    const car = makeCar({ speed: 4, velS: 4 })
    let sawPast66 = false
    let sawBackwards = false
    for (let i = 0; i < 140; i++) {
      stepFreeDrive(car, { steer: 1, throttle: 1, brake: 0, maxSpeed: 9, dt: 0.05, trackTurn: 0, halfWidth: 50 })
      if (Math.abs(car.heading) > 1.2) sawPast66 = true
      if (Math.abs(car.heading) > 2.8) sawBackwards = true
    }
    expect(sawPast66).toBe(true)
    expect(sawBackwards).toBe(true)
    expect(car.heading).toBeGreaterThan(-Math.PI)
    expect(car.heading).toBeLessThanOrEqual(Math.PI)
  })

  it('does not pull the nose the wrong way toward 0 when touching a rail while reversed', () => {
    const leftCar = makeCar({ lat: streetHalfWidth, speed: 3, heading: 2.8, velS: 3 * Math.cos(2.8), velLat: 3 * Math.sin(2.8) })
    stepFreeDrive(leftCar, { steer: 0, throttle: 0, brake: 0, maxSpeed: 9, dt: 0.05, trackTurn: 0, halfWidth: streetHalfWidth })
    expect(leftCar.heading).toBeGreaterThan(2.8)

    const rightCar = makeCar({ lat: -streetHalfWidth, speed: 3, heading: -2.8, velS: 3 * Math.cos(-2.8), velLat: 3 * Math.sin(-2.8) })
    stepFreeDrive(rightCar, { steer: 0, throttle: 0, brake: 0, maxSpeed: 9, dt: 0.05, trackTurn: 0, halfWidth: streetHalfWidth })
    expect(rightCar.heading).toBeLessThan(-2.8)
  })

  it('interpolates online heading across ±π along the shortest arc', () => {
    const view = { total: 0, lat: 0, speed: 4, heading: 3.0 }
    interpolateRaceCar(view, { total: 0, lat: 0, speed: 4, heading: -3.0 }, 0.5)
    // Shortest arc from 3.0 to -3.0 goes through ±π, not through 0.
    expect(Math.abs(view.heading!)).toBeGreaterThan(3.0)
  })

  it('keeps legacy steer-only clients driving while explicit 0 throttle stays stopped', () => {
    const legacySim = createRaceSimulation([{ id: 'p1' }, { id: 'p2' }], 7, 2, 2)
    for (let i = 0; i < 10; i++) stepRaceSimulation(legacySim, new Map([['p1', { steer: 0 }]]))
    expect(legacySim.cars[0].speed).toBeGreaterThan(0)
    expect(legacySim.cars[0].total).toBeGreaterThan(0)

    const explicitSim = createRaceSimulation([{ id: 'p1' }, { id: 'p2' }], 7, 2, 2)
    for (let i = 0; i < 10; i++) stepRaceSimulation(explicitSim, new Map([['p1', { steer: 0, throttle: 0, brake: 0 }]]))
    expect(explicitSim.cars[0].speed).toBe(0)
    expect(explicitSim.cars[0].total).toBe(0)
  })

  it('validates throttle and brake in race_input protocol and keeps backward compat', () => {
    expect(parseRaceRoomCommand(JSON.stringify({ type: 'race_input', round: 1, seq: 1, steer: 0.2 })))
      .toEqual({ type: 'race_input', round: 1, seq: 1, steer: 0.2 })
    expect(parseRaceRoomCommand(JSON.stringify({ type: 'race_input', round: 1, seq: 2, steer: -0.5, throttle: 0.8, brake: 0 })))
      .toEqual({ type: 'race_input', round: 1, seq: 2, steer: -0.5, throttle: 0.8, brake: 0 })
    expect(parseRaceRoomCommand(JSON.stringify({ type: 'race_input', round: 1, seq: 3, steer: 0, throttle: 1.5 }))).toBeNull()
    expect(parseRaceRoomCommand(JSON.stringify({ type: 'race_input', round: 1, seq: 4, steer: 0, brake: -0.1 }))).toBeNull()
  })

  it('maps mobile thumbstick input to free-driving controls cleanly', () => {
    expect(raceDriveControls(0, 0)).toEqual({ steer: 0, throttle: 0, brake: 0, boost: false })
    const fwd = raceDriveControls(0.5, 0.8)
    expect(fwd.steer).toBe(0.5)
    expect(fwd.throttle).toBe(1)
    expect(fwd.brake).toBe(0)
    expect(fwd.boost).toBe(true)
    const rev = raceDriveControls(-0.3, -0.8)
    expect(rev.steer).toBe(-0.3)
    expect(rev.throttle).toBe(0)
    expect(rev.brake).toBe(1)
    expect(rev.boost).toBe(false)
    expect(raceDriveControls(NaN, NaN)).toEqual({ steer: 0, throttle: 0, brake: 0, boost: false })
  })

  it('reaches orange tier 2 drift on both sides of a 3.4m half-width road with real rumble zone without stalling', () => {
    const dt = 1 / 60
    const scenarios = [
      { name: 'left from center, release after hop', startLat: 0, initSteer: -1, afterSteer: 0 },
      { name: 'right from center, release after hop', startLat: 0, initSteer: 1, afterSteer: 0 },
      { name: 'right from -1m, release after hop', startLat: -1, initSteer: 1, afterSteer: 0 },
      { name: 'left from +1m, release after hop', startLat: 1, initSteer: -1, afterSteer: 0 },
      { name: 'right from +0.8m, release after hop', startLat: 0.8, initSteer: 1, afterSteer: 0 },
      { name: 'left from -0.8m, release after hop', startLat: -0.8, initSteer: -1, afterSteer: 0 },
    ]
    for (const s of scenarios) {
      const car = makeCar({ lat: s.startLat })
      const drift = createManualDriftState()
      for (let i = 0; i < 90; i++) {
        stepFreeDrive(car, { steer: 0, throttle: 1, brake: 0, maxSpeed: 9, dt, trackTurn: 0, halfWidth: 3.4 })
      }
      let reachedTier2 = false
      let canceledBeforeTier2 = false
      for (let i = 0; i < 90; i++) {
        const steer = i * dt < 0.2 ? s.initSteer : s.afterSteer
        const res = stepManualDrift(drift, {
          driftHeld: true,
          steer,
          speed: car.speed,
          dt,
          onEdge: isInRumbleZone(car.lat, 3.4),
          hitRock: false,
        })
        stepFreeDrive(car, {
          steer,
          throttle: 1,
          brake: 0,
          maxSpeed: 9,
          dt,
          trackTurn: 0,
          halfWidth: 3.4,
          driftActive: drift.active,
          driftSign: drift.sign,
        })
        if (drift.level === 2) {
          reachedTier2 = true
          break
        }
        if (res.canceled) {
          canceledBeforeTier2 = true
          break
        }
      }
      expect(canceledBeforeTier2, s.name).toBe(false)
      expect(reachedTier2, s.name).toBe(true)
      expect(car.speed, s.name).toBeGreaterThan(8)
    }

    // Holding full W+A+Space must keep speed high instead of spinning out and stalling below 3.5 m/s.
    const carHold = makeCar({ lat: 0 })
    const driftHold = createManualDriftState()
    for (let i = 0; i < 90; i++) {
      stepFreeDrive(carHold, { steer: 0, throttle: 1, brake: 0, maxSpeed: 9, dt, trackTurn: 0, halfWidth: 3.4 })
    }
    for (let i = 0; i < 70; i++) {
      const res = stepManualDrift(driftHold, {
        driftHeld: true,
        steer: -1,
        speed: carHold.speed,
        dt,
        onEdge: isInRumbleZone(carHold.lat, 3.4),
        hitRock: false,
      })
      stepFreeDrive(carHold, {
        steer: -1,
        throttle: 1,
        brake: 0,
        maxSpeed: 9,
        dt,
        trackTurn: 0,
        halfWidth: 3.4,
        driftActive: driftHold.active,
        driftSign: driftHold.sign,
      })
      if (res.canceled) break
    }
    expect(carHold.speed).toBeGreaterThan(7.5)
  })
})

describe('racer & chair animation (step 4/6)', () => {
  const dt = 1 / 60

  it('leans chassis and rider in both directions, stronger when drifting, and steers front wheels', () => {
    const rightTurn = createRacerAnimState()
    const leftTurn = createRacerAnimState()
    const rightDrift = createRacerAnimState()
    for (let i = 0; i < 30; i++) {
      stepRacerAnim(rightTurn, { speed: 8, yawRate: 0.9, steerHint: 0.8, driftActive: false, driftSign: 0, hopActive: false, airborne: false, boosting: false, racing: true, dt, reducedMotion: false })
      stepRacerAnim(leftTurn, { speed: 8, yawRate: -0.9, steerHint: -0.8, driftActive: false, driftSign: 0, hopActive: false, airborne: false, boosting: false, racing: true, dt, reducedMotion: false })
      stepRacerAnim(rightDrift, { speed: 8, yawRate: 0.9, steerHint: 0.8, driftActive: true, driftSign: 1, hopActive: false, airborne: false, boosting: false, racing: true, dt, reducedMotion: false })
    }
    expect(rightTurn.chassisRoll).toBeGreaterThan(0.05)
    expect(leftTurn.chassisRoll).toBeCloseTo(-rightTurn.chassisRoll, 4)
    expect(rightTurn.riderTurnLean).toBeGreaterThan(0.05)
    expect(leftTurn.riderTurnLean).toBeCloseTo(-rightTurn.riderTurnLean, 4)
    expect(rightDrift.chassisRoll).toBeGreaterThan(rightTurn.chassisRoll)
    expect(rightDrift.chassisRoll).toBeLessThanOrEqual(RACE_ANIM_TUNING.chassisLeanCap)
    // Rider turn lean zeroes during drift so it does not double-stack with sampleRacerRig's carve lean.
    expect(rightDrift.riderTurnLean).toBe(0)
    expect(rightTurn.frontSteer).toBeGreaterThan(0.2)
    expect(leftTurn.frontSteer).toBeCloseTo(-rightTurn.frontSteer, 4)

    // Opponent/bot without steerHint steers front wheels from yawRate.
    const bot = createRacerAnimState()
    for (let i = 0; i < 20; i++) {
      stepRacerAnim(bot, { speed: 7, yawRate: -0.7, driftActive: false, driftSign: 0, hopActive: false, airborne: false, boosting: false, racing: true, dt, reducedMotion: false })
    }
    expect(bot.frontSteer).toBeLessThan(-0.15)
  })

  it('triggers a single elastic bounce on landing after hop or ramp and recovers to neutral', () => {
    const hop = createRacerAnimState()
    stepRacerAnim(hop, { speed: 8, yawRate: 0, driftActive: false, driftSign: 0, hopActive: true, airborne: false, boosting: false, racing: true, dt, reducedMotion: false })
    let minY = 1
    let maxY = 1
    for (let i = 0; i < 30; i++) {
      stepRacerAnim(hop, { speed: 8, yawRate: 0, driftActive: false, driftSign: 0, hopActive: false, airborne: false, boosting: false, racing: true, dt, reducedMotion: false })
      minY = Math.min(minY, hop.scaleY)
      maxY = Math.max(maxY, hop.scaleY)
    }
    expect(minY).toBeLessThan(0.96)
    expect(maxY).toBeGreaterThan(1.0)
    expect(hop.scaleY).toBeCloseTo(1, 3)
    expect(hop.scaleXZ).toBeCloseTo(1, 3)
    // Staying grounded must NOT re-trigger another bounce.
    stepRacerAnim(hop, { speed: 8, yawRate: 0, driftActive: false, driftSign: 0, hopActive: false, airborne: false, boosting: false, racing: true, dt, reducedMotion: false })
    expect(hop.bounceTimer).toBe(0)
    expect(hop.scaleY).toBeCloseTo(1, 3)

    // Ramp landing bounce is stronger than hop landing bounce.
    const ramp = createRacerAnimState()
    stepRacerAnim(ramp, { speed: 10, yawRate: 0, driftActive: false, driftSign: 0, hopActive: false, airborne: true, boosting: false, racing: true, dt, reducedMotion: false })
    let rampMinY = 1
    for (let i = 0; i < 30; i++) {
      stepRacerAnim(ramp, { speed: 10, yawRate: 0, driftActive: false, driftSign: 0, hopActive: false, airborne: false, boosting: false, racing: true, dt, reducedMotion: false })
      rampMinY = Math.min(rampMinY, ramp.scaleY)
    }
    expect(rampMinY).toBeLessThan(minY)
    expect(ramp.scaleY).toBeCloseTo(1, 3)
  })

  it('fires a single boost-start punch without stacking, respects reducedMotion and resets cleanly', () => {
    const anim = createRacerAnimState()
    let peakY = 1
    let peakPitch = 0
    for (let i = 0; i < 40; i++) {
      stepRacerAnim(anim, { speed: 9, yawRate: 0, driftActive: false, driftSign: 0, hopActive: false, airborne: false, boosting: true, racing: true, dt, reducedMotion: false })
      peakY = Math.max(peakY, anim.scaleY)
      peakPitch = Math.max(peakPitch, anim.pitchKick)
    }
    expect(peakY).toBeGreaterThan(1.04)
    expect(peakPitch).toBeGreaterThan(0.02)
    // After the punch completes, continuing to hold boost does NOT re-trigger.
    expect(anim.boostPunchTimer).toBe(0)
    expect(anim.scaleY).toBeCloseTo(1, 3)
    expect(anim.pitchKick).toBeCloseTo(0, 3)

    // Reduced motion zeroes all visual deformation and lean immediately.
    stepRacerAnim(anim, { speed: 9, yawRate: 1, steerHint: 1, driftActive: true, driftSign: 1, hopActive: false, airborne: false, boosting: true, racing: true, dt, reducedMotion: true })
    expect(anim.chassisRoll).toBe(0)
    expect(anim.riderTurnLean).toBe(0)
    expect(anim.frontSteer).toBe(0)
    expect(anim.scaleY).toBe(1)
    expect(anim.scaleXZ).toBe(1)
    expect(anim.pitchKick).toBe(0)

    // Reset returns exact neutral pose.
    stepRacerAnim(anim, { speed: 9, yawRate: 1, steerHint: 1, driftActive: true, driftSign: 1, hopActive: true, airborne: true, boosting: true, racing: true, dt, reducedMotion: false })
    resetRacerAnimState(anim)
    expect(anim).toEqual(createRacerAnimState())
  })
})
