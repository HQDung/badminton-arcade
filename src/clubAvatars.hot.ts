import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { ClubPlayerSnapshot } from './multiplayer/clubProtocol'
import { juiceCupLift, juiceSipDurationMs } from './outdoor'
import { downFor, type Guard } from './games/zombie-door/gameplay/guard'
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

/** Somebody who guards the same house, drawn as in the park but walked by the fight. */
export type CrewAvatar = ClubAvatar & { who: number; act: (swing: number, carries: boolean) => void; /** The skill of their skin, and when they struck last. */ cast: () => void; struck: number }

/** Where the others of a room are now, before `stepClubAvatars` walks them there. */
export function stepCrew(crew: CrewAvatar[], g: Guard) {
  for (let i = 0; i < crew.length; i++) {
    const a = crew[i], me = g.people[a.who], t = a.target
    if (!me) continue
    if (a.root.isEnabled(false) === me.gone) a.root.setEnabled(!me.gone)
    t.moving = Math.abs(me.x - t.x) + Math.abs(me.z - t.z) > 0.004
    t.x = me.x
    t.z = me.z
    t.yaw = me.yaw
    const own = !!me.hero.beam || !!me.hero.gun, late = me.hero.gun ? 0.16 : 0.6
    if (own) {
      if (me.swing < late && me.swing < a.struck - (me.hero.gun ? 0.3 : 0.6)) a.cast()
      a.struck = me.swing
    }
    a.act(!own && me.swing < 0.36 ? me.swing / 0.36 : -1, me.carrying !== null)
    // Over backwards, until they get up.
    a.root.rotation.x = me.down > 0 ? Math.min(1, (downFor - me.down) * 4) * Math.PI / 2 : 0
  }
}
