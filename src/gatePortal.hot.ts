// The gate as an open way: one step up to it, the arch shows the world beyond, seen as if both
// lay on either side of it, while everything round the arch stays this world. As soon as one
// has stepped through, the old world round the arch melts into the new one. Runs every
// frame, so nothing here may allocate; gatePortal.ts sets it up.
import type { FreeCamera } from '@babylonjs/core/Cameras/freeCamera'
import type { RenderTargetTexture } from '@babylonjs/core/Materials/Textures/renderTargetTexture'
import { Frustum } from '@babylonjs/core/Maths/math.frustum'
import { Plane } from '@babylonjs/core/Maths/math.plane'
import { Matrix, Vector3 } from '@babylonjs/core/Maths/math.vector'
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { Scene } from '@babylonjs/core/scene'
import { farGate } from './gateLayout'
import { onOtherSide, otherGate } from './otherSide'

/** 0 is the city, 1 the other side. The city's gate looks toward +z, the other toward -z. */
const gates = [farGate, otherGate] as const
const fronts = [1, -1] as const
const archWide = 1.9
const archHigh = 5.4
const washing = 4
/** How fast the old world round the arch melts away: quickly, for until then two worlds are drawn in every frame. */
const melting = 3.5

/** `shown` is the world round the arch, `open` how much of the other one shows in it. After a
 *  step through (`crossed`) the old world lags behind the walker while the new one comes in over
 *  all of it (`melt`, 0 to 1); `wash` fades an old one out that is not looked at through the arch. */
export type PortalState = { shown: 0 | 1; open: number; wash: number; melt: number; crossed: boolean; lag: boolean }
type At = { x: number; y: number; z: number }

/** How far the way is open for a walker so far in front of the arch and so far to its side. */
export function openness(ahead: number, aside: number): number {
  const past = Math.max(0, aside - 1.3), d = Math.sqrt(ahead * ahead + past * past), k = Math.max(0, Math.min(1, (2.7 - d) / 1.5))
  return k * k * (3 - 2 * k)
}

/** Close enough to the gate on either side for its arch to open soon. */
export function nearGate(at: At): boolean {
  const { x, z } = gates[onOtherSide(at.x) ? 1 : 0]
  return Math.abs(at.x - x) < 8 && Math.abs(at.z - z) < 8
}

/** Whether the line between two points on either side of the plane z = 0 passes through the arch about x = 0. */
export function seenThrough(ax: number, ay: number, az: number, bx: number, by: number, bz: number, floor: number): boolean {
  const t = az / (az - bz), x = ax + (bx - ax) * t, y = ay + (by - ay) * t - floor
  return Math.abs(x) < archWide && y > 0 && y < archHigh
}

/** One frame: which world is shown, and how much of the other. */
export function stepPortal(s: PortalState, eye: At, me: At, dt: number): void {
  const here = onOtherSide(me.x) ? 1 : 0, { x, z } = gates[here], front = fronts[here]
  const eyeAhead = (eye.z - z) * front, ahead = (me.z - z) * front
  s.wash = Math.max(0, s.wash - dt * washing)
  if (s.lag) s.melt = Math.min(1, s.melt + dt * melting)
  if (s.crossed) {
    s.crossed = false
    s.melt = 0
    // Whoever walks toward the eye is through before it could follow.
    if (eyeAhead < 0) s.lag = true
    else s.wash = 1
  } else if (here !== s.shown && !s.lag) s.wash = 0
  if (s.lag && (eyeAhead >= 0 || s.melt >= 1)) s.lag = false
  else if (s.lag && !seenThrough(eye.x - x, eye.y, eyeAhead, me.x - x, me.y + 1, ahead, 0)) {
    s.lag = false
    s.wash = 1 - s.melt
  }
  if (!s.lag) s.melt = 0
  s.shown = s.lag ? here ? 0 : 1 : here
  s.open = s.lag ? 1 : eyeAhead > 0.02 ? openness(ahead, Math.abs(me.x - x)) : 0
}

