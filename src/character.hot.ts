import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { TunRig } from './tunModel'

// A short close, hold and reopen. Stagger visitors so they never blink in unison.
export function eyeOpening(seconds: number, seed: number) {
  const phase = (seconds + seed * 1.37) % (4.1 + seed * 0.23)
  return 0.1 + 0.9 * Math.min(1, Math.max(0, (Math.abs(phase - 2.6) - 0.035) / 0.065))
}

export function poseWalker(shoulders: TransformNode, head: TransformNode | undefined, tun: TunRig | undefined,
  seconds: number, moving: boolean, still: boolean) {
  const idle = !moving && !still
  const breath = idle ? Math.sin(seconds * 2.15) : 0
  // The racket socket follows the shoulders. Keep the pelvis and both shoes planted.
  shoulders.position.y = 0.06 + 0.012 * breath
  if (!moving) shoulders.rotation.set(breath * 0.013, 0, idle ? 0.022 * Math.sin(seconds * 1.23) : 0)
  if (head) {
    const glance = idle ? Math.sin(seconds * 0.87) : 0
    head.rotation.set(0.038 * breath, 0.3 * glance * glance * glance, -0.045 * glance)
  }
  if (tun) {
    const open = still ? 1 : eyeOpening(seconds, 0)
    for (let i = 0; i < tun.eyes.length; i++) {
      const eye = tun.eyes[i]
      eye.node.scaling.y = eye.height * open
    }
  }
}

export type DuckRig = {
  body: TransformNode
  neck: TransformNode
  eyes: TransformNode
  feet: TransformNode[]
  seed: number
}

export function poseDuck(rig: DuckRig, distance: number, moving: boolean, bounce: number, seconds: number, detail: boolean) {
  const phase = distance / 1.06 % 1
  const sway = moving ? Math.sin(phase * Math.PI * 2) : 0
  const glance = detail ? Math.sin(seconds * 1.42 + rig.seed) : 0
  rig.body.rotation.z = sway * 0.085
  rig.body.rotation.y = sway * 0.04
  rig.body.position.y = 0.73 + (moving ? 0.023 * Math.abs(sway) : bounce)
  rig.neck.rotation.set(-0.05 * Math.abs(sway), glance * (moving ? 0.13 : 0.31), 0.065 * glance)
  rig.eyes.scaling.y = detail ? eyeOpening(seconds, rig.seed) : 1
  for (let i = 0; i < 2; i++) {
    const p = (phase + i * 0.5) % 1
    const t = Math.max(0, p * 2 - 1)
    const z = p < 0.5 ? p - 0.25 : 0.25 - 0.5 * t * t * (3 - 2 * t)
    rig.feet[i].position.set(i ? 0.19 : -0.19, moving ? 0.11 * Math.sin(Math.PI * t) : bounce * 0.35,
      moving ? z * 1.06 : 0)
  }
}
