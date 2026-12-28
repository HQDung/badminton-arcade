import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { ClubPlayerSnapshot } from './multiplayer/clubProtocol'
import { juiceCupLift, juiceSipDurationMs } from './outdoor'
import { walkSurfaceY } from './walkmap'

export type ClubAvatar = {
  root: TransformNode
  cup: TransformNode
  target: ClubPlayerSnapshot
  distance: number
  sipStart: number
  walk: (distance: number, moving: boolean) => void
  removeTag: () => void
  tickGoku?: (now: number) => boolean
}

export function stepClubAvatars(avatars: ClubAvatar[], dt: number, now: number) {
  const blend = 1 - Math.exp(-16 * dt)
  let changed = false
  for (let i = 0; i < avatars.length; i++) {
    const a = avatars[i]
    const p = a.root.position
    const t = a.target
    const dx = t.x - p.x
    const dz = t.z - p.z
    const gap = Math.hypot(dx, dz)
    const angle = t.yaw - a.root.rotation.y
    const turn = Math.atan2(Math.sin(angle), Math.cos(angle))
    if (gap || turn || t.moving) {
      const weight = gap < 0.001 || gap > 4 ? 1 : blend
      p.x = weight === 1 ? t.x : p.x + dx * weight
      p.z = weight === 1 ? t.z : p.z + dz * weight
      p.y = walkSurfaceY(p.x, p.z)
      a.root.rotation.y = Math.abs(turn) < 0.001 ? t.yaw : a.root.rotation.y + turn * blend
      a.distance += gap * weight
      a.walk(a.distance, t.moving || gap * (1 - weight) > 0.01)
      changed = true
    }
    if (a.sipStart >= 0) {
      const progress = (now - a.sipStart) / juiceSipDurationMs
      if (progress >= 1 || t.action === 'idle') {
        a.cup.setEnabled(false)
        a.sipStart = -1
      } else {
        const lift = juiceCupLift(Math.max(0, progress))
        a.cup.position.set(0.24 - lift * 0.14, 0.95 + lift * 0.44, -0.26 - lift * 0.06)
        a.cup.rotation.x = lift * 0.48
      }
      changed = true
    }
    if (a.tickGoku && a.tickGoku(now)) changed = true
  }
  return changed
}
