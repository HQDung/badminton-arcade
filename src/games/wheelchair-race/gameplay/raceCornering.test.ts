import { describe, expect, it } from 'vitest'
import { pointAt, streetHalfWidth, trackLength, turnDelta, approachYaw } from '../track/grandPrix'
import { trackPathFor } from '../track/tracks'
import { applyRoadTurn, RACE_CAMERA_TUNING, stepFreeDrive } from './raceTuning'
import { RUMBLE_ZONE_WIDTH } from './raceRules'

function moving(speed: number) {
  return { total: 0, lat: 0, heading: 0, yawRate: 0, velS: speed, velLat: 0, speed }
}

const controls = { throttle: 1, brake: 0, halfWidth: streetHalfWidth, trackTurn: 0 }

describe.each([20, 60])('cornering at %i Hz', hz => {
  const dt = 1 / hz
  // Isolate steering from collisions, jumps and speed changes. The last run holds
  // Express + ten coins + orange turbo + the downhill cap for an entire lap.
  for (const id of ['city', 'skySerpent'] as const) {
    it.each([9, 13.05, 16.50825, 24.762375])('stays clear of the rumble strip on ' + id + ' at %f m/s', speed => {
      const points = trackPathFor(id)
      const length = trackLength(points)
      const car = moving(speed)
      let peak = 0, steer = 0
      for (let i = 0; car.total < length && i < 120 * hz; i++) {
        const yaw = pointAt(car.total, points).yaw
        // A digital driver can tap only every 150 ms, looking 200 ms ahead.
        if (i % Math.round(0.15 * hz) === 0) {
          const bend = turnDelta(yaw, pointAt(car.total + speed * 0.2, points).yaw)
          const error = 0.35 * bend - car.heading - 0.25 * car.lat
          steer = Math.abs(error) > 0.10 ? Math.sign(error) : 0
        }
        stepFreeDrive(car, { ...controls, dt, steer, maxSpeed: speed })
        applyRoadTurn(car, turnDelta(yaw, pointAt(car.total, points).yaw))
        peak = Math.max(peak, Math.abs(car.lat))
      }
      expect(car.total).toBeGreaterThanOrEqual(length)
      expect(peak).toBeLessThan(streetHalfWidth - RUMBLE_ZONE_WIDTH)
      expect(car.speed).toBeCloseTo(speed, 6)
    })
  }

  it.each([true, false])('settles without oscillating after release, drift=%s', driftActive => {
    const car = moving(9)
    for (let i = 0; i < hz / 5; i++) {
      stepFreeDrive(car, { ...controls, dt, steer: 1, maxSpeed: 9, driftActive, driftSign: 1 })
    }
    const initial = car.yawRate
    expect(initial).toBeGreaterThan(1)
    for (let i = 1; i <= hz; i++) {
      stepFreeDrive(car, { ...controls, dt, steer: 0, maxSpeed: 9 })
      expect(car.heading).toBeGreaterThanOrEqual(0)
      expect(car.yawRate).toBeGreaterThanOrEqual(0)
      expect(Math.atan2(car.velLat, car.velS)).toBeCloseTo(car.heading, 10)
      if (i * dt >= 0.1) expect(car.yawRate).toBeLessThan(initial * 0.02)
    }
    expect(car.heading).toBeLessThan(0.005)
  })

  it('follows a fast change across the yaw seam within 200 ms', () => {
    let yaw = 3
    for (let i = 0; i < hz / 5; i++) yaw = approachYaw(yaw, -3, dt, RACE_CAMERA_TUNING.yawFollowRateFast)
    expect(Math.abs(turnDelta(yaw, -3))).toBeLessThan(0.01)
  })
})
