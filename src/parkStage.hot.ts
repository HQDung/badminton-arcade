// Per-frame motion of the six plants in the park. No allocation in functions
// (docs/HOT-PATH.md).
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { ParkPlantId } from './friends'

export type PlantRig = {
  id: ParkPlantId
  root: TransformNode
  /** The fruit with its face, and the eyes alone, which close. */
  head: TransformNode
  eyes: TransformNode
  /** Height of the eyes in the head: where they close to. */
  eyeLine: number
  x: number; z: number; rx: number; rz: number
  /** The way it looks when nobody is there. */
  home: number
  /** How far round the melon has been turned. */
  spun: number
  awake: number
}
export type ParkPlay = { rig: PlantRig | null; act: 'shake' | 'water' | 'please'; time: number; long: number }

const ease = (t: number) => t * t * (3 - 2 * t)

/** From the edge of a bed to somebody standing by it; negative inside. */
export function toBed(rig: PlantRig, x: number, z: number): number {
  const dx = x - rig.x, dz = z - rig.z, far = Math.hypot(dx, dz)
  if (far < 0.001) return -rig.rx
  return far - far / Math.hypot(dx / rig.rx, dz / rig.rz)
}

export function stepPlant(rig: PlantRig, dt: number, time: number, near: boolean, x: number, z: number, play: ParkPlay): void {
  const mine = play.rig === rig, t = mine ? Math.min(1, play.time / play.long) : 0
  rig.awake += ((near ? 1 : 0) - rig.awake) * (1 - Math.exp(-dt * 7))
  const to = (near ? Math.atan2(x - rig.x, z - rig.z) : rig.home) + rig.spun
  const turn = Math.atan2(Math.sin(to - rig.root.rotation.y), Math.cos(to - rig.root.rotation.y))
  rig.root.rotation.y += turn * (1 - Math.exp(-dt * 5))
  const open = 0.12 + 0.88 * rig.awake
  rig.eyes.scaling.y = open
  rig.eyes.position.y = rig.eyeLine * (1 - open)
  let roll = Math.sin(time * 1.6 + rig.x) * 0.03, nod = 0, wide = 1, up = 0
  if (mine && play.act === 'shake') roll += Math.sin(play.time * 26) * 0.22 * (1 - t)
  if (mine && play.act === 'water') { up = Math.sin(t * Math.PI * 3) * 0.04; wide = 1 + Math.sin(t * Math.PI) * 0.08 }
  if (mine && play.act === 'please') {
    if (rig.id === 'duaHau') rig.root.rotation.y += dt / play.long * Math.PI
    else if (rig.id === 'ot') { roll += Math.sin(play.time * 7) * 0.16; nod = -0.12 }
    else if (rig.id === 'chomChom') { roll += Math.sin(t * Math.PI * 2) * 0.16; wide = 1 + Math.sin(t * Math.PI) * 0.07 }
    else up = Math.sin(t * Math.PI) * 0.08
  }
  rig.head.rotation.z = roll
  rig.head.rotation.x = nod
  rig.head.scaling.x = rig.head.scaling.z = wide
  rig.head.scaling.y = 2 - wide
  rig.head.position.y = rig.head.metadata + up
}

/** The can at the visitor's right hand, or tipped over a plant. */
export function carryCan(can: TransformNode, dt: number, x: number, z: number, heading: number, play: ParkPlay): void {
  const at = can.position, k = 1 - Math.exp(-dt * 9)
  if (play.rig && play.act === 'water') {
    const t = Math.min(1, play.time / play.long), tip = ease(Math.min(1, t * 4)) * (1 - ease(Math.max(0, t * 4 - 3)))
    const dx = x - play.rig.x, dz = z - play.rig.z, far = Math.hypot(dx, dz) || 1
    at.x += (play.rig.x + dx / far * 1.35 - at.x) * k
    at.z += (play.rig.z + dz / far * 1.35 - at.z) * k
    at.y += (2.35 - at.y) * k
    can.rotation.y = Math.atan2(-dx, -dz)
    can.rotation.x = tip * 0.75
    return
  }
  at.x += (x + Math.cos(heading) * 0.5 - at.x) * k
  at.z += (z - Math.sin(heading) * 0.5 - at.z) * k
  at.y += (0.62 - at.y) * k
  can.rotation.x = 0
  can.rotation.y = heading + Math.PI
}

/** Drops fall from the spout, round and round. */
export function rain(drops: readonly TransformNode[], can: TransformNode, play: ParkPlay): void {
  const on = play.rig !== null && play.act === 'water' && play.time > 0.25 && play.time < play.long - 0.2
  const sin = Math.sin(can.rotation.y), cos = Math.cos(can.rotation.y)
  for (let i = 0; i < drops.length; i++) {
    const drop = drops[i]
    if (drop.isEnabled(false) !== on) drop.setEnabled(on)
    if (!on) continue
    const t = (play.time * 2.2 + i / drops.length) % 1, out = 0.62 + t * 0.35, side = ((i * 7) % 5 - 2) * 0.05
    drop.position.x = can.position.x + sin * out + cos * side
    drop.position.y = can.position.y - 0.1 - t * t * 1.3
    drop.position.z = can.position.z + cos * out - sin * side
  }
}

/** Fills the ring round a plant that wants company. */
export function fillRing(dots: readonly TransformNode[], rig: PlantRig, share: number, on: boolean): void {
  for (let i = 0; i < dots.length; i++) {
    const dot = dots[i], show = on && i / dots.length < share
    if (dot.isEnabled(false) !== show) dot.setEnabled(show)
    if (!show) continue
    const a = i / dots.length * Math.PI * 2
    dot.position.x = rig.x + Math.sin(a) * (rig.rx + 0.45)
    dot.position.y = 0.16
    dot.position.z = rig.z + Math.cos(a) * (rig.rz + 0.45)
  }
}

/** Bin's kite comes down beside the chilli and fans it. */
export function fan(kite: TransformNode, rig: PlantRig, time: number, long: number): void {
  const t = Math.min(1, time / long), low = ease(Math.min(1, t * 3)) * (1 - ease(Math.max(0, t * 3 - 2)))
  kite.position.x = rig.x - 1.4 + Math.sin(time * 5) * 0.5
  kite.position.y = 9 - low * 6.5
  kite.position.z = rig.z - 0.6
  // Its face to whoever stands there, not its edge.
  kite.rotation.y = rig.root.rotation.y
  kite.rotation.z = 0.35 + Math.sin(time * 5) * 0.4
  kite.rotation.x = -0.2 + Math.sin(time * 10) * 0.12
}
