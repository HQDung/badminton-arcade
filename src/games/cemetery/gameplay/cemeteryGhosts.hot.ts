// Per-frame pose of the cemetery's ghosts. Everything is written into
// pre-allocated records: no allocation inside functions (see docs/HOT-PATH.md).
// Local space is the visitor's own: feet at the origin, facing +z.

export type GhostPose = {
  lx: number; ly: number; lz: number; yaw: number; scale: number
  headY: number; headZ: number; headX: number; tip: number; headYaw: number
  open: number; eyes: number; arms: number; armRaise: number
  // 0 the ghost itself, 1 its disguise (gravestone or mound).
  disguise: number; tongue: number; lamp: number
  // How much the ghost leaves its chase point for the pose above (0..1).
  pull: number
}
export type VisitorPose = { x: number; y: number; roll: number; spin: number }

export const APPEAR = 1.7
export const FOLLOW = 3.1
export const LEAVE = 1.3

export function clamp01(x: number): number { return x < 0 ? 0 : x > 1 ? 1 : x }
export function ease(t: number, a: number, b: number): number {
  const k = clamp01((t - a) / (b - a))
  return k * k * (3 - 2 * k)
}
// Springy 0..1 with one overshoot.
export function pop(t: number, a: number, b: number): number {
  const k = clamp01((t - a) / (b - a))
  if (k <= 0) return 0
  if (k >= 1) return 1
  return 1 - Math.pow(2, -9 * k) * Math.sin((k * 9 - 0.75) * 2.1)
}
export function hump(t: number, a: number, b: number): number { return Math.sin(clamp01((t - a) / (b - a)) * Math.PI) }
function lerp(a: number, b: number, k: number): number { return a + (b - a) * k }

export function restPose(p: GhostPose, now: number, slot: number): void {
  p.lx = slot % 2 ? -1.25 : 1.25
  p.ly = 0.06 + Math.sin(now * 3.2 + slot) * 0.07
  p.lz = -1.9
  p.yaw = 0
  p.scale = 1
  p.headY = 0.62 + Math.sin(now * 3.2 + slot + 0.5) * 0.03
  p.headZ = 0
  p.headX = 0
  p.tip = 0
  p.headYaw = 0
  p.open = 0
  p.eyes = (now * 0.31 + slot * 0.2) % 1 > 0.965 ? 0.12 : 1
  p.arms = Math.sin(now * 4 + slot) * 0.25
  p.armRaise = 0
  p.disguise = 0
  p.tongue = 0
  p.lamp = 1
  p.pull = 0
}

export function restVisitor(v: VisitorPose): void {
  v.x = 0
  v.y = 0
  v.roll = 0
  v.spin = 0
}

