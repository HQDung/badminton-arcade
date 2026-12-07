import { describe, expect, it } from 'vitest'
import {
  JOYSTICK_DEADZONE,
  JOYSTICK_MAX_RADIUS,
  computeJoystick,
  isJoystickZone,
  joystickWorldMove,
} from './joystick'

describe('Floating Virtual Joystick (360° mobile-first)', () => {
  it('suppresses tiny jitter inside the deadzone and ramps smoothly past it', () => {
    const inside = computeJoystick(100, 500, 104, 503)
    expect(inside.vector.active).toBe(false)
    expect(inside.vector.magnitude).toBe(0)
    expect(inside.vector.x).toBe(0)
    expect(inside.vector.y).toBe(0)

    const justPast = computeJoystick(100, 500, 100 + JOYSTICK_MAX_RADIUS * (JOYSTICK_DEADZONE + 0.1), 500)
    expect(justPast.vector.active).toBe(true)
    expect(justPast.vector.magnitude).toBeGreaterThan(0)
    expect(justPast.vector.magnitude).toBeLessThan(0.2)
    expect(justPast.vector.x).toBeCloseTo(justPast.vector.magnitude, 5)
    expect(justPast.vector.y).toBeCloseTo(0, 5)
  })

  it('clamps 360° drag vectors and knob radius cleanly at maxRadius', () => {
    // Drag straight up far beyond maxRadius
    const up = computeJoystick(120, 600, 120, 400)
    expect(up.vector.active).toBe(true)
    expect(up.vector.magnitude).toBeCloseTo(1, 5)
    expect(up.vector.x).toBeCloseTo(0, 5)
    expect(up.vector.y).toBeCloseTo(1, 5)
    expect(up.knobX).toBeCloseTo(0, 5)
    expect(up.knobY).toBeCloseTo(-JOYSTICK_MAX_RADIUS, 5)

    // Drag diagonally down-left far beyond maxRadius
    const diag = computeJoystick(120, 600, 20, 700)
    expect(diag.vector.magnitude).toBeCloseTo(1, 5)
    expect(Math.hypot(diag.vector.x, diag.vector.y)).toBeCloseTo(1, 5)
    expect(diag.vector.x).toBeCloseTo(-Math.SQRT1_2, 4)
    expect(diag.vector.y).toBeCloseTo(-Math.SQRT1_2, 4)
    expect(Math.hypot(diag.knobX, diag.knobY)).toBeCloseTo(JOYSTICK_MAX_RADIUS, 4)
  })

  it('converts joystick direction into camera-relative world XZ movement', () => {
    // Facing default north (cameraHeading = 0): forward -> -Z, right -> +X
    const fwd = joystickWorldMove(0, 1, 0)
    expect(fwd.dx).toBeCloseTo(0, 5)
    expect(fwd.dz).toBeCloseTo(-1, 5)
    expect(fwd.speed).toBeCloseTo(1, 5)
    expect(fwd.heading).toBeCloseTo(0, 5)

    const right = joystickWorldMove(1, 0, 0)
    expect(right.dx).toBeCloseTo(1, 5)
    expect(right.dz).toBeCloseTo(0, 5)

    // Rotated 90° (cameraHeading = PI/2): forward -> -X, right -> -Z
    const rotated = joystickWorldMove(0, 1, Math.PI / 2)
    expect(rotated.dx).toBeCloseTo(-1, 5)
    expect(rotated.dz).toBeCloseTo(0, 5)
    expect(rotated.heading).toBeCloseTo(Math.PI / 2, 5)
  })

  it('separates joystick touch zone (lower half / left side) from camera orbit zone (upper right)', () => {
    const mobile = { left: 0, top: 0, width: 375, height: 700 }
    // Lower-left & lower-right thumbs -> joystick
    expect(isJoystickZone(80, 520, mobile)).toBe(true)
    expect(isJoystickZone(300, 560, mobile)).toBe(true)
    // Mid-left -> joystick
    expect(isJoystickZone(90, 220, mobile)).toBe(true)
    // Upper-right -> camera orbit (not joystick)
    expect(isJoystickZone(260, 180, mobile)).toBe(false)
    expect(isJoystickZone(340, 310, mobile)).toBe(false)
  })
})
