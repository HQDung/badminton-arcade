// Per-frame motion of the cemetery's six places. Everything here mutates
// existing meshes in place: no allocation inside functions (see docs/HOT-PATH.md).
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'

// The cloth over the mirror is nine strips hung from one rod: lifting it
// shortens every strip from below, with a small sway of their own.
export function poseCloth(strips: AbstractMesh[], top: number, length: number, lift: number, t: number): void {
  for (let i = 0; i < strips.length; i++) {
    const long = length * (1 - lift * 0.8) + Math.sin(i * 1.9 + t * 0.7) * 0.03
    strips[i].scaling.y = long
    strips[i].position.y = top - long / 2
  }
}

// The lantern leaves the step, settles on the sea and is carried out.
export function poseDrift(node: TransformNode, fromX: number, fromY: number, fromZ: number, seaY: number, k: number, t: number): void {
  const fall = Math.min(1, k * 3)
  node.position.x = fromX + k * 9
  node.position.y = fromY + (seaY - fromY) * fall + Math.sin(t * 1.4) * 0.05 * fall
  node.position.z = fromZ + Math.sin(k * 3) * 1.2
  node.rotation.y = t * 0.25 * fall
}

// A hand comes up, holds, and goes back under within `span` seconds.
export function poseHand(node: TransformNode, seaY: number, height: number, age: number, span: number): void {
  const k = Math.sin(Math.min(1, Math.max(0, age / span)) * Math.PI)
  node.position.y = seaY - height + height * Math.min(1, k * 1.5)
  node.rotation.z = Math.sin(age * 5) * 0.06
}

export function poseSwing(node: TransformNode, t: number, phase: number, amount: number): void {
  node.rotation.z = Math.sin(t * 1.5 + phase) * amount
  node.rotation.x = Math.sin(t * 1.1 + phase * 2) * amount * 0.5
}

export function poseSmoke(puffs: AbstractMesh[], x: number, y: number, z: number, t: number, shown: boolean): void {
  for (let i = 0; i < puffs.length; i++) {
    const rise = (t * 0.22 + i / puffs.length) % 1
    const puff = puffs[i]
    puff.setEnabled(shown)
    puff.position.set(x + Math.sin(t * 1.3 + i * 2.1) * 0.05 * rise, y + rise * 0.9, z)
    puff.scaling.setAll(0.4 + rise)
    puff.visibility = (1 - rise) * 0.34
  }
}

// A small white glint blinks on one touchable thing at a time.
export function poseGlint(mesh: AbstractMesh, t: number): void {
  const beat = (t * 0.55) % 1
  const k = beat < 0.45 ? Math.sin((beat / 0.45) * Math.PI) : 0
  mesh.scaling.setAll(0.3 + k * 0.7)
  mesh.visibility = k * 0.9
}

export function turnToward(node: TransformNode, target: number, dt: number): void {
  node.rotation.y += (target - node.rotation.y) * Math.min(1, dt * 5)
}
