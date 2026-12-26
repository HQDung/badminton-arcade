// The safari's drawing, one frame at a time: the sky and light of the habitat the
// visitor is in, what falls or drifts in its air, and where every animal, puff and
// car is drawn. Nothing here allocates (docs/HOT-PATH.md).
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import type { Vector3 } from '@babylonjs/core/Maths/math.vector'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { cars } from './safariKinds'
import { airStride, airTable, weatherOf, weatherShare, weatherStride, weatherTable } from './safariAir'
import { groundY, habitatShares } from './safariLand'
import { bendTrunk, writeFan, writeTrunk } from './safariSpray.hot'
import type { Animal, CarState, Decoy, Morsel, Safari } from './safariSim'

const habitats = weatherOf.length
const shares = new Float32Array(habitats)
const mixed = new Float32Array(airStride)
// The air as it is now, laid out like a row of airTable.
export const airNow = new Float32Array(airStride)

let seed = 5
function random() {
  seed = seed * 16807 % 2147483647
  return seed / 2147483647
}

export function stepAir(x: number, z: number, dt: number, jump: boolean) {
  habitatShares(x, z, shares)
  let sum = 0
  for (let i = 0; i < habitats; i++) {
    shares[i] = shares[i] ** 1.6
    sum += shares[i]
  }
  mixed.fill(0)
  for (let i = 0; i < habitats; i++) {
    shares[i] /= sum
    for (let k = 0; k < airStride; k++) mixed[k] += airTable[i * airStride + k] * shares[i]
  }
  const ease = jump ? 1 : 1 - Math.exp(-dt * 1.3)
  for (let k = 0; k < airStride; k++) airNow[k] += (mixed[k] - airNow[k]) * ease
}

// --- drops, flakes, grains, leaves and fireflies, kept in a box round the visitor ---
export const flakeMost = 700
const flake = new Float32Array(flakeMost * 5)
const flakeKind = new Int8Array(flakeMost).fill(-1)
export const flakeMatrices = new Float32Array(flakeMost * 16)
export const flakeColors = new Float32Array(flakeMost * 4).fill(1)

function place(out: Float32Array, at: number, x: number, y: number, z: number, w: number, h: number, d: number) {
  out.fill(0, at, at + 16)
  out[at] = w
  out[at + 5] = h
  out[at + 10] = d
  out[at + 12] = x
  out[at + 13] = y
  out[at + 14] = z
  out[at + 15] = 1
}

// Returns whether any flake took a new colour.
export function stepWeather(count: number, x: number, y: number, z: number, time: number, dt: number): boolean {
  let painted = false
  for (let i = 0; i < count; i++) {
    const p = i * 5
    const life = flake[p + 3] -= dt
    let row = flakeKind[i] * weatherStride
    if (row >= 0) {
      const sway = weatherTable[row + 10]
      const rise = weatherTable[row + 1]
      flake[p] += (weatherTable[row] + Math.sin(time * 1.7 + i) * sway) * dt
      flake[p + 1] += (rise + (rise > 0 ? Math.sin(time * 2 + i * 3) * 0.6 : 0)) * dt
      flake[p + 2] += (weatherTable[row + 2] + Math.cos(time * 1.3 + i) * sway) * dt
    }
    if (life <= 0 || (row >= 0 && flake[p + 1] < y - 3)) {
      let left = random()
      let habitat = 0
      while (habitat < habitats - 1 && (left -= shares[habitat]) > 0) habitat++
      flakeKind[i] = random() < weatherShare[habitat] ? weatherOf[habitat] : -1
      row = flakeKind[i] * weatherStride
      if (row >= 0) {
        flake[p + 3] = weatherTable[row + 9] * (0.5 + random() * 0.7)
        flake[p] = x + (random() - 0.5) * 44 - weatherTable[row] * 0.6
        flake[p + 1] = y + 0.2 + random() * weatherTable[row + 11]
        flake[p + 2] = z + (random() - 0.5) * 44
        for (let k = 0; k < 3; k++) flakeColors[i * 4 + k] = weatherTable[row + 6 + k]
        painted = true
      } else flake[p + 3] = 0.4 + random() * 0.5
    }
    // They shrink away at the end instead of blinking out.
    const size = row >= 0 ? Math.min(1, flake[p + 3] * 2.5) : 0
    if (size) place(flakeMatrices, i * 16, flake[p], flake[p + 1], flake[p + 2], weatherTable[row + 3] * size, weatherTable[row + 4] * size, weatherTable[row + 5] * size)
    else if (flakeMatrices[i * 16 + 13] !== -99) place(flakeMatrices, i * 16, 0, -99, 0, 0, 0, 0)
  }
  return painted
}

