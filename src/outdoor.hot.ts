export type VisitorPath = {
  x: number
  z: number
  dx: number
  dz: number
  pace: number
  pause?: number
  faceHeading?: number
}

export type VisitorPose = {
  x: number
  z: number
  heading: number
  moving: boolean
  waiting: boolean
  bounceY: number
  stride: number
}

export function writeVisitorPose(out: VisitorPose, nowMs: number, path: VisitorPath, index: number, animate = true) {
  const { x, z, dx, dz, pace, pause = 0, faceHeading } = path
  const stride = nowMs * pace / 1000 + 2 * index
  const length = Math.max(0.001, Math.hypot(dx, dz))
  const returnAt = length + pause * pace
  const cycle = length + returnAt
  const phase = stride % cycle
  const returning = phase >= returnAt
  const waiting = animate && phase >= length && !returning
  const portion = animate ? Math.min(1, (returning ? cycle - phase : phase) / length) : 0.45
  const walkHeading = Math.atan2(-dx, -dz)
  const heading = waiting && faceHeading !== undefined
    ? faceHeading
    : walkHeading + (animate && returning ? Math.PI : 0)
  // Visitors paused in front of a stall bounce rhythmically instead of standing frozen.
  const bounceY = waiting && faceHeading !== undefined
    ? Math.abs(Math.sin(nowMs * 0.0085 + index * 1.4)) * 0.095
    : 0
  out.x = x + portion * dx
  out.z = z + portion * dz
  out.heading = heading
  out.moving = animate && !waiting
  out.waiting = waiting
  out.bounceY = bounceY
  out.stride = stride
}

export type ButterflyPose = { dx: number; dy: number; dz: number; yaw: number; flap: number }

export function writeButterflyPose(out: ButterflyPose, seed: number, nowMs: number) {
  const t = nowMs * 0.0022 + seed * 1.7
  out.dx = Math.sin(t) * 0.55
  out.dy = 0.48 + Math.sin(t * 2.3) * 0.16
  out.dz = Math.cos(t * 0.85) * 0.48
  out.yaw = Math.atan2(Math.cos(t) * 0.55, -Math.sin(t * 0.85) * 0.48 * 0.85)
  out.flap = Math.sin(nowMs * 0.028 + seed) * 0.65
}
