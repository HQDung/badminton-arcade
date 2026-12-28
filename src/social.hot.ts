import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { makeAthlete } from './athlete'
import type { Gesture, Pose } from './skyline'
export type Actor = {
  root: TransformNode
  body: ReturnType<typeof makeAthlete>
  action: Gesture | null
  since: number
  seq: number
}
export function jumpGestureHeight(t: number) {
  return t >= 0.65 ? 0 : 0.9 * Math.sin((Math.PI * t) / 0.65)
}

export function animate(actor: Actor, now: number, moving: boolean, remote: Pose | null, dt: number) {
  const root = actor.root
  if (remote) {
    const k = Math.min(1, dt * 13)
    moving = Math.hypot(remote.x - root.position.x, remote.z - root.position.z) > 0.04
    root.position.x += (remote.x - root.position.x) * k
    root.position.z += (remote.z - root.position.z) * k
    root.position.y = remote.y
    root.rotation.y = remote.yaw
    actor.body.walk(now * 0.003, moving)
  }
  const t = Math.max(0, (now - actor.since) / 1000),
    a = actor.action
  if (!a) return false
  const loop = a === 'Dance' || a === 'Push-up'
  if ((loop && moving) || (!loop && t >= (a === 'Middle finger' ? 1.3 : a === 'Spin' ? 0.8 : 0.65))) {
    root.rotation.set(0, remote?.yaw ?? 0, 0)
    root.position.y = remote?.y ?? 0
    actor.action = null
    actor.body.walk(0, false)
    return true
  }
  actor.body.walk(t, a === 'Dance', 0, a, t)
  if (a === 'Jump') root.position.y = (remote?.y ?? 0) + jumpGestureHeight(t)
  if (a === 'Spin') root.rotation.y = (remote?.yaw ?? 0) + (Math.PI * 2 * t) / 0.8
  if (a === 'Dance') {
    root.rotation.z = 0.19 * Math.sin(t * 9)
    root.position.y = (remote?.y ?? 0) + 0.14 * Math.abs(Math.sin(t * 9))
  }
  if (a === 'Push-up') {
    root.rotation.x = -1.46 + 0.09 * Math.sin(t * 6)
    root.position.y = (remote?.y ?? 0) + 0.21
  }
  if (a === 'Punch' || a === 'Slap') root.rotation.z = (a === 'Slap' ? -0.32 : 0.21) * Math.sin(t * 4.8)
  if (a === 'Middle finger') root.rotation.x = 0.14
  return true
}
export function reactNpc(node: TransformNode, action: Gesture, t: number) {
  const wave = t < 1.6 ? Math.sin((Math.PI * t) / 1.6) : 0
  node.rotation.z = wave * (action === 'Dance' ? 0.27 * Math.sin(t * 10) : action === 'Slap' ? -0.45 : 0.08)
  node.rotation.x =
    wave * (action === 'Punch' || action === 'Jump' ? -0.32 : action === 'Push-up' ? 0.25 * Math.sin(t * 9) : 0.16)
  return t < 1.6
}
