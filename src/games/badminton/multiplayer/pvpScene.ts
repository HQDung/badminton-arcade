import { copyFor, defaultLocale } from '../../../i18n.ts'
import type { NextShot, PlayerRole, Side } from '../../../multiplayer/protocol.ts'

export type PvpPoint = { x: number; y: number; z: number }

export const PVP_NEAR_Z = 4.45
export const PVP_FAR_Z = -PVP_NEAR_Z
export const PVP_CORNER_X = 2.25
export const PVP_CONTACT_Y = 1.55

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
  const incomingToHost = shot.targetPlayer === 'host'
  const toZ = incomingToHost ? PVP_NEAR_Z : PVP_FAR_Z
  const fromZ = shot.from?.z ?? (incomingToHost ? PVP_FAR_Z : PVP_NEAR_Z)
  const fromX = shot.from?.x ?? 0
  const fromY = shot.from?.y ?? PVP_CONTACT_Y
  const targetX = viewCornerX(shot.side, 'host')
  const progress = Math.min(1, t)
  let z = fromZ + (toZ - fromZ) * progress
  let x = fromX + (targetX - fromX) * progress
  // Preserve net clearance when a late return begins below the usual contact height.
  const arc = 2.65 + 2 * Math.max(0, PVP_CONTACT_Y - fromY)
  const y = t <= 1
    ? fromY + (PVP_CONTACT_Y - fromY) * t + arc * t * (1 - t)
    : Math.max(0.1, PVP_CONTACT_Y - (t - 1) * 8)

  if (localRole === 'guest') {
    x = -x
    z = -z
  }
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
  if (offset <= (shot.perfectWindowMs ?? 80)) return 'precise'
  if (offset <= shot.deadlineAt - shot.contactAt) return 'open'
  return 'closed'
}

export function pvpCountdownLabel(
  serverStartAt: number | null,
  serverNow: number,
  start: string = copyFor[defaultLocale].pvp.start,
): string | null {
  if (serverStartAt === null) return null
  const remaining = serverStartAt - serverNow
  if (remaining > 0) {
    return String(Math.min(5, Math.ceil(remaining / 1000)))
  }
  if (remaining > -700) {
    return start
  }
  return null
}
