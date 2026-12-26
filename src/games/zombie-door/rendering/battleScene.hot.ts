// Draws one moment of a fight: every moving thing is an instance in a layer made
// beforehand. Runs every frame, so nothing here may allocate.
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import { headAt, slingTips, zombieJoints } from '../../../doorShapes'
import { canPlant, field, flightTime, foeKinds, lanes, type Aim, type Battle, type Foe } from '../gameplay/battle'
import type { ParkPlantId } from '../../../friends'

export type Layer = { mesh: Mesh; at: Float32Array; n: number; most: number }
export type PlantLayers = { plant: Layer; fruit: Layer | null; eyes: Layer }
export type ZombieLayers = { body: Layer; head: Layer; weed: Layer; armL: Layer; armR: Layer; legL: Layer; legR: Layer }
export type Bits = { x: Float32Array; y: Float32Array; z: Float32Array; vx: Float32Array; vy: Float32Array; vz: Float32Array; left: Float32Array; next: number; layer: Layer }
export type BattleArt = {
  all: Layer[]
  plants: Record<ParkPlantId, PlantLayers>
  zombies: { thuong: ZombieLayers; toc: ZombieLayers }
  drop: Layer; dot: Layer; ring: Layer; soil: Layer; edge: Layer; spot: Layer; taken: Layer; flame: Layer; puff: Layer; knot: Layer; pouch: Layer; band: Layer
  leaves: Bits; juice: Bits
  // What was seen last frame, to notice who has just gone and what has just landed.
  was: Uint8Array; seenX: Float32Array; seenZ: Float32Array; flying: Uint8Array
  time: number; reduced: boolean; aim: Aim | null; offer: ParkPlantId | null
  // Where the finger holds the plant that is being offered.
  holding: boolean; holdX: number; holdZ: number
  // How far the sling is drawn, eased after the finger.
  pull: number; side: number
}

const zombieSize = 1.12
const fruitSize = 0.62
export const slingAt = { x: 0, y: 1, z: 5.2 }

/** Turned by yaw, then pitch, then roll, evenly scaled. */
function put(layer: Layer, x: number, y: number, z: number, yaw: number, pitch: number, roll: number, size: number) {
  if (layer.n >= layer.most) return
  const at = layer.at, i = layer.n++ * 16
  const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch), cr = Math.cos(roll), sr = Math.sin(roll)
  at[i] = (cy * cr + sy * sp * sr) * size
  at[i + 1] = cp * sr * size
  at[i + 2] = (-sy * cr + cy * sp * sr) * size
  at[i + 3] = 0
  at[i + 4] = (-cy * sr + sy * sp * cr) * size
  at[i + 5] = cp * cr * size
  at[i + 6] = (sy * sr + cy * sp * cr) * size
  at[i + 7] = 0
  at[i + 8] = sy * cp * size
  at[i + 9] = -sp * size
  at[i + 10] = cy * cp * size
  at[i + 11] = 0
  at[i + 12] = x
  at[i + 13] = y
  at[i + 14] = z
  at[i + 15] = 1
}

/** A unit rod along z, stretched from one point to another. */
function stretch(layer: Layer, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) {
  const x = x1 - x0, y = y1 - y0, z = z1 - z0, long = Math.sqrt(x * x + y * y + z * z), i = layer.n * 16
  if (long < 0.01) return
  put(layer, x0, y0, z0, Math.atan2(x, z), -Math.asin(y / long), 0, 1)
  layer.at[i + 8] *= long
  layer.at[i + 9] *= long
  layer.at[i + 10] *= long
}

export function scatter(bits: Bits, x: number, y: number, z: number, count: number, wide: number) {
  for (let i = 0; i < count; i++) {
    const k = bits.next++ % bits.left.length, a = i * 2.39996, r = wide * (0.35 + 0.65 * ((i * 0.618) % 1))
    bits.x[k] = x
    bits.y[k] = y + ((i * 0.37) % 1) * 0.7
    bits.z[k] = z
    bits.vx[k] = Math.sin(a) * r
    bits.vy[k] = 1.6 + ((i * 0.77) % 1) * 1.8
    bits.vz[k] = Math.cos(a) * r
    bits.left[k] = 0.9
  }
}

function fly(bits: Bits, dt: number) {
  for (let k = 0; k < bits.left.length; k++) {
    if (bits.left[k] <= 0) continue
    bits.left[k] -= dt
    bits.vy[k] -= 6 * dt
    bits.x[k] += bits.vx[k] * dt
    bits.y[k] = Math.max(0.05, bits.y[k] + bits.vy[k] * dt)
    bits.z[k] += bits.vz[k] * dt
    put(bits.layer, bits.x[k], bits.y[k], bits.z[k], k + bits.left[k] * 5, bits.left[k] * 6, 0, Math.min(1, bits.left[k] * 3))
  }
}

