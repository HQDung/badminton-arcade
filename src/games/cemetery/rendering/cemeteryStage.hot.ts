// Per-frame motion of the cemetery's ghosts and of the light over the island.
// Everything here mutates pre-built nodes and records in place: no allocation
// inside functions (see docs/HOT-PATH.md).
import type { Color3 } from '@babylonjs/core/Maths/math.color'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { APPEAR, poseGhost, restPose, restVisitor, type GhostPose, type VisitorPose } from '../gameplay/cemeteryGhosts.hot'

export type GhostRig = {
  // Place in the cast.
  kind: number
  prank: number
  root: TransformNode
  // Everything but the disguise, so it can vanish as one.
  self: TransformNode
  body: TransformNode
  arms: TransformNode
  head: TransformNode
  lid: TransformNode
  eyes: TransformNode
  smile: TransformNode
  mouth: TransformNode
  mouthtop: TransformNode
  tongue: TransformNode
  disguise: TransformNode
  // Height the head rests at: what stretches when it rises.
  neck: number
  lamp: Color3
  lampBase: Color3
  pose: GhostPose
  visitor: VisitorPose
}

export type Trail = { x: Float32Array; z: Float32Array; head: number; count: number }
export const trailStep = 0.2

export function recordTrail(trail: Trail, x: number, z: number): void {
  const n = trail.x.length
  const dx = x - trail.x[trail.head]
  const dz = z - trail.z[trail.head]
  const moved = dx * dx + dz * dz
  // A jump (a trip across town) starts the trail over.
  if (moved > 4 || !trail.count) trail.count = 0
  else if (moved < trailStep * trailStep) return
  trail.head = (trail.head + 1) % n
  trail.x[trail.head] = x
  trail.z[trail.head] = z
  if (trail.count < n) trail.count++
}

function turnTo(from: number, to: number, k: number): number {
  return from + Math.atan2(Math.sin(to - from), Math.cos(to - from)) * k
}

function show(node: TransformNode, on: boolean): void {
  if (node.isEnabled(false) !== on) node.setEnabled(on)
}

// Writes the pose onto the rig's parts. The root's place is the caller's.
export function dressGhost(rig: GhostRig): void {
  const p = rig.pose
  const hidden = p.disguise > 0.5
  show(rig.self, !hidden)
  show(rig.disguise, hidden)
  rig.root.scaling.setAll(p.scale)
  rig.root.rotation.z = 0
  // The neck runs from the feet to the head's hinge, however far that goes.
  const dy = p.headY - 0.62
  const up = rig.neck + dy
  const long = Math.sqrt(up * up + p.headZ * p.headZ + p.headX * p.headX)
  const stretch = long / rig.neck
  const thin = stretch > 1 ? 1 / Math.sqrt(stretch) : 1
  rig.body.scaling.set(thin, stretch, thin)
  rig.body.rotation.x = Math.atan2(p.headZ, up)
  rig.body.rotation.z = -Math.atan2(p.headX, up)
  rig.head.position.set(p.headX, up, p.headZ)
  rig.head.rotation.set(p.tip, p.headYaw, 0)
  rig.lid.rotation.x = -p.open
  const gaping = p.open > 0.04
  show(rig.mouth, gaping)
  show(rig.mouthtop, gaping)
  show(rig.smile, !gaping)
  rig.eyes.scaling.y = p.eyes
  rig.arms.rotation.x = -p.armRaise * 1.25 + p.arms * 0.3
  show(rig.tongue, p.tongue > 0.02)
  rig.tongue.scaling.z = Math.max(0.001, p.tongue)
  rig.tongue.rotation.x = 0.25 - p.tongue * 0.1
  const glow = 0.08 + p.lamp * 0.92
  rig.lamp.copyFromFloats(rig.lampBase.r * glow, rig.lampBase.g * glow, rig.lampBase.b * glow)
}

// The visiting ghost: trails after the visitor, then plays its trick on them.
export function moveVisit(rig: GhostRig, visitor: VisitorPose, t: number, now: number, dt: number,
  x: number, z: number, heading: number, snap: boolean): void {
  const p = rig.pose
  poseGhost(p, rig.visitor, rig.kind, rig.prank, t, now, 0)
  visitor.x = rig.visitor.x
  visitor.y = rig.visitor.y
  visitor.roll = rig.visitor.roll
  visitor.spin = rig.visitor.spin
  const sin = Math.sin(heading)
  const cos = Math.cos(heading)
  const goalX = x + p.lx * cos + p.lz * sin
  const goalZ = z - p.lx * sin + p.lz * cos
  const root = rig.root.position
  // A lamp post stands quite still until it decides not to be one.
  const still = rig.kind === 5 && t < APPEAR
  const k = snap ? 1 : still ? 0 : 1 - Math.exp(-dt * 3.2)
  const chaseX = root.x + (goalX - root.x) * k
  const chaseZ = root.z + (goalZ - root.z) * k
  root.x = chaseX + (goalX - chaseX) * p.pull
  root.z = chaseZ + (goalZ - chaseZ) * p.pull
  root.y = p.ly
  const look = Math.atan2(x - root.x, z - root.z)
  rig.root.rotation.y = turnTo(snap ? look : turnTo(rig.root.rotation.y, look, Math.min(1, dt * 6)), heading + p.yaw, p.pull)
  dressGhost(rig)
}

// Every ghost in a line behind the visitor, along the way they came.
export function moveParade(rig: GhostRig, visitor: VisitorPose, place: number, t: number, left: number, now: number,
  trail: Trail, x: number, z: number, heading: number): void {
  const p = rig.pose
  restPose(p, now, place)
  restVisitor(visitor)
  const grow = Math.min(1, Math.max(0, (t - place * 0.25) * 2.5)) * Math.min(1, left)
  p.scale = Math.max(0.001, rig.kind === 1 ? grow * 0.56 : grow)
  const back = 1.7 + place * 1.3
  const step = Math.round(back / trailStep)
  let px = x - Math.sin(heading) * back
  let pz = z - Math.cos(heading) * back
  if (step < trail.count) {
    const i = (trail.head - step + trail.x.length) % trail.x.length
    px = trail.x[i]
    pz = trail.z[i]
  }
  const root = rig.root.position
  root.x = px
  root.z = pz
  root.y = p.ly + Math.abs(Math.sin(now * 5 + place)) * 0.12
  const ahead = step > 4 && step < trail.count ? (trail.head - step + 4 + trail.x.length) % trail.x.length : -1
  rig.root.rotation.y = ahead < 0 ? Math.atan2(x - px, z - pz) : Math.atan2(trail.x[ahead] - px, trail.z[ahead] - pz)
  dressGhost(rig)
}

// The island sinks into blue dusk as the visitor steps in: less daylight on its
// blocks and a little moonlight of their own.
export function lightIsland(diffuse: Color3, emissive: Color3, gloom: number): void {
  diffuse.copyFromFloats(0.82 - gloom * 0.3, 0.84 - gloom * 0.24, 0.92 - gloom * 0.12)
  emissive.copyFromFloats(0.015 + gloom * 0.035, 0.02 + gloom * 0.045, 0.04 + gloom * 0.085)
}
