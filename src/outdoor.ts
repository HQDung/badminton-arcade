import { writeButterflyPose, writeVisitorPose, type VisitorPath, type VisitorPose } from './outdoor.hot'
export type { VisitorPath, VisitorPose } from './outdoor.hot'

export function visitorStateAt(nowMs: number, path: VisitorPath, index: number, animate = true): VisitorPose {
  const out = { x: 0, z: 0, heading: 0, moving: false, waiting: false, bounceY: 0, stride: 0 }
  writeVisitorPose(out, nowMs, path, index, animate)
  return out
}

export function butterflyOffset(seed: number, nowMs: number) {
  const out = { dx: 0, dy: 0, dz: 0, yaw: 0, flap: 0 }
  writeButterflyPose(out, seed, nowMs)
  return out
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

export function formatGateRecord(bestStreak: number) {
  const clean = Math.max(0, Math.floor(bestStreak))
  return clean > 0 ? `BEST STREAK ×${clean}` : 'BEST STREAK · NONE YET'
}

export const juiceSipDurationMs = 1100

export function juiceSipProgress(startedAt: number | undefined, nowMs: number) {
  if (startedAt === undefined || nowMs < startedAt) return { active: false, progress: 0, cupLift: 0 }
  const elapsed = nowMs - startedAt
  if (elapsed >= juiceSipDurationMs) return { active: false, progress: 1, cupLift: 0 }
  const progress = elapsed / juiceSipDurationMs
  // Quick lift to mouth, brief sip hold, smooth lower — never blocks player movement.
  return { active: true, progress, cupLift: juiceCupLift(progress) }
}

export function juiceCupLift(progress: number) {
  return progress < 0.25 ? progress / 0.25
    : progress < 0.72 ? 1 + Math.sin((progress - 0.25) * Math.PI * 6) * 0.08
      : (1 - progress) / 0.28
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
