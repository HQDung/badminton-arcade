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

export function visitorStateAt(nowMs: number, path: VisitorPath, index: number, animate = true): VisitorPose {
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
  return {
    x: x + portion * dx,
    z: z + portion * dz,
    heading,
    moving: animate && !waiting,
    waiting,
    bounceY,
    stride,
  }
}

export function lanternGlowLevel(nightFactor: number) {
  if (nightFactor <= 0.15) return 0
  return Math.min(1, (nightFactor - 0.15) / 0.6)
}

export function sailboatX(baseX: number, speed: number, nowMs: number, halfSpan = 42) {
  const span = halfSpan * 2
  const shifted = ((baseX + halfSpan + (nowMs / 1000) * speed) % span + span) % span
  return shifted - halfSpan
}

export function butterflyOffset(seed: number, nowMs: number) {
  const t = nowMs * 0.0022 + seed * 1.7
  return {
    dx: Math.sin(t) * 0.55,
    dy: 0.48 + Math.sin(t * 2.3) * 0.16,
    dz: Math.cos(t * 0.85) * 0.48,
    yaw: Math.atan2(Math.cos(t) * 0.55, -Math.sin(t * 0.85) * 0.48 * 0.85),
    flap: Math.sin(nowMs * 0.028 + seed) * 0.65,
  }
}

export function formatGateRecord(bestStreak: number) {
  const clean = Math.max(0, Math.floor(bestStreak))
  return clean > 0 ? `KỶ LỤC CHUỖI ×${clean}` : 'KỶ LỤC CHUỖI · CHƯA CÓ'
}

export const juiceSipDurationMs = 1100

export function juiceSipProgress(startedAt: number | undefined, nowMs: number) {
  if (startedAt === undefined || nowMs < startedAt) return { active: false, progress: 0, cupLift: 0 }
  const elapsed = nowMs - startedAt
  if (elapsed >= juiceSipDurationMs) return { active: false, progress: 1, cupLift: 0 }
  const progress = elapsed / juiceSipDurationMs
  // Quick lift to mouth, brief sip hold, smooth lower — never blocks player movement.
  const cupLift = progress < 0.25 ? progress / 0.25
    : progress < 0.72 ? 1 + Math.sin((progress - 0.25) * Math.PI * 6) * 0.08
      : (1 - progress) / 0.28
  return { active: true, progress, cupLift }
}

export const lobbyIntroDurationMs = 1150

export function lobbyIntroState(startedAt: number | undefined, nowMs: number, skipped: boolean, reducedMotion: boolean) {
  if (startedAt === undefined || skipped || reducedMotion) {
    return { active: false, progress: 1, eased: 1 }
  }
  const elapsed = Math.max(0, nowMs - startedAt)
  if (elapsed >= lobbyIntroDurationMs) {
    return { active: false, progress: 1, eased: 1 }
  }
  const progress = elapsed / lobbyIntroDurationMs
  const inv = 1 - progress
  const eased = 1 - inv * inv * inv
  return { active: true, progress, eased }
}

export function birdOffset(seed: number, nowMs: number) {
  const angle = nowMs * 0.00042 + seed * 1.25
  const rx = 18 + (seed % 3) * 5
  const rz = 14 + (seed % 2) * 6
  const x = Math.cos(angle) * rx
  const z = 14 + Math.sin(angle) * rz
  const y = 13.5 + (seed % 3) * 1.6 + Math.sin(nowMs * 0.002 + seed) * 0.6
  const yaw = Math.atan2(-Math.sin(angle) * rx, Math.cos(angle) * rz)
  const flap = Math.sin(nowMs * 0.015 + seed * 2.1) * 0.45
  return { x, y, z, yaw, flap }
}
