import { concertStageLot } from './games/tuan-tour/layout'

export type RenderPacing = { fps: number; next: number }

/** Gate draws only. The simulation keeps receiving the engine's elapsed time. */
export function drawDue(pacing: RenderPacing, now: number, fps: number, wake: boolean): boolean {
  if (fps === 0) {
    pacing.fps = 0
    return true
  }
  const interval = 1000 / fps
  if (wake || fps !== pacing.fps || now - pacing.next >= interval) {
    pacing.fps = fps
    pacing.next = now + interval
    return true
  }
  // Keep the phase across refresh ticks (including targets that do not divide 90 Hz).
  if (now + 0.1 < pacing.next) return false
  pacing.next += interval
  return true
}

export function lobbyRenderFps(mobile: boolean, racing: boolean, outdoors: boolean, active: boolean, moving: boolean, idleMs = 0) {
  if (racing) return 60
  if (!outdoors || active) return 60
  if (moving) return mobile ? 30 : 60
  if (mobile) return idleMs >= 3000 ? 10 : 15
  return 20
}

// A distant, visible stage still animates, but only spectators on the platform need full-rate drawing.
export function concertNeedsFullRate(animated: boolean, x: number, z: number): boolean {
  return animated && x >= concertStageLot.x0 && x <= concertStageLot.x1 &&
    z >= concertStageLot.z0 && z <= concertStageLot.z1
}