function part(layer: Layer, joint: readonly number[], x: number, y: number, z: number, yaw: number, pitch: number, roll: number, size: number) {
  const c = Math.cos(yaw), s = Math.sin(yaw)
  put(layer, x + (joint[0] * c + joint[2] * s) * size, y + joint[1] * size, z + (joint[2] * c - joint[0] * s) * size, yaw, pitch, roll, size)
}

function drawZombie(art: BattleArt, foe: Foe, i: number) {
  const layers = art.zombies[foe.kind], t = art.time + i * 1.7, still = foe.still > 0, biting = foe.bite > 0
  // A lurching walk: the steps keep pace with the ground.
  const walk = still || biting ? 0 : Math.sin((foe.z - field.spawn) * 4.2 + i), sway = art.reduced ? 0 : Math.sin(t * 1.9)
  const pop = foe.hurt < 0.16 ? 1 + 0.12 * (1 - foe.hurt / 0.16) : 1, size = zombieSize * pop
  const x = foe.x + Math.sin(i * 2.7) * 0.28, y = Math.abs(walk) * 0.035, yaw = Math.sin(i * 5.1) * 0.22 + walk * 0.05, z = foe.z
  const chew = biting ? Math.sin(foe.bite * 9) * 0.16 : 0, tilt = (foe.kind === 'toc' ? -0.22 : -0.16) + sway * 0.04
  part(layers.body, zombieJoints.body, x, y, z, yaw, 0, 0, size)
  part(layers.head, zombieJoints.head, x, y, z, yaw + 0.1, 0.1 + chew + (still ? 0.3 : 0), tilt, size)
  if (foe.hp > foeKinds[foe.kind].hp / 2) part(layers.weed, zombieJoints.weed, x, y, z, yaw + 0.1, 0.1 + chew, tilt + sway * 0.05, size)
  part(layers.armL, zombieJoints.armL, x, y, z, yaw, still ? -2.3 : -1.15 + sway * 0.06 + chew, 0, size)
  part(layers.armR, zombieJoints.armR, x, y, z, yaw, still ? -2.4 : -1.45 - sway * 0.06 + chew, 0, size)
  part(layers.legL, zombieJoints.legL, x, y, z, yaw, -0.42 * walk, 0, size)
  part(layers.legR, zombieJoints.legR, x, y, z, yaw, 0.42 * walk, 0, size)
  if (still) for (let k = 0; k < 3; k++) put(art.puff, x + Math.sin(t * 2 + k * 2.1) * 0.42, 2.05 + Math.sin(t * 3 + k) * 0.06, z + Math.cos(t * 2 + k * 2.1) * 0.42, 0, 0, 0, 0.8)
  if (foe.linked > 0) put(art.knot, x, 1.05, z, yaw, 0, 0, 1)
}

function drawZombies(art: BattleArt, b: Battle) {
  for (let i = 0; i < b.foes.length; i++) {
    const foe = b.foes[i]
    if (foe.on && foe.hp > 0) {
      drawZombie(art, foe, i)
      art.was[i] = 1
      art.seenZ[i] = foe.z
      art.seenX[i] = foe.x
    } else if (art.was[i]) {
      art.was[i] = 0
      // Whoever is beaten falls apart into leaves; whoever got in just walks out of sight.
      if (art.seenZ[i] < field.door - 0.1) scatter(art.leaves, art.seenX[i], 0.5, art.seenZ[i], art.reduced ? 5 : 14, 1.5)
    }
  }
}

function drawPlant(art: BattleArt, id: ParkPlantId, x: number, y: number, z: number, yaw: number, size: number, bob: number) {
  const layers = art.plants[id], head = headAt[id], c = Math.cos(yaw), s = Math.sin(yaw)
  put(layers.plant, x, y, z, yaw, 0, 0, size)
  const hx = x + head.z * s * size, hy = y + (head.y + bob) * size, hz = z + head.z * c * size
  if (layers.fruit) put(layers.fruit, hx, hy, hz, yaw, 0, 0, head.size * size)
  put(layers.eyes, hx, hy, hz, yaw, 0, 0, head.size * size)
}

function drawFruit(art: BattleArt, id: ParkPlantId, x: number, y: number, z: number, yaw: number, pitch: number, roll: number) {
  const layers = art.plants[id]
  if (layers.fruit) put(layers.fruit, x, y, z, yaw, pitch, roll, fruitSize)
  put(layers.eyes, x, y, z, yaw, pitch, roll, fruitSize)
}