/** Moves the near plane of a perspective picture onto the plane z = `at`, keeping what lies toward `side`. */
export function nearPlaneAt(projection: Matrix, view: Matrix, eye: At, at: number, side: number): void {
  const v = view.m
  scratch.copyFrom(projection)
  const m = scratch.m
  // The plane as the eye sees it, looking down -z.
  const a = v[8] * side, b = v[9] * side, c = v[10] * side, d = (eye.z - at) * side
  const qx = (Math.sign(a) + m[8]) / m[0], qy = (Math.sign(b) + m[9]) / m[5], qw = (1 + m[10]) / m[14], k = 2 / (a * qx + b * qy - c + d * qw)
  scratch.setRowFromFloats(0, m[0], m[1], a * k, m[3])
  scratch.setRowFromFloats(1, m[4], m[5], b * k, m[7])
  scratch.setRowFromFloats(2, m[8], m[9], c * k + 1, m[11])
  scratch.setRowFromFloats(3, m[12], m[13], d * k, m[15])
  projection.copyFrom(scratch)
}
const scratch = new Matrix()

export type Portal = {
  state: PortalState
  scene: Scene
  /** The eye of the main picture, and the one that looks at the other world. */
  camera: FreeCamera
  eye: FreeCamera
  picture: RenderTargetTexture
  projection: Matrix
  /** The arch filled with the picture, and the whole screen while the old world fades. */
  arch: Mesh
  screen: Mesh
  walker: TransformNode
  /** The walker's own parts, from the root down. */
  parts: TransformNode[]
  list: AbstractMesh[]
  /** Which layers each world is made of, and how far one sees in it. */
  layers: readonly [number, number]
  far: [number, number]
  /** Whether the walker stands in the arch, so that each world has to show their part of it. */
  within: boolean
  /** Whether the picture is among those the scene draws: only while the way is open. */
  taking: boolean
  /** How many pictures of the other world are still to be taken before anybody looks: the first ones are slow, and
   *  would stop whoever walks through. */
  ahead: number
}

function take(p: Portal, on: boolean) {
  if (p.taking === on) return
  p.taking = on
  const list = p.scene.customRenderTargets
  if (on) {
    list.push(p.picture)
    return
  }
  let kept = 0
  for (let i = 0; i < list.length; i++) if (list[i] !== p.picture) list[kept++] = list[i]
  list.length = kept
}

const across = new Matrix()
const planes = [new Plane(0, 0, 0, 0), new Plane(0, 0, 0, 0), new Plane(0, 0, 0, 0), new Plane(0, 0, 0, 0), new Plane(0, 0, 0, 0), new Plane(0, 0, 0, 0)]
const home = new Vector3()
const stood = new Vector3()

function place(p: Portal, world: number, here: number) {
  const { x, z } = gates[world], from = gates[here]
  p.walker.position.set(stood.x + x - from.x, stood.y, stood.z + z - from.z)
  for (let i = 0; i < p.parts.length; i++) p.parts[i].computeWorldMatrix(true)
}

/** The meshes of the world beyond that its eye can see. */
export function listBeyond(p: Portal): AbstractMesh[] {
  const { meshes } = p.scene, { layerMask } = p.eye
  p.list.length = 0
  for (let i = 0; i < meshes.length; i++) {
    const mesh = meshes[i]
    if ((mesh.layerMask & layerMask) === 0 || !mesh.isVisible || !mesh.isEnabled() || mesh === p.arch || mesh === p.screen) continue
    if (mesh.alwaysSelectAsActiveMesh || mesh.isInFrustum(planes)) p.list.push(mesh)
  }
  return p.list
}

/** Called just before and just after the picture of the other world is drawn. */
export const walkerBeyond = (p: Portal) => { if (p.within) place(p, 1 - p.state.shown, onOtherSide(stood.x) ? 1 : 0) }
export const walkerBack = (p: Portal) => { if (p.within) place(p, p.state.shown, onOtherSide(stood.x) ? 1 : 0) }

/** The two sheets have shaders of their own, and the arch another one once it is quite open: it is drawn far
 *  below the ground for that, and the sheet over the screen too faint to be seen. */
