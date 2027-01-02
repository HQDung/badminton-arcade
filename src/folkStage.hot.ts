// Per-frame motion of the people and animals out in the city, of the zombies that
// flood it and of what is thrown at them. No allocation in functions (docs/HOT-PATH.md).
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'

export type Body = { root: TransformNode; one: TransformNode | null; two: TransformNode | null }
export type Walker = {
  /** Null when the city moves this one itself. */
  live: Body | null
  root: TransformNode
  /** Made when it is first needed: most of the time nobody is bitten. */
  sick: Body | null
  x: number; z: number; x1: number; z1: number; speed: number; yaw: number
  phase: number; bitten: boolean; pop: number; beast: boolean
  /** What is left of a hop after a blow, from 1 to 0, how high it goes, and the ground it began on. */
  hop: number; high: number; floor: number
}
export type Runner = Body & { on: boolean; fromX: number; fromZ: number; prey: Walker | null; toX: number; toZ: number; wait: number; take: number; time: number }
export type Flight = { on: boolean; time: number; x: number; y: number; z: number; prey: Walker | null }

const flying = 0.55

/** Whether something at x, z is near enough to the eye to be drawn. */
export function inReach(eyeX: number, eyeZ: number, x: number, z: number, reach: number): boolean {
  const dx = x - eyeX, dz = z - eyeZ
  return dx * dx + dz * dz < reach * reach
}

export function stepWalker(w: Walker, dt: number, time: number): void {
  const pace = w.bitten ? 0.5 : 1, moves = w.speed > 0
  if (moves) w.phase += dt * w.speed * pace
  if (w.pop > 0) w.pop = Math.max(0, w.pop - dt * 2)
  const size = 1 + Math.sin(w.pop * Math.PI) * 0.16
  if (w.live) {
    w.root.scaling.x = w.root.scaling.z = size
    w.root.scaling.y = 2 - size
    if (moves) {
      const k = (Math.sin(w.phase) + 1) / 2, way = Math.cos(w.phase)
      w.root.position.x = w.x + (w.x1 - w.x) * k
      w.root.position.z = w.z + (w.z1 - w.z) * k
      const dir = way >= 0 ? 1 : -1, to = Math.atan2((w.x1 - w.x) * dir, (w.z1 - w.z) * dir)
      w.root.rotation.y += Math.atan2(Math.sin(to - w.root.rotation.y), Math.cos(to - w.root.rotation.y)) * (1 - Math.exp(-dt * 6))
      // Steps go with the ground covered, so nobody slides, and die down at the turns.
      const far = Math.hypot(w.x1 - w.x, w.z1 - w.z) * k, stride = w.beast ? 9 : 4.4
      swing(w.sick && w.bitten ? w.sick : w.live, Math.sin(far * stride) * Math.min(1, Math.abs(way) * 3) * 0.55)
    }
  }
  if (w.sick && w.bitten) {
    w.sick.root.rotation.z = Math.sin(time * 2.1 + w.x) * 0.07
    w.sick.root.rotation.x = Math.sin(time * 1.3 + w.z) * 0.04
  }
}

/** Up in the air and once round; then they go on as if nothing had happened. */
export function stepHop(w: Walker, dt: number): boolean {
  if (w.hop <= 0) return false
  const was = w.hop
  w.hop = Math.max(0, was - dt / (0.45 + w.high * 0.25))
  w.root.position.y = w.floor + Math.sin(w.hop * Math.PI) * w.high
  w.root.rotation.y += (was - w.hop) * Math.PI * 2
  return true
}

/** Whether a blow from x, z, facing the way `yaw` does, gets this far: all round the front for a racket, along a line when `wide` is given. */
export function struck(x: number, z: number, yaw: number, far: number, wide: number, toX: number, toZ: number): boolean {
  const dx = toX - x, dz = toZ - z, ax = -Math.sin(yaw), az = -Math.cos(yaw), along = dx * ax + dz * az
  if (along <= 0) return false
  return wide > 0 ? along < far && Math.abs(dx * az - dz * ax) < wide : dx * dx + dz * dz < far * far
}

function swing(body: Body, angle: number): void {
  if (body.one) body.one.rotation.x = angle
  if (body.two) body.two.rotation.x = -angle
}

/** True in the frame a zombie gets hold of its prey. */
export function stepRunner(r: Runner, dt: number, ground: number): boolean {
  if (!r.on) return false
  r.time += dt
  const t = (r.time - r.wait) / r.take
  const shown = t > 0
  if (r.root.isEnabled(false) !== shown) r.root.setEnabled(shown)
  if (!shown) return false
  const toX = r.prey ? r.prey.root.position.x : r.toX, toZ = r.prey ? r.prey.root.position.z : r.toZ
  const dx = toX - r.fromX, dz = toZ - r.fromZ, long = Math.hypot(dx, dz) || 1
  // Stops an arm's length away.
  const k = Math.min(1, t) * (r.prey ? Math.max(0, long - 0.62) / long : 1)
  const step = r.time * 11 + r.wait * 7
  r.root.position.x = r.fromX + dx * k
  r.root.position.z = r.fromZ + dz * k
  r.root.position.y = ground + (t < 1 ? Math.abs(Math.sin(step)) * 0.07 : 0)
  r.root.rotation.y = Math.atan2(dx, dz)
  r.root.rotation.z = t < 1 ? Math.sin(step) * 0.09 : 0
  r.root.rotation.x = t < 1 ? 0.14 : 0.14 + Math.max(0, Math.sin(Math.min(1, (t - 1) * 3) * Math.PI)) * 0.4
  swing(r, t < 1 ? Math.sin(step) * 0.75 : 0)
  if (!r.prey || t < 1 || r.prey.bitten) {
    if (!r.prey && t >= 1) { r.on = false; r.root.setEnabled(false) }
    return false
  }
  return true
}

/** True in the frame it lands. */
export function stepFlight(f: Flight, mesh: TransformNode, dt: number): boolean {
  if (!f.on || !f.prey) return false
  f.time += dt
  const t = Math.min(1, f.time / flying), to = f.prey.root.position, high = f.prey.beast ? 0.45 : 1.15
  mesh.position.x = f.x + (to.x - f.x) * t
  mesh.position.y = f.y + (high - f.y) * t + Math.sin(t * Math.PI) * 1.3
  mesh.position.z = f.z + (to.z - f.z) * t
  mesh.rotation.x += dt * 13
  if (t < 1) return false
  f.on = false
  mesh.setEnabled(false)
  return true
}

/** Seeds and bits fly off; a heart goes up when somebody is well again. */
export function stepBurst(bits: readonly TransformNode[], heart: TransformNode, time: number, x: number, y: number, z: number, good: boolean): void {
  const on = time < 1.4
  for (let i = 0; i < bits.length; i++) {
    const bit = bits[i], show = time < 0.6
    if (bit.isEnabled(false) !== show) bit.setEnabled(show)
    if (!show) continue
    const a = i * 2.39996, fast = 1.3 + (i % 3) * 0.6
    bit.position.x = x + Math.sin(a) * fast * time
    bit.position.y = y + (2 + (i % 4) * 0.5) * time - 6 * time * time
    bit.position.z = z + Math.cos(a) * fast * time
    bit.scaling.setAll(1 - time / 0.6)
  }
  const love = on && good
  if (heart.isEnabled(false) !== love) heart.setEnabled(love)
  if (!love) return
  heart.position.x = x
  heart.position.y = y + 0.8 + time * 0.8
  heart.position.z = z
  heart.scaling.setAll(Math.min(1, time * 6) * (time > 1 ? (1.4 - time) / 0.4 : 1) * 0.7)
}