function drawSling(art: BattleArt, b: Battle | null, dt: number) {
  const aim = art.aim, ease = Math.min(1, dt * 18)
  art.pull += ((aim ? 0.45 + (3 - aim.z) / 21 * 0.75 : 0.12) - art.pull) * ease
  art.side += ((aim ? -aim.x * 0.14 : 0) - art.side) * ease
  const x = slingAt.x + art.side, y = slingAt.y + 0.18 - art.pull * 0.25, z = slingAt.z + 0.25 + art.pull
  put(art.pouch, x, y - 0.12, z + 0.18, 0, 0, 0, 1)
  stretch(art.band, slingAt.x - slingTips.x, slingTips.y, slingAt.z + 0.06, x - 0.3, y - 0.09, z - 0.12)
  stretch(art.band, slingAt.x + slingTips.x, slingTips.y, slingAt.z + 0.06, x + 0.3, y - 0.09, z - 0.12)
  const first = b ? b.sling[0] : null
  if (first && b) drawFruit(art, first, x, y + 0.1 - Math.max(0, b.reload) * 0.6, z, Math.PI - 0.55, 0, 0)
  if (!aim) return
  // The dotted way there, and where it comes down.
  for (let i = 1; i <= 14; i++) {
    const t = i / 15
    put(art.dot, x + (aim.x - x) * t, 1.2 + 4 * 2.9 * t * (1 - t) - 1.1 * t, slingAt.z + (aim.z - slingAt.z) * t, 0, 0, 0, 1 - t * 0.35)
  }
  put(art.ring, aim.x, 0.12, aim.z, 0, 0, 0, 1 + (art.reduced ? 0 : Math.sin(art.time * 7) * 0.06))
}

function drawShots(art: BattleArt, b: Battle) {
  for (let i = 0; i < b.shots.length; i++) {
    const shot = b.shots[i], state = shot.on ? shot.back ? 2 : 1 : 0
    if (art.flying[i] && state !== art.flying[i]) scatter(art.juice, shot.x, 0.6, shot.z, art.reduced ? 4 : 12, shot.id === 'duaHau' ? 2.6 : 1.5)
    art.flying[i] = state
    if (!shot.on) continue
    const t = 1 - shot.left / flightTime, out = shot.back ? 1 - t : t, spin = art.reduced ? 0 : art.time * 9
    const high = shot.id === 'chuoi' ? 0.5 : 2.9
    drawFruit(art, shot.id, shot.x * out + (shot.id === 'chuoi' ? Math.sin(out * Math.PI) * (shot.back ? 0.5 : -0.5) : 0),
      1.2 + 4 * high * out * (1 - out) - 0.5 * out, slingAt.z + (shot.z - slingAt.z) * out, shot.id === 'chuoi' ? spin : 0.4, shot.id === 'chuoi' ? 1.3 : -spin * 0.6, 0)
  }
}

export function writeBattle(art: BattleArt, b: Battle | null, dt: number) {
  for (let i = 0; i < art.all.length; i++) art.all[i].n = 0
  art.time += dt
  const t = art.time
  if (b) {
    drawZombies(art, b)
    drawShots(art, b)
    for (let i = 0; i < b.beds.length; i++) {
      const bed = b.beds[i]
      if (!bed.on) continue
      put(art.soil, bed.x, 0, bed.z, i, 0, 0, 1)
      drawPlant(art, bed.id, bed.x, 0.04, bed.z, Math.sin(i * 3.1) * 0.35, 0.8 + 0.2 * Math.max(0.2, bed.hp / 10), art.reduced ? 0 : Math.sin(t * 2.4 + i) * 0.03)
    }
    if (art.offer) {
      put(art.edge, 0, 0.09, 0, 0, 0, 0, 1)
      if (art.holding) {
        const free = canPlant(b, art.holdX, art.holdZ)
        put(free ? art.spot : art.taken, art.holdX, 0.16, art.holdZ, 0, 0, 0, 1 + (art.reduced ? 0 : Math.sin(t * 5) * 0.05))
        drawPlant(art, art.offer, art.holdX, free ? 0.25 : 0.1, art.holdZ, 0, free ? 1 : 0.7, 0)
      }
    }
    for (let i = 0; i < b.drops.length; i++) {
      const drop = b.drops[i]
      if (drop.on) put(art.drop, drop.x, 0.62 + (art.reduced ? 0 : Math.sin(t * 3 + i) * 0.1), drop.z, t, 0, 0, drop.left < 0.4 ? drop.left / 0.4 : 1)
    }
    for (let lane = 0; lane < lanes.length; lane++) {
      if (b.fire[lane] <= 0) continue
      const low = Math.min(1, b.fire[lane] * 2)
      for (let k = 0; k < 16; k++) put(art.flame, lanes[lane] + Math.sin(k * 2.3) * 0.4, 0, 2.6 - k * 1.35, k, 0, Math.sin(t * 8 + k) * 0.12, low * (0.8 + 0.25 * Math.sin(t * 11 + k * 1.9)))
    }
  }
  drawSling(art, b, dt)
  fly(art.leaves, dt)
  fly(art.juice, dt)
  for (let i = 0; i < art.all.length; i++) {
    const layer = art.all[i], shown = layer.n > 0
    if (layer.mesh.isEnabled() !== shown) layer.mesh.setEnabled(shown)
    if (!shown) continue
    layer.mesh.thinInstanceCount = layer.n
    layer.mesh.thinInstanceBufferUpdated('matrix')
  }
}
