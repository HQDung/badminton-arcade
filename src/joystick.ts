// Pure logic for the floating 360° virtual thumbstick used in the lobby / walkway.

export const JOYSTICK_MAX_RADIUS = 48
export const JOYSTICK_DEADZONE = 0.14

export type JoystickZoneRect = {
  left: number
  top: number
  width: number
  height: number
}

export type JoystickVector = {
  x: number
  y: number
  magnitude: number
  active: boolean
}

export type JoystickSample = {
  vector: JoystickVector
  knobX: number
  knobY: number
}

export type WorldMove = {
  dx: number
  dz: number
  speed: number
  heading: number
}

// Lower half (for both left- and right-handed one-hand play) or left side triggers the floating joystick;
// upper-right region stays dedicated to camera orbit drag without conflict.
export function isJoystickZone(clientX: number, clientY: number, rect: JoystickZoneRect): boolean {
  if (rect.width <= 0 || rect.height <= 0) return false
  const nx = (clientX - rect.left) / rect.width
  const ny = (clientY - rect.top) / rect.height
  return ny >= 0.5 || nx < 0.45
}

// Computes clamped knob offset (px) and normalized 360° movement vector with smooth deadzone remapping.
export function computeJoystick(
  originX: number,
  originY: number,
  currentX: number,
  currentY: number,
  maxRadius = JOYSTICK_MAX_RADIUS,
  deadzone = JOYSTICK_DEADZONE,
): JoystickSample {
  const rawDx = currentX - originX
  const rawDy = currentY - originY
  const dist = Math.hypot(rawDx, rawDy)
  if (dist <= 0 || maxRadius <= 0) {
    return {
      vector: { x: 0, y: 0, magnitude: 0, active: false },
      knobX: 0,
      knobY: 0,
    }
  }
  const clampedDist = Math.min(dist, maxRadius)
  const scale = clampedDist / dist
  const knobX = rawDx * scale
  const knobY = rawDy * scale
  const norm = clampedDist / maxRadius
  if (norm <= deadzone) {
    return {
      vector: { x: 0, y: 0, magnitude: 0, active: false },
      knobX,
      knobY,
    }
  }
  const denom = Math.max(1e-6, 1 - deadzone)
  const magnitude = Math.min(1, (norm - deadzone) / denom)
  const ux = rawDx / dist
  // Screen Y increases downward; joystick +y means forward (up on screen).
  const uy = -rawDy / dist
  return {
    vector: {
      x: ux * magnitude,
      y: uy * magnitude,
      magnitude,
      active: true,
    },
    knobX,
    knobY,
  }
}

// Converts joystick (x: right, y: forward) into camera-relative world XZ movement and character heading.
export function joystickWorldMove(inputX: number, inputY: number, cameraHeading: number): WorldMove {
  const rawSpeed = Math.hypot(inputX, inputY)
  if (rawSpeed <= 1e-6) {
    return { dx: 0, dz: 0, speed: 0, heading: cameraHeading }
  }
  const speed = Math.min(1, rawSpeed)
  const ux = inputX / rawSpeed
  const uy = inputY / rawSpeed
  const sin = Math.sin(cameraHeading)
  const cos = Math.cos(cameraHeading)
  const dx = ux * cos - uy * sin
  const dz = -ux * sin - uy * cos
  return {
    dx,
    dz,
    speed,
    heading: Math.atan2(-dx, -dz),
  }
}