// --- dust, sparks, water, hearts and smoke ---
export const puffMost = 260
const puff = new Float32Array(puffMost * 9)
export const puffMatrices = new Float32Array(puffMost * 16)
export const puffColors = new Float32Array(puffMost * 4).fill(1)
let puffNext = 0
let puffFresh = false
export function addPuff(r: number, g: number, b: number, x: number, y: number, z: number, vx: number, vy: number, vz: number, size: number, life: number, weight: number) {
  const p = puffNext * 9
  puff[p] = x
  puff[p + 1] = y
  puff[p + 2] = z
  puff[p + 3] = vx
  puff[p + 4] = vy
  puff[p + 5] = vz
  puff[p + 6] = size
  puff[p + 7] = life
  puff[p + 8] = weight
  puffColors[puffNext * 4] = r
  puffColors[puffNext * 4 + 1] = g
  puffColors[puffNext * 4 + 2] = b
  puffNext = (puffNext + 1) % puffMost
  puffFresh = true
}
export function stepPuffs(dt: number): boolean {
  for (let i = 0; i < puffMost; i++) {
    const p = i * 9
    if (puff[p + 7] <= 0) {
      puffMatrices[i * 16] = puffMatrices[i * 16 + 5] = puffMatrices[i * 16 + 10] = 0
      puffMatrices[i * 16 + 15] = 1
      continue
    }
    puff[p + 7] -= dt
    puff[p + 4] -= puff[p + 8] * dt
    puff[p] += puff[p + 3] * dt
    puff[p + 1] += puff[p + 4] * dt
    puff[p + 2] += puff[p + 5] * dt
    const size = puff[p + 6] * Math.max(0, Math.min(1, puff[p + 7] * 3))
    place(puffMatrices, i * 16, puff[p], puff[p + 1], puff[p + 2], size, size, size)
  }
  const fresh = puffFresh
  puffFresh = false
  return fresh
}

// --- animals ---
export type Herd = {
  first: number
  count: number
  // Not drawn while its model is on the way, so the block stand-in is not seen.
  waiting?: boolean
  // Where the legs hang from, and half the width of the shadow.
  hip: number
  tall: number
  wide: number
  size: number
  body: Mesh
  legs: readonly [Mesh, Mesh]
  bodyAt: Float32Array
  legsAt: readonly [Float32Array, Float32Array]
  // A trunk in three links, or a fan in one.
  trunk: Mesh | null
  trunkAt: Float32Array
  links: number
  // The same animals once more, see-through, for those that stand in the way.
  glass: Herd | null
}
export const glassMost = 6
export const shadowMost = 220
export const shadowsAt = new Float32Array(shadowMost * 16)
export const markMost = 40
export const marksAt = new Float32Array(markMost * 16)
export const drawn = { shadows: 0, marks: 0 }

function writeAnimal(a: Animal, herd: Herd, n: number, time: number) {
  const size = herd.size * (a.puff > 0 ? 1.16 + 0.05 * Math.sin(time * 60 + a.index) : 1)
  const hop = a.jump > 0 ? Math.sin(a.jump * 9) ** 2 * 0.35 : 0
  const sy = Math.sin(a.yaw)
  const cy = Math.cos(a.yaw)
  // A ball rolls head over heels; the others turn over sideways.
  const ball = a.kind.trick === 'curl'
  const tilt = a.rear * 0.8 - (ball ? a.over : 0)
  const sp = Math.sin(tilt)
  const cp = Math.cos(tilt)
  const so = ball ? 0 : Math.sin(a.over)
  const co = ball ? 1 : Math.cos(a.over)
  const heart = a.over ? Math.min(herd.tall * 0.5, herd.hip + 0.3) * size : 0
  const tucked = a.tuck
  let x = a.x
  let y = a.y + hop + Math.max(0, a.rear) * 0.5 + a.up - tucked * herd.hip * size * (ball ? 0.35 : 0.72)
  let z = a.z
  if (herd.links === 1) writeFan(herd.trunkAt, n, x, y, z, a.yaw, size, a.lift)
  else if (herd.trunk) {
    bendTrunk(x, y, z, a.yaw, size, a.lift, Math.sin(time * 1.3 + a.index * 2))
    writeTrunk(herd.trunkAt, n, a.yaw, size)
  }
  const at = n * 16
  // Three axes: to the side, up and forward, tipped back when it rears.
  const tx = -sy * sp
  const ty = cp
  const tz = -cy * sp
  const ex = cy * co + tx * so
  const ey = ty * so
  const ez = -sy * co + tz * so
  const upX = tx * co - cy * so
  const upY = ty * co
  const upZ = tz * co + sy * so
  // Turned round its middle, not its feet.
  x -= upX * heart
  y += (1 - upY) * heart
  z -= upZ * heart
  const tall = size * (ball ? 1 + tucked * 0.25 : 1)
  const ux = upX * tall
  const uy = upY * tall
  const uz = upZ * tall
  const long = size * (ball ? 1 - tucked * 0.42 : 1)
  const fx = sy * cp * long
  const fy = sp * long
  const fz = cy * cp * long
  for (let part = 0; part < 3; part++) {
    const out = part === 0 ? herd.bodyAt : herd.legsAt[part - 1]
    // Legs lean from the hip: the lower the point, the further it swings.
    const swing = part === 0 ? 0 : Math.sin(a.phase) * a.stride * (part === 1 ? 1 : -1)
    // Tucked in, the legs are drawn up into the body.
    const leg = part === 0 ? 1 : 1 - tucked * 0.9
    out[at] = ex * size
    out[at + 1] = ey * size
    out[at + 2] = ez * size
    out[at + 3] = 0
    out[at + 4] = ux * leg - fx * swing
    out[at + 5] = uy * leg - fy * swing
    out[at + 6] = uz * leg - fz * swing
    out[at + 7] = 0
    out[at + 8] = fx
    out[at + 9] = fy
    out[at + 10] = fz
    out[at + 11] = 0
    const rise = (1 - leg) * herd.hip
    out[at + 12] = x + fx * swing * herd.hip + ux * rise
    out[at + 13] = y + fy * swing * herd.hip + uy * rise
    out[at + 14] = z + fz * swing * herd.hip + uz * rise
    out[at + 15] = 1
  }
}

