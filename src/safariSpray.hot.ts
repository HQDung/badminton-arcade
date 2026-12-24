// The elephant's trunk, the water it blows, and soft smoke, steam and mist.
// Nothing here allocates (docs/HOT-PATH.md).
import type { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { groundY } from './safariLand'

let seed = 17
function random() {
  seed = seed * 16807 % 2147483647
  return seed / 2147483647
}

// --- the trunk: three links from the forehead, each turned by its own angle ---
export const trunkLinks = 3
const rootY = 2.5
const rootZ = 2.2
export const linkLong = 0.55
// Turned from hanging straight down; a quarter turn points ahead.
const hanging = new Float32Array([0.08, 0, 0.28])
const raised = new Float32Array([1.1, 1.95, 1.8])
const slim = new Float32Array([1, 0.86, 0.72])
// Each link's joint and direction, and then the open end.
const bend = new Float32Array((trunkLinks + 1) * 6)
export const trunkTip = bend.subarray(trunkLinks * 6)

export function bendTrunk(x: number, y: number, z: number, yaw: number, size: number, lift: number, sway: number) {
  const sy = Math.sin(yaw)
  const cy = Math.cos(yaw)
  let ahead = rootZ * size
  let up = y + rootY * size
  for (let i = 0; i <= trunkLinks; i++) {
    const k = Math.min(i, trunkLinks - 1)
    const angle = hanging[k] + (raised[k] - hanging[k]) * lift + sway * (k + 1) * 0.07
    const at = i * 6
    bend[at] = x + sy * ahead
    bend[at + 1] = up
    bend[at + 2] = z + cy * ahead
    bend[at + 3] = Math.sin(angle)
    bend[at + 4] = -Math.cos(angle)
    ahead += Math.sin(angle) * linkLong * size
    up -= Math.cos(angle) * linkLong * size
  }
}
export function writeTrunk(out: Float32Array, n: number, yaw: number, size: number) {
  const sy = Math.sin(yaw)
  const cy = Math.cos(yaw)
  for (let i = 0; i < trunkLinks; i++) {
    const from = i * 6
    const at = (n * trunkLinks + i) * 16
    const ahead = bend[from + 3]
    const up = bend[from + 4]
    const wide = size * slim[i]
    out[at] = cy * wide
    out[at + 1] = 0
    out[at + 2] = -sy * wide
    out[at + 3] = 0
    out[at + 4] = -sy * ahead * size
    out[at + 5] = -up * size
    out[at + 6] = -cy * ahead * size
    out[at + 7] = 0
    out[at + 8] = -sy * up * wide
    out[at + 9] = ahead * wide
    out[at + 10] = -cy * up * wide
    out[at + 11] = 0
    out[at + 12] = bend[from]
    out[at + 13] = bend[from + 1]
    out[at + 14] = bend[from + 2]
    out[at + 15] = 1
  }
}

// The peacock's tail, folded low behind it at 0 and spread upright at 1.
export function writeFan(out: Float32Array, n: number, x: number, y: number, z: number, yaw: number, size: number, open: number) {
  const sy = Math.sin(yaw)
  const cy = Math.cos(yaw)
  const back = 1.45 - 1.2 * open
  const wide = size * (0.22 + 0.93 * open)
  const tall = size * (0.6 + 0.55 * open)
  const sb = Math.sin(back)
  const cb = Math.cos(back)
  const at = n * 16
  out[at] = cy * wide
  out[at + 1] = 0
  out[at + 2] = -sy * wide
  out[at + 3] = 0
  out[at + 4] = -sy * sb * tall
  out[at + 5] = cb * tall
  out[at + 6] = -cy * sb * tall
  out[at + 7] = 0
  out[at + 8] = sy * cb * size
  out[at + 9] = sb * size
  out[at + 10] = cy * cb * size
  out[at + 11] = 0
  out[at + 12] = x - sy * 0.3 * size
  out[at + 13] = y + 0.6 * size
  out[at + 14] = z - cy * 0.3 * size
  out[at + 15] = 1
}

// --- drops of water, drawn out along their way; each breaks up where it lands ---
export const dropMost = 640
export const dropWeight = 9.8
const drop = new Float32Array(dropMost * 9)
export const dropMatrices = new Float32Array(dropMost * 16)
export const dropColors = new Float32Array(dropMost * 4)
let dropNext = 0

export function addDrop(x: number, y: number, z: number, vx: number, vy: number, vz: number, size: number, life: number, breaks: number) {
  const p = dropNext * 9
  drop[p] = x
  drop[p + 1] = y
  drop[p + 2] = z
  drop[p + 3] = vx
  drop[p + 4] = vy
  drop[p + 5] = vz
  drop[p + 6] = size
  drop[p + 7] = life
  drop[p + 8] = breaks
  dropNext = (dropNext + 1) % dropMost
}
// Returns how many are in the air.
export function stepDrops(dt: number): number {
  let n = 0
  for (let i = 0; i < dropMost; i++) {
    const p = i * 9
    if (drop[p + 7] <= 0) continue
    drop[p + 7] -= dt
    drop[p + 4] -= dropWeight * dt
    drop[p] += drop[p + 3] * dt
    drop[p + 1] += drop[p + 4] * dt
    drop[p + 2] += drop[p + 5] * dt
    const x = drop[p]
    const y = drop[p + 1]
    const z = drop[p + 2]
    if (drop[p + 7] <= 0 || (drop[p + 4] < 0 && y < groundY(x, z))) {
      drop[p + 7] = 0
      if (drop[p + 8] > 0) {
        for (let k = 0; k < 2; k++) {
          const angle = random() * 6.3
          const out = 0.8 + random() * 1.8
          addDrop(x, y + 0.08, z, Math.cos(angle) * out, 1.4 + random() * 2, Math.sin(angle) * out, drop[p + 6] * 0.55, 0.45, 0)
        }
        if (random() < 0.16) addSoft(x, y + 0.2, z, 0, 0.5, 0, 0.35, 1.5, 0.8, 0.9, 0.96, 1, 0.22, 0)
      }
      continue
    }
    const vx = drop[p + 3]
    const vy = drop[p + 4]
    const vz = drop[p + 5]
    const speed = Math.hypot(vx, vy, vz) || 1
    const wide = drop[p + 6]
    const long = wide * (1 + speed * 0.42) / speed
    // Two sides square to the way it flies.
    const flat = Math.hypot(vx, vz) || 1
    const sx = vz / flat
    const sz = -vx / flat
    const at = n * 16
    dropMatrices[at] = sx * wide
    dropMatrices[at + 1] = 0
    dropMatrices[at + 2] = sz * wide
    dropMatrices[at + 3] = 0
    dropMatrices[at + 4] = vx * long
    dropMatrices[at + 5] = vy * long
    dropMatrices[at + 6] = vz * long
    dropMatrices[at + 7] = 0
    dropMatrices[at + 8] = -sz * vy / speed * wide
    dropMatrices[at + 9] = (sz * vx - sx * vz) / speed * wide
    dropMatrices[at + 10] = sx * vy / speed * wide
    dropMatrices[at + 11] = 0
    dropMatrices[at + 12] = x
    dropMatrices[at + 13] = y
    dropMatrices[at + 14] = z
    dropMatrices[at + 15] = 1
    // Some catch the light, some show the blue behind them.
    const bright = i % 5 / 4
    dropColors[n * 4] = 0.66 + bright * 0.32
    dropColors[n * 4 + 1] = 0.85 + bright * 0.14
    dropColors[n * 4 + 2] = 0.95 + bright * 0.05
    dropColors[n * 4 + 3] = (0.55 + bright * 0.35) * Math.min(1, drop[p + 7] * 8)
    n++
  }
  return n
}

// --- soft rounds that swell, drift and thin out, always facing the camera ---
export const softMost = 260
const softRow = 17
const soft = new Float32Array(softMost * softRow)
export const softMatrices = new Float32Array(softMost * 16)
export const softColors = new Float32Array(softMost * 4)
let softNext = 0

// `pale` is how far its colour turns to light grey as it thins.
export function addSoft(x: number, y: number, z: number, vx: number, vy: number, vz: number, from: number, to: number, life: number, r: number, g: number, b: number, alpha: number, pale: number) {
  const p = softNext * softRow
  soft[p] = x
  soft[p + 1] = y
  soft[p + 2] = z
  soft[p + 3] = vx
  soft[p + 4] = vy
  soft[p + 5] = vz
  soft[p + 6] = from
  soft[p + 7] = to
  soft[p + 8] = life
  soft[p + 9] = life
  soft[p + 10] = r
  soft[p + 11] = g
  soft[p + 12] = b
  soft[p + 13] = alpha
  soft[p + 14] = pale
  soft[p + 15] = random() * 6.3
  soft[p + 16] = random() - 0.5
  softNext = (softNext + 1) % softMost
}
export function stepSofts(dt: number, eye: Vector3): number {
  const drag = Math.exp(-0.9 * dt)
  let n = 0
  for (let i = 0; i < softMost; i++) {
    const p = i * softRow
    if (soft[p + 8] <= 0) continue
    soft[p + 8] -= dt
    if (soft[p + 8] <= 0) continue
    const age = 1 - soft[p + 8] / soft[p + 9]
    // A light wind takes over from the first push.
    soft[p + 3] = 0.55 + (soft[p + 3] - 0.55) * drag
    soft[p + 4] = 0.5 + (soft[p + 4] - 0.5) * drag
    soft[p + 5] = 0.2 + (soft[p + 5] - 0.2) * drag
    soft[p] += soft[p + 3] * dt
    soft[p + 1] += soft[p + 4] * dt
    soft[p + 2] += soft[p + 5] * dt
    soft[p + 15] += soft[p + 16] * dt
    const x = soft[p]
    const y = soft[p + 1]
    const z = soft[p + 2]
    const ex = eye.x - x
    const ey = eye.y - y
    const ez = eye.z - z
    const far = Math.hypot(ex, ey, ez) || 1
    const flat = Math.hypot(ex, ez) || 1
    const size = soft[p + 6] + (soft[p + 7] - soft[p + 6]) * Math.sqrt(age)
    const c = Math.cos(soft[p + 15]) * size
    const s = Math.sin(soft[p + 15]) * size
    // Right and up, as the camera sees them.
    const rx = ez / flat
    const rz = -ex / flat
    const ux = -ex * ey / (flat * far)
    const uy = flat / far
    const uz = -ez * ey / (flat * far)
    const at = n * 16
    softMatrices[at] = rx * c + ux * s
    softMatrices[at + 1] = uy * s
    softMatrices[at + 2] = rz * c + uz * s
    softMatrices[at + 3] = 0
    softMatrices[at + 4] = ux * c - rx * s
    softMatrices[at + 5] = uy * c
    softMatrices[at + 6] = uz * c - rz * s
    softMatrices[at + 7] = 0
    softMatrices[at + 8] = ex / far
    softMatrices[at + 9] = ey / far
    softMatrices[at + 10] = ez / far
    softMatrices[at + 11] = 0
    softMatrices[at + 12] = x
    softMatrices[at + 13] = y
    softMatrices[at + 14] = z
    softMatrices[at + 15] = 1
    const pale = soft[p + 14] * age
    softColors[n * 4] = soft[p + 10] + (0.72 - soft[p + 10]) * pale
    softColors[n * 4 + 1] = soft[p + 11] + (0.71 - soft[p + 11]) * pale
    softColors[n * 4 + 2] = soft[p + 12] + (0.7 - soft[p + 12]) * pale
    // In quickly, out slowly, and never a wall right before the camera.
    softColors[n * 4 + 3] = soft[p + 13] * Math.min(1, age * 9) * (1 - age) * Math.max(0, Math.min(1, (far - 1.5) / 3))
    n++
  }
  return n
}
