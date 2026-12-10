import type { NextShot, PlayerRole, Side } from './protocol.ts'

export type PvpPoint = { x: number; y: number; z: number }

export const PVP_NEAR_Z = 4.45
export const PVP_FAR_Z = -5.45
export const PVP_CORNER_X = 2.25

/**
 * Maps a server-canonical side ('left' | 'right') into the local viewer's
 * perspective. Both host and guest stand behind their own character at +Z,
 * so the guest's horizontal axis is mirrored relative to the host.
 */
export function viewSide(side: Side, localRole: PlayerRole): Side {
  if (localRole === 'host') return side
  return side === 'left' ? 'right' : 'left'
}

export function viewCornerX(side: Side, localRole: PlayerRole): number {
  return viewSide(side, localRole) === 'left' ? -PVP_CORNER_X : PVP_CORNER_X
}

export function pvpShuttlePoint(shot: NextShot, localRole: PlayerRole, serverNow: number): PvpPoint {
  const duration = Math.max(1, shot.contactAt - shot.launchedAt)
  const rawT = (serverNow - shot.launchedAt) / duration
  const t = Math.max(0, Math.min(1.15, rawT))
  const incomingToMe = shot.targetPlayer === localRole

  const fromZ = incomingToMe ? PVP_FAR_Z : PVP_NEAR_Z
  const toZ = incomingToMe ? PVP_NEAR_Z : PVP_FAR_Z
  const targetX = viewCornerX(shot.side, localRole)
  const fromX = 0

  const z = fromZ + (toZ - fromZ) * Math.min(1, t)
  const x = fromX + (targetX - fromX) * Math.min(1, t)
  const clampedT = Math.min(1, t)
  const arcHeight = 2.65
  const y = t <= 1
    ? Math.max(0.25, 1.55 + arcHeight * clampedT * (1 - clampedT))
    : Math.max(0.1, 1.55 - (t - 1) * 8)

  return { x, y, z }
}

export function pvpTimingCue(
  shot: NextShot | null,
  localRole: PlayerRole,
  serverNow: number,
): 'closed' | 'open' | 'precise' {
  if (!shot || shot.targetPlayer !== localRole) return 'closed'
  if (serverNow < shot.launchedAt) return 'closed'
  const offset = Math.abs(serverNow - shot.contactAt)
  if (offset <= 80) return 'precise'
  if (offset <= 270) return 'open'
  return 'closed'
}

export function pvpCountdownLabel(serverStartAt: number | null, serverNow: number): string | null {
  if (serverStartAt === null) return null
  const remaining = serverStartAt - serverNow
  if (remaining > 0) {
    return String(Math.min(5, Math.ceil(remaining / 1000)))
  }
  if (remaining > -700) {
    return 'START!'
  }
  return null
}
