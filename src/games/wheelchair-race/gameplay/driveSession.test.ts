import { expect, it } from 'vitest'
import { createDriveSession } from './driveSession'
import { stepFreeDrive, type DrivePreset } from './raceTuning'

const controls = { maxSpeed: 9, throttle: 1, brake: 0, trackTurn: 0, dt: 1/60, halfWidth: 3.4 }
const moving = () => ({ total: 0, lat: 0, speed: 9, velS: 9, velLat: 0, heading: 0, yawRate: 0 })

it('keeps the default unchanged, switches on the next tick and resets only in a new race', () => {
  const session = createDriveSession()
  const car = moving(), original = moving()
  stepFreeDrive(car, { ...controls, steer: 0, preset: session.preset })
  stepFreeDrive(original, { ...controls, steer: 0 })
  expect(car).toEqual(original)
  session.select(2)
  expect(session.modified).toBe(false)
  session.select(3)
  stepFreeDrive(car, { ...controls, steer: 0, preset: session.preset })
  expect(car.speed).toBeGreaterThan(9)
  expect(car.total).toBeGreaterThan(original.total)
  session.select(2)
  expect(session.modified).toBe(true)
  expect(createDriveSession().modified).toBe(false)
  expect(createDriveSession().preset).toBe(2)
})

it('separates top speeds, normal turn radii, and drift slip by preset', () => {
  function measure(preset: DrivePreset, driftActive = false) {
    const car = moving()
    for (let i = 0; i < 180; i++) stepFreeDrive(car, { ...controls, steer: 0, preset })
    const speed = car.speed
    for (let i = 0; i < 10; i++) stepFreeDrive(car, { ...controls, steer: 1, preset, driftActive, driftSign: 1 })
    return { speed, radius: speed / car.yawRate, slip: car.heading - Math.atan2(car.velLat, car.velS) }
  }
  expect(measure(1).radius).toBeLessThan(measure(2).radius)
  expect(measure(3).radius).toBeGreaterThan(measure(2).radius)
  expect(measure(3).speed).toBeCloseTo(10.98)
  expect(measure(1, true).slip).toBeCloseTo(0, 10)
  expect(measure(2, true).slip).toBeGreaterThan(0)
  expect(measure(3, true).radius).toBeLessThan(measure(3).radius)
})