function showSheets(p: Portal, on: boolean, alpha: number) {
  p.arch.alwaysSelectAsActiveMesh = on
  p.arch.position.y += on ? -under : under
  p.arch.setEnabled(on)
  p.screen.setEnabled(on)
  if (p.arch.material) p.arch.material.alpha = alpha
  if (p.screen.material) p.screen.material.alpha = 0.001
}
const under = 60

/** The city as always, and besides, unseen, the picture one gets right before the gate. */
function lookAhead(p: Portal) {
  const { eye, camera, scene } = p, engine = scene.getEngine()
  p.ahead--
  eye.position.set(otherGate.x, 5, otherGate.z + 6)
  eye.rotation.set(-0.44, 0, 0)
  eye.fov = camera.fov
  eye.layerMask = p.layers[1]
  Matrix.PerspectiveFovRHToRef(eye.fov, engine.getRenderWidth() / engine.getRenderHeight(), eye.minZ, p.far[1], p.projection)
  p.projection.markAsUpdated()
  eye.getViewMatrix(true).multiplyToRef(p.projection, across)
  Frustum.GetPlanesToRef(across, planes)
  take(p, true)
  const alpha = p.ahead ? 0.5 : 1
  showSheets(p, true, alpha)
  scene.render()
  showSheets(p, false, alpha)
  take(p, false)
}

/** Draws the frame: the shown world, and the other one in its arch when the way is open. */
export function drawPortal(p: Portal): void {
  const { state: s, camera, eye, walker, scene } = p, { shown, open, wash, melt } = s
  camera.layerMask = p.layers[shown]
  if (!open && !wash) {
    if (p.ahead && !shown) return lookAhead(p)
    if (p.arch.isEnabled(false)) p.arch.setEnabled(false)
    if (p.screen.isEnabled(false)) p.screen.setEnabled(false)
    p.within = false
    take(p, false)
    scene.render()
    return
  }
  const here = onOtherSide(walker.position.x) ? 1 : 0, beyond = 1 - shown, from = gates[shown], to = gates[beyond], own = gates[here]
  home.copyFrom(camera.position)
  stood.copyFrom(walker.position)
  camera.position.x += from.x - own.x
  camera.position.z += from.z - own.z
  p.within = s.lag || open === 1 && !wash && Math.abs(stood.z - own.z) < 1.2
  if (p.within && shown !== here) place(p, shown, here)

  eye.position.set(camera.position.x + to.x - from.x, camera.position.y, camera.position.z + to.z - from.z)
  eye.rotation.copyFrom(camera.rotation)
  eye.fov = camera.fov
  eye.layerMask = p.layers[beyond]
  const engine = scene.getEngine(), wide = engine.getRenderWidth(), high = engine.getRenderHeight()
  Matrix.PerspectiveFovRHToRef(eye.fov, wide / high, eye.minZ, p.far[beyond], p.projection)
  // What it can see is told by the whole picture: cutting the near side off bends the far one.
  eye.getViewMatrix(true).multiplyToRef(p.projection, across)
  Frustum.GetPlanesToRef(across, planes)
  // Over the whole screen it is all there, the gate itself as well.
  if (!wash && !melt) nearPlaneAt(p.projection, eye.getViewMatrix(), eye.position, to.z, fronts[beyond])
  p.projection.markAsUpdated()
  take(p, true)

  p.arch.setEnabled(!wash)
  p.screen.setEnabled(wash > 0 || melt > 0)
  p.arch.position.set(from.x, p.arch.position.y, from.z)
  // As much of it as the way is open, or as the old world has not faded yet.
  if (p.arch.material) p.arch.material.alpha = open
  if (p.screen.material) p.screen.material.alpha = Math.min(0.999, wash || melt)
  scene.render()

  camera.position.copyFrom(home)
  if (p.within) {
    walker.position.copyFrom(stood)
    for (let i = 0; i < p.parts.length; i++) p.parts[i].computeWorldMatrix(true)
  }
}