// A soft dark patch that lies along the slope.
function writeShadow(n: number, x: number, z: number, wide: number, long: number, yaw: number) {
  const at = n * 16
  const y = groundY(x, z)
  const slopeX = Math.max(-1, Math.min(1, groundY(x + 0.6, z) - groundY(x - 0.6, z))) / 1.2
  const slopeZ = Math.max(-1, Math.min(1, groundY(x, z + 0.6) - groundY(x, z - 0.6))) / 1.2
  const sy = Math.sin(yaw)
  const cy = Math.cos(yaw)
  shadowsAt.fill(0, at, at + 16)
  shadowsAt[at] = cy * wide
  shadowsAt[at + 1] = (cy * slopeX - sy * slopeZ) * wide
  shadowsAt[at + 2] = -sy * wide
  shadowsAt[at + 5] = 1
  shadowsAt[at + 8] = sy * long
  shadowsAt[at + 9] = (sy * slopeX + cy * slopeZ) * long
  shadowsAt[at + 10] = cy * long
  shadowsAt[at + 12] = x
  shadowsAt[at + 13] = y + 0.07
  shadowsAt[at + 14] = z
  shadowsAt[at + 15] = 1
}

// Whether an animal hides the visitor from the camera.
function inTheWay(a: Animal, herd: Herd, eye: Vector3, x: number, y: number, z: number) {
  const dx = x - eye.x
  const dz = z - eye.z
  const along = ((a.x - eye.x) * dx + (a.z - eye.z) * dz) / (dx * dx + dz * dz || 1)
  if (along < -0.25 || along > 0.99) return false
  const wide = herd.wide * herd.size * 1.5 + 0.35
  if (Math.hypot(eye.x + dx * along - a.x, eye.z + dz * along - a.z) > wide) return false
  return a.y + herd.tall * herd.size > eye.y + (y + 0.3 - eye.y) * Math.max(0, along) - 0.4
}