// Ghost `kind` (its place in the cast) at `t` seconds into its visit of
// `prank` seconds of mischief. `slot` 0 is the visiting ghost.
export function poseGhost(p: GhostPose, v: VisitorPose, kind: number, prank: number, t: number, now: number, slot: number): void {
  restPose(p, now, slot)
  restVisitor(v)
  const strike = APPEAR + FOLLOW
  const end = strike + prank
  const grow = pop(t, 0.15, 1.15) * (1 - ease(t, end, end + LEAVE * 0.8))
  const u = t - strike
  const on = u >= 0 && u <= prank
  p.scale = grow < 0.001 ? 0.001 : grow
  if (on) p.pull = ease(u, 0, 0.45) * (1 - ease(u, prank - 0.45, prank))

  if (kind === 0) {
    // Phồng: stretches tall, then gulps the visitor's head.
    if (!on) return
    const up = pop(u, 0.5, 1)
    const over = ease(u, 1.55, 1.85)
    const bite = ease(u, 1.85, 2)
    const free = ease(u, 3.35, 3.7)
    const down = ease(u, 3.9, 4.4)
    const shake = Math.sin(u * 26) * 0.16 * bite * (1 - free)
    let y = lerp(0.62, 2.9, up)
    let z = lerp(0, 0.75, up)
    y = lerp(y, 1.75, over * (1 - free))
    z = lerp(z, 1.8, over * (1 - free))
    p.lx = lerp(p.lx, 0, over * (1 - down))
    p.headY = lerp(y, 0.62, down)
    p.headZ = lerp(z, 0, down)
    p.headX = shake
    p.tip = lerp(0.35 * up, 1.42, over * (1 - free)) * (1 - down)
    p.open = lerp(0, 1.25, ease(u, 1, 1.4)) * (1 - 0.86 * bite) * (1 - ease(u, 3.4, 3.8)) + hump(u, 3.35, 3.6) * 0.7
    p.eyes *= 1 + 0.35 * up * (1 - down)
    v.roll = shake * 0.5
  } else if (kind === 1) {
    // Dính: hops onto the visitor's head and covers their eyes.
    p.scale *= 0.56
    if (!on) return
    const sit = ease(u, 0.25, 0.85) * (1 - ease(u, 3.3, 3.8))
    const hop = hump(u, 0.25, 0.85) * 1.1 + hump(u, 3.3, 3.8) * 0.7
    const cover = ease(u, 0.95, 1.2) * (1 - ease(u, 3, 3.3))
    p.lx = lerp(p.lx, 0, sit)
    p.ly = lerp(p.ly, 1.78 + Math.abs(Math.sin(now * 9)) * 0.05, sit) + hop
    p.lz = lerp(p.lz, -0.02, sit)
    p.pull = ease(u, 0, 0.3) * (1 - ease(u, prank - 0.3, prank))
    p.armRaise = cover
    v.x = Math.sin(u * 5) * 0.35 * cover
    v.roll = Math.sin(u * 5 + 1) * 0.16 * cover
    p.lx += v.x
  } else if (kind === 2) {
    // Nhái: copies every step; looked at, it is suddenly a gravestone.
    const s = now * 7.4
    p.arms = Math.sin(s) * 0.7
    p.ly = Math.abs(Math.cos(s)) * 0.1
    if (!on) return
    const look = ease(u, 0.5, 0.75) * (1 - ease(u, 1.9, 2.2))
    const again = ease(u, 3.1, 3.3) * (1 - ease(u, 4.7, 5))
    v.spin = Math.PI * Math.max(look, again)
    if (u > 0.55 && u < 2.15) {
      p.disguise = 1
      p.ly = 0
      p.scale *= lerp(0.6, 1, pop(u, 0.55, 0.8))
    }
    const near = ease(u, 2.2, 3) * (1 - ease(u, 4.8, 5.3))
    p.lz = lerp(p.lz, -1.35, near)
    p.lx = lerp(p.lx, 0, ease(u, 0.2, 0.6))
    const boo = pop(u, 3.3, 3.6) * (1 - ease(u, 4.5, 4.9))
    if (boo > 0) {
      p.scale *= 1 + 0.65 * boo
      p.lz = lerp(-1.35, -1.75, boo)
      p.open = 0.95 * boo
      p.armRaise = boo
      p.eyes *= 1.3
    }
    v.y = hump(u, 3.4, 3.85) * 0.6
  } else if (kind === 3) {
    // Lưỡi: one long wet lick.
    if (!on) return
    const out = ease(u, 0.45, 1.15) * (1 - ease(u, 2.9, 3.3))
    p.open = 0.75 * ease(u, 0.2, 0.5) * (1 - ease(u, 3.2, 3.5))
    p.headY = 0.62 + 0.8 * ease(u, 0, 0.4) * (1 - ease(u, 3.3, 3.7))
    p.eyes *= lerp(1, 0.35, out)
    p.tongue = out
    // From the side, so the tongue is seen reaching across.
    p.lx = lerp(p.lx, 1.2, out)
    p.lz = lerp(p.lz, -0.45, out)
    p.yaw = -1.2 * out
    v.roll = -Math.sin(u * 7) * 0.06 * out
  } else if (kind === 4) {
    // Chũi: burrows after the visitor and lifts them into the air.
    const up = u >= 0 ? ease(u, 1.05, 1.25) * (1 - ease(u, 3.5, 3.8)) : 0
    p.disguise = up <= 0 ? 1 : 0
    p.ly = 0
    if (!on) return
    const go = ease(u, 0.3, 1) * (1 - ease(u, 3.9, 4.5))
    p.lx = lerp(p.lx, 0, go)
    p.lz = lerp(p.lz, 0, go)
    p.pull = ease(u, 0, 0.3) * (1 - ease(u, prank - 0.3, prank))
    if (up <= 0) return
    const y = lerp(-0.5, 1.5, pop(u, 1.05, 1.5) * (1 - ease(u, 3.3, 3.8))) + Math.sin(u * 6) * 0.08
    p.ly = y - 0.62
    p.armRaise = 1
    v.y = Math.max(0, y + 0.86)
    v.roll = Math.sin(u * 5) * 0.13 * up
  } else {
    // Đèn: a lamp post that hops after the visitor, goes out, and looms.
    const hop = Math.abs(Math.sin(now * 6)) * 0.34
    p.ly = hop
    p.scale = 1 - ease(t, end, end + LEAVE * 0.8) * 0.999
    if (slot === 0 && t < APPEAR) {
      // It stands quite still first.
      p.ly = 0
      p.lamp = 1
      p.scale = Math.max(0.001, ease(t, 0, 0.3))
    }
    if (!on) return
    const jump = ease(u, 0.2, 0.95) * (1 - ease(u, 3.7, 4.4))
    p.lx = lerp(p.lx, 0, jump) + hump(u, 0.2, 0.95) * 1.5 + hump(u, 3.7, 4.4) * 1.5
    p.lz = lerp(p.lz, 1.75, jump)
    p.ly = jump > 0.99 ? 0 : hop + hump(u, 0.2, 0.95) * 0.8
    p.yaw = Math.PI * jump
    p.tip = 0.45 * ease(u, 1.1, 1.5) * (1 - ease(u, 3.4, 3.7))
    p.lamp = 1 - ease(u, 1.5, 1.6) * (1 - ease(u, 2.4, 2.45))
    p.headY = 0.62 + 0.55 * pop(u, 2.42, 2.7) * (1 - ease(u, 3.3, 3.6))
    p.open = ease(u, 2.42, 2.55) * (1 - ease(u, 3.3, 3.6))
    v.y = hump(u, 2.45, 2.85) * 0.55
  }
}