// The visitor stands at x, y, z; the camera looks from `eye`, turned by `yaw`, and sees
// `wide` metres to each side for every metre ahead. What it cannot see is left out.
export function drawAnimals(safari: Safari, herds: readonly Herd[], eye: Vector3, eyeX: number, y: number, eyeZ: number, reach: number, yaw: number, wide: number) {
  const { animals, cars, time } = safari
  const sin = Math.sin(yaw)
  const cos = Math.cos(yaw)
  const spare = 7 + wide * Math.max(0, eye.y - y)
  let shadows = 0
  let marks = 0
  for (let h = 0; h < herds.length; h++) {
    const herd = herds[h]
    const glass = herd.glass
    let n = 0
    let g = 0
    const end = herd.waiting ? herd.first : herd.first + herd.count
    for (let i = herd.first; i < end; i++) {
      const a = animals[i]
      const d = Math.hypot(a.x - eyeX, a.z - eyeZ)
      if (d > reach) continue
      const ahead = (eye.x - a.x) * sin + (eye.z - a.z) * cos
      if (ahead < -spare || Math.abs((a.x - eye.x) * cos - (a.z - eye.z) * sin) > Math.max(0, ahead) * wide + spare) continue
      if (glass && g < glassMost && d < 20 && a.mode !== 'hunt' && a.mode !== 'ride' && inTheWay(a, herd, eye, eyeX, y, eyeZ)) writeAnimal(a, glass, g++, time)
      else writeAnimal(a, herd, n++, time)
      if (d < 60 && shadows < shadowMost && a.mode !== 'ride') writeShadow(shadows++, a.x, a.z, herd.wide * herd.size, herd.wide * herd.size * 1.7, a.yaw)
      if (a.mode === 'hunt' && marks < markMost) {
        const at = marks++ * 16
        const turn = time * 3
        place(marksAt, at, a.x, a.y + (herd.tall + 0.7) * herd.size + Math.sin(time * 9) * 0.12, a.z, 1.3 * Math.cos(turn), 1.3, 1.3 * Math.cos(turn))
        marksAt[at + 2] = -1.3 * Math.sin(turn)
        marksAt[at + 8] = 1.3 * Math.sin(turn)
      }
    }
    show(herd.body, n)
    show(herd.legs[0], n)
    show(herd.legs[1], n)
    if (herd.trunk) show(herd.trunk, n * herd.links)
    if (!glass) continue
    show(glass.body, g)
    show(glass.legs[0], g)
    show(glass.legs[1], g)
    if (glass.trunk) show(glass.trunk, g * herd.links)
  }
  for (let i = 0; i < cars.length; i++) {
    if (shadows < shadowMost && Math.hypot(cars[i].x - eyeX, cars[i].z - eyeZ) < 70) writeShadow(shadows++, cars[i].x, cars[i].z, 1.4, 2.5, cars[i].yaw)
  }
  drawn.shadows = shadows
  drawn.marks = marks
}

// Draws the first n copies of a mesh, or takes it off the screen.
export function show(mesh: Mesh, n: number) {
  if (mesh.isEnabled(false) !== n > 0) mesh.setEnabled(n > 0)
  if (!n) return
  mesh.thinInstanceCount = n
  mesh.thinInstanceBufferUpdated('matrix')
}

// --- cars and loose things ---
export type CarModel = { state: CarState; root: TransformNode; wheels: readonly TransformNode[]; scars: readonly Mesh[]; lamp: Mesh | null }
export function drawCar(model: CarModel, time: number, dt: number) {
  const { state, root, wheels, scars, lamp } = model
  root.position.x = state.x
  root.position.y = state.y
  root.position.z = state.z
  root.rotation.x = -state.pitch
  root.rotation.y = state.yaw
  for (let i = 0; i < wheels.length; i++) wheels[i].rotation.x += state.speed * dt / 0.46
  // Half of the marks by the time it limps, whatever it can take.
  const marks = state.scars / cars[state.id === 'parked' ? 'jeep' : state.id].armour * scars.length / 2
  for (let i = 0; i < scars.length; i++) if (scars[i].isEnabled(false) !== i < marks) scars[i].setEnabled(i < marks)
  // The coil on the roof shrinks when spent and grows back as it charges.
  if (lamp) lamp.scaling.setAll(state.shockIn > 0 ? 0.45 + 0.4 * (1 - state.shockIn / 7) : 1 + 0.08 * Math.sin(time * 6))
}
export function drawMorsel(mesh: Mesh, f: Morsel) {
  if (mesh.isEnabled(false) !== f.on) mesh.setEnabled(f.on)
  mesh.position.x = f.x
  mesh.position.y = f.y
  mesh.position.z = f.z
}
export function drawDecoy(mesh: Mesh, q: Decoy, time: number) {
  if (mesh.isEnabled(false) !== q.on) mesh.setEnabled(q.on)
  if (!q.on) return
  // It swells up, wobbles under paws, and at the end whizzes off as it empties.
  const spent = q.life < 1
  mesh.position.x = q.x
  mesh.position.y = groundY(q.x, q.z) + (spent ? (1 - q.life) * 3 : 0)
  mesh.position.z = q.z
  mesh.rotation.x = Math.sin(time * 9) * 0.35 * q.hit
  mesh.rotation.y = q.yaw + (spent ? q.life * 14 : 0)
  mesh.rotation.z = Math.cos(time * 7) * 0.3 * q.hit
  mesh.scaling.setAll(spent ? Math.max(0.05, q.life) : Math.min(1, (16 - q.life) * 2.5))
}
