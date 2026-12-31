// Wheelchair Race — Neon Circuit, Phase 3/4: the whole-track neon layer.
// One Lantern Night material set covers the full lap: graphite hex road with
// circuit traces, three-layer rails (dark base, energy film, top neon bar),
// cyan edge spill, boost-pad chevrons, rail flow/boost streaks, collision wave,
// start/finish gate hologram, helix pillar, loop exit rings, dive portal,
// abyss coral/fish/ruins and digital fireworks. Per-racer effects (contact
// glow, boost pulse, drift rays, perfect ring, release wave, collision arc and
// two-wheel trails) share the same layer.
//
// Built lazily the first time a neon race starts and reused across races.
// All per-frame work mutates pre-allocated arrays/props only.
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer'
import { Constants } from '@babylonjs/core/Engines/constants'
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture'
import { Texture } from '@babylonjs/core/Materials/Textures/texture'
import { Color3 } from '@babylonjs/core/Maths/math.color'
import { CreateGround } from '@babylonjs/core/Meshes/Builders/groundBuilder'
import { CreatePlane } from '@babylonjs/core/Meshes/Builders/planeBuilder'
import { CreateTorus } from '@babylonjs/core/Meshes/Builders/torusBuilder'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { Scene } from '@babylonjs/core/scene'
import { grandPrixPath, pitchAt, pointAt, rollAt, streetHalfWidth, trackCuts, trackLength, type TrackPoint } from '../../track/grandPrix'
import { computeKiteSegment, isInKiteFlightGap, kiteFlightLift } from '../../gameplay/raceKite'
import type { CupRaceVariant } from '../../modes/raceModes'
import { neonRaceViewLayer, DRIFT_TIERS, NEON, NEON_ATMOSPHERES, type NeonFx, type NeonQuality, neonFx as neonFxFor } from './raceNeon'
import { stepNeonSyncMotion } from './raceNeonSync.hot'
import { seabedShortcutRange, tailwindStrips, trickZones } from '../../gameplay/raceRules'
import {
  COLLISION_WAVE_LIFE_MS,
  collisionWaveFade,
  collisionWaveRadius,
  flashScale,
  neonGainFor,
  railPulseSpeed,
  speedLineStrength,
  trackLandmarks,
  trackSigns,
  trailHalfWidth,
  trailLifeMs,
  trailStateFor,
  type TrailInput,
} from '../../track/raceNeonTrack'
import {
  pushTrailSample,
  resetTrailSamples,
  resetTrailStrip,
  TRAIL_SAMPLES,
  TRAIL_STRIP_VERTS,
  TRAIL_STRIPS,
  writeTrailStrip,
} from '../fx/raceTrails.hot'

// Heights are metres above the track centre plane (the deck top sits at
// +0.09, the old dashes reach +0.116 and the corner kerbs +0.135, so the neon
// skin floats just over each layer it has to cover).
const ROAD_HALF = streetHalfWidth - 0.1
// Lateral layout as offsets from the deck edge, so widening the racing ribbon
// carries the edge lines, spill, rails, flow and energy film out with it.
const EDGE_LINE_IN = ROAD_HALF - 0.11
const SPILL_IN = ROAD_HALF - 0.85
const RAIL_BASE_LAT = ROAD_HALF + 0.07
const RAIL_OUT = ROAD_HALF + 0.14
const FLOW_IN = ROAD_HALF + 0.02
const STREAK_IN = ROAD_HALF - 0.28
const STREAK_OUT = ROAD_HALF - 0.12
const FILM_LAT = ROAD_HALF + 0.08
const ROAD_H = 0.12
const EDGE_H = 0.142
const RAIL_TOP_H = 0.414
const SPILL_H = ROAD_H + 0.012
const CHEVRON_H = 0.136 // boost-pad chevron height above the deck
const WAVE_H = 0.418
const RAIL_GLOW_H0 = ROAD_H + 0.20
const ROAD_BANDS = [-ROAD_HALF, -EDGE_LINE_IN, -SPILL_IN, SPILL_IN, EDGE_LINE_IN, ROAD_HALF]
const SKIRT_LAT = ROAD_HALF + 0.07
const UNDER_H0 = ROAD_H - 0.66
const UNDER_H1 = ROAD_H - 0.56
const RACER_COUNT = 6
const WHEEL_TRAIL_OFFSET = 0.51
const WHEEL_TRAIL_HEIGHT = ROAD_H + 0.045
const BOOST_CHEVRON_WIDTH = 1.48
const BOOST_CHEVRON_STROKE = 0.125
const FIREWORK_COUNT = 18

export type NeonTrackLayer = {
  setVisible(on: boolean): void
  setBounce(on: boolean): void
  setFx(fx: NeonFx): void
  setQuality(quality: NeonQuality): void
  setReduced(reduced: boolean): void
  setVariant(variant: CupRaceVariant): void
  setCountdown(seconds: number, go: boolean): void
  setLastLap(lastLap: boolean): void
  setRacerState(
    index: number,
    speed: number,
    boosting: boolean,
    drifting: boolean,
    driftLevel: number,
    underwater: boolean,
    active: boolean,
  ): void
  releaseDrift(index: number, level: number): void
  collision(index: number, s: number, lat: number, now: number): void
  triggerFinish(now: number): void
  update(now: number): void
  sampleWheelTrails(index: number, s: number, lat: number, now: number): void
  writeTrails(now: number): void
  resetTrails(): void
  resetRacerTrails(index: number): void
  dispose(): void
}

type Batch = { positions: number[]; uvs: number[]; indices: number[] }
type DeckPoint = { x: number; y: number; z: number }
type AddGlow = (mesh: Mesh, factor: number) => void
type RemoveGlow = (mesh: Mesh) => void

function newBatch(): Batch {
  return { positions: [], uvs: [], indices: [] }
}

function pushQuad(b: Batch, ax: number, ay: number, az: number,
  bx: number, by: number, bz: number, cx: number, cy: number, cz: number,
  dx: number, dy: number, dz: number, u0: number, v0: number, u1: number, v1: number) {
  const base = b.positions.length / 3
  b.positions.push(ax, ay, az, bx, by, bz, cx, cy, cz, dx, dy, dz)
  b.uvs.push(u0, v0, u1, v0, u0, v1, u1, v1)
  b.indices.push(base, base + 1, base + 2, base + 2, base + 1, base + 3)
}

function newDeckPoint(): DeckPoint {
  return { x: 0, y: 0, z: 0 }
}
const pA = newDeckPoint()
const pB = newDeckPoint()
const pC = newDeckPoint()
const pD = newDeckPoint()

// Each strip reuses the same two cross sections across its whole width.
const deckFrames = [newDeckFrame(), newDeckFrame()]
function newDeckFrame() {
  return { s: NaN, point: { x: 0, y: 0, z: 0, yaw: 0 }, rightX: 0, forwardX: 0, rollCos: 0, rollSin: 0, pitchCos: 0, pitchSin: 0 }
}

// Active track bindings used while constructing a layer (cleared after createNeonTrackLayer).
let layerPoints: readonly TrackPoint[] = grandPrixPath
let layerRoll: (s: number) => number = rollAt

function deckPoint(s: number, lat: number, h: number, out: DeckPoint): DeckPoint {
  let frame = deckFrames[0]
  if (frame.s !== s) {
    frame = deckFrames[1]
    if (frame.s !== s) {
      frame.s = s
      pointAt(s, layerPoints, frame.point)
      const roll = layerRoll(s)
      const pitch = pitchAt(s, layerPoints)
      frame.rightX = Math.cos(frame.point.yaw)
      frame.forwardX = Math.sin(frame.point.yaw)
      frame.rollCos = Math.cos(roll)
      frame.rollSin = Math.sin(roll)
      frame.pitchCos = Math.cos(pitch)
      frame.pitchSin = Math.sin(pitch)
    }
    deckFrames[1] = deckFrames[0]
    deckFrames[0] = frame
  }
  const across = lat * frame.rollCos - h * frame.rollSin
  const rise = lat * frame.rollSin + h * frame.rollCos
  const along = -rise * frame.pitchSin
  out.x = frame.point.x + frame.rightX * across + frame.forwardX * along
  out.y = frame.point.y + rise * frame.pitchCos
  out.z = frame.point.z - frame.forwardX * across + frame.rightX * along
  return out
}

function addStrip(b: Batch, s0: number, s1: number, latA: number, latB: number, h: number,
  uA: number, uB: number, v0: number, v1: number) {
  const a0 = deckPoint(s0, latA, h, pA)
  const b0 = deckPoint(s0, latB, h, pB)
  const a1 = deckPoint(s1, latA, h, pC)
  const b1 = deckPoint(s1, latB, h, pD)
  pushQuad(b, a0.x, a0.y, a0.z, b0.x, b0.y, b0.z, a1.x, a1.y, a1.z, b1.x, b1.y, b1.z, uA, v0, uB, v1)
}

// Vertical ribbon rising from h0 to h1 along the track edge at `lat`.
function addWall(b: Batch, s0: number, s1: number, lat: number, h0: number, h1: number, v0: number, v1: number) {
  const q0 = deckPoint(s0, lat, h0, pA)
  const q1 = deckPoint(s0, lat, h1, pB)
  const q2 = deckPoint(s1, lat, h0, pC)
  const q3 = deckPoint(s1, lat, h1, pD)
  pushQuad(b, q0.x, q0.y, q0.z, q1.x, q1.y, q1.z, q2.x, q2.y, q2.z, q3.x, q3.y, q3.z, 0, v0, 1, v1)
}

// Box-like post: four crossed walls around (s, lat) so it reads from any angle.
function addPost(b: Batch, s: number, lat: number, h0: number, h1: number, halfLat: number, halfS: number, v0: number, v1: number) {
  addWall(b, s - halfS, s + halfS, lat + halfLat, h0, h1, v0, v1)
  addWall(b, s - halfS, s + halfS, lat - halfLat, h0, h1, v0, v1)
  // Cross walls across the road width.
  const a0 = deckPoint(s, lat - halfLat, h0, pA)
  const a1 = deckPoint(s, lat - halfLat, h1, pB)
  const a2 = deckPoint(s, lat + halfLat, h0, pC)
  const a3 = deckPoint(s, lat + halfLat, h1, pD)
  pushQuad(b, a0.x, a0.y, a0.z, a1.x, a1.y, a1.z, a2.x, a2.y, a2.z, a3.x, a3.y, a3.z, 0, v0, 1, v1)
  const b0 = deckPoint(s - halfS, lat - halfLat, h0, pA)
  const b1 = deckPoint(s - halfS, lat - halfLat, h1, pB)
  const b2 = deckPoint(s + halfS, lat - halfLat, h0, pC)
  const b3 = deckPoint(s + halfS, lat - halfLat, h1, pD)
  pushQuad(b, b0.x, b0.y, b0.z, b1.x, b1.y, b1.z, b2.x, b2.y, b2.z, b3.x, b3.y, b3.z, 0, v0, 1, v1)
}

// A ring ribbon around a frame given by right (rx..) and normal (nx..)
// vectors, used for loop rings, the dive portal and the helix pillar.
function addRing(b: Batch, cx: number, cy: number, cz: number,
  rx: number, ry: number, rz: number, nx: number, ny: number, nz: number,
  radius: number, thickness: number, segments: number, v0: number, v1: number, upperOnly = false) {
  const inner = radius - thickness
  const outer = radius + thickness
  for (let i = 0; i < segments; i++) {
    const a0 = (i / segments) * Math.PI * 2
    const a1 = ((i + 1) / segments) * Math.PI * 2
    const c0 = Math.cos(a0)
    const s0 = Math.sin(a0)
    const c1 = Math.cos(a1)
    const s1 = Math.sin(a1)
    if (upperOnly && (s0 + s1) * 0.5 < -0.25) continue
    const ox0 = cx + (rx * c0 + nx * s0) * outer
    const oy0 = cy + (ry * c0 + ny * s0) * outer
    const oz0 = cz + (rz * c0 + nz * s0) * outer
    const ix0 = cx + (rx * c0 + nx * s0) * inner
    const iy0 = cy + (ry * c0 + ny * s0) * inner
    const iz0 = cz + (rz * c0 + nz * s0) * inner
    const ox1 = cx + (rx * c1 + nx * s1) * outer
    const oy1 = cy + (ry * c1 + ny * s1) * outer
    const oz1 = cz + (rz * c1 + nz * s1) * outer
    const ix1 = cx + (rx * c1 + nx * s1) * inner
    const iy1 = cy + (ry * c1 + ny * s1) * inner
    const iz1 = cz + (rz * c1 + nz * s1) * inner
    const t0 = i / segments
    const t1 = (i + 1) / segments
    pushQuad(b,
      ox0, oy0, oz0,
      ix0, iy0, iz0,
      ox1, oy1, oz1,
      ix1, iy1, iz1,
      v0, t0, v1, t1)
  }
}

// Finish / start arch frame: right and normal from the track yaw at s.
function addTrackRing(b: Batch, s: number, radius: number, thickness: number, segments: number, upperOnly = false) {
  const p0 = pointAt(s - 1, layerPoints)
  const p1 = pointAt(s + 1, layerPoints)
  const p = pointAt(s, layerPoints)
  let tx = p1.x - p0.x
  let ty = p1.y - p0.y
  let tz = p1.z - p0.z
  const tl = Math.hypot(tx, ty, tz) || 1
  tx /= tl
  ty /= tl
  tz /= tl
  const rxx = Math.cos(p.yaw)
  const rzz = -Math.sin(p.yaw)
  // N = T x R, with R horizontal.
  let nx = ty * rzz - tz * 0
  let ny = tz * rxx - tx * rzz
  let nz = tx * 0 - ty * rxx
  const nl = Math.hypot(nx, ny, nz) || 1
  nx /= nl
  ny /= nl
  nz /= nl
  addRing(b, p.x, p.y + 0.1, p.z, rxx, 0, rzz, nx, ny, nz, radius, thickness, segments, 0, 0, upperOnly)
}

function addFlatRing(b: Batch, cx: number, y: number, cz: number, radius: number, thickness: number, segments: number) {
  addRing(b, cx, y, cz, 1, 0, 0, 0, 0, 1, radius, thickness, segments, 0, 0)
}

// Compact double-chevron road decal pointing along +s (optionally rotated by
// `yawRad`). Built from solid thick quads so it reads cleanly on dark asphalt
// in both High (bloom) and Low/reduced motion. Only the boost pads use it.
function addDoubleChevron(
  b: Batch,
  s: number,
  lat: number,
  h: number,
  width: number,
  stroke: number,
  yawRad = 0,
) {
  const halfW = width * 0.5
  const armDrop = width * 0.34
  const gap = width * 0.32
  const cosY = Math.cos(yawRad)
  const sinY = Math.sin(yawRad)
  for (let row = 0; row < 2; row++) {
    const zTip = (row === 0 ? 0.16 : -gap + 0.16) * width
    const zTail = zTip - armDrop
    for (const side of [-1, 1]) {
      const ax = 0
      const az = zTip
      const bx = side * halfW
      const bz = zTail
      const dx = bx - ax
      const dz = bz - az
      const len = Math.hypot(dx, dz) || 1
      // Outward thickness along the arm plus a small tip overlap so the two
      // arms meet cleanly at the apex without a V-notch.
      const nx = (-dz / len) * stroke * 0.5 * side
      const nz = (dx / len) * stroke * 0.5 * side
      const tipExt = -stroke * 0.35
      const sx0 = ax + (dx / len) * tipExt
      const sz0 = az + (dz / len) * tipExt
      const a0x = sx0 + nx
      const a0z = sz0 + nz
      const a1x = sx0 - nx
      const a1z = sz0 - nz
      const b0x = bx + nx
      const b0z = bz + nz
      const b1x = bx - nx
      const b1z = bz - nz
      const ra0x = a0x * cosY - a0z * sinY
      const ra0z = a0x * sinY + a0z * cosY
      const ra1x = a1x * cosY - a1z * sinY
      const ra1z = a1x * sinY + a1z * cosY
      const rb0x = b0x * cosY - b0z * sinY
      const rb0z = b0x * sinY + b0z * cosY
      const rb1x = b1x * cosY - b1z * sinY
      const rb1z = b1x * sinY + b1z * cosY
      const p0 = deckPoint(s + ra0z, lat + ra0x, h, pA)
      const p1 = deckPoint(s + ra1z, lat + ra1x, h, pB)
      const p2 = deckPoint(s + rb0z, lat + rb0x, h, pC)
      const p3 = deckPoint(s + rb1z, lat + rb1x, h, pD)
      pushQuad(b, p0.x, p0.y, p0.z, p1.x, p1.y, p1.z, p2.x, p2.y, p2.z, p3.x, p3.y, p3.z, 0, 0, 1, 1)
    }
  }
}

function makeMesh(scene: Scene, name: string, b: Batch, mat: StandardMaterial, parent: TransformNode): Mesh {
  const mesh = new Mesh(name, scene)
  mesh.parent = parent
  const normals: number[] = []
  for (let i = 0; i < b.positions.length; i += 3) normals.push(0, 1, 0)
  const data = new VertexData()
  data.positions = b.positions
  data.normals = normals
  data.uvs = b.uvs
  data.indices = b.indices
  data.applyToMesh(mesh)
  mesh.material = mat
  mesh.isPickable = false
  mesh.alwaysSelectAsActiveMesh = true
  return mesh
}

// --- Textures -------------------------------------------------------------
function hexRoadTexture(scene: Scene): DynamicTexture {
  const radius = 37
  // Draw at 2x resolution so fine hex strokes and circuit traces stay crisp
  // up close without thickening into bright ribbons under bilinear filtering.
  const width = 256
  const height = 222
  const texture = new DynamicTexture('neon track road texture', { width, height }, scene, true)
  const ctx = texture.getContext() as CanvasRenderingContext2D
  ctx.fillStyle = '#0C111B'
  ctx.fillRect(0, 0, width, height)
  const dx = Math.sqrt(3) * radius
  const dy = 1.5 * radius
  // Scale hex lattice cleanly to the 256x222 tile so both U and V edges meet
  // without a visible seam anywhere on the loop.
  const sx = width / (2 * dx)
  const sy = height / (2 * dy)
  ctx.lineWidth = 1.9
  ctx.strokeStyle = 'rgba(52, 84, 122, 0.16)'
  for (let row = -1; row <= 3; row++) {
    const cy = row * dy * sy
    const shift = row % 2 === 0 ? 0 : dx * 0.5
    for (let col = -1; col <= 3; col++) {
      const cx = (col * dx + shift) * sx
      ctx.beginPath()
      for (let k = 0; k < 6; k++) {
        const a = Math.PI / 6 + (k * Math.PI) / 3
        const px = cx + Math.cos(a) * radius * sx
        const py = cy + Math.sin(a) * radius * sy
        if (k === 0) ctx.moveTo(px, py)
        else ctx.lineTo(px, py)
      }
      ctx.closePath()
      ctx.stroke()
    }
  }
  // Bent circuit traces with connector dots; each trace exits at the exact same
  // X coordinate where it enters so adjacent tiles join seamlessly.
  const traceColor = 'rgba(48, 120, 148, 0.14)'
  ctx.strokeStyle = traceColor
  ctx.fillStyle = traceColor
  ctx.lineWidth = 1.8
  const traces: readonly [number, number, number, number, number, number][] = [
    [width * 0.22, 20, 0.24, 0.36, 0.66, 0.78],
    [width * 0.72, -20, 0.18, 0.30, 0.62, 0.74],
  ]
  for (const [x, jog, t0, t1, t2, t3] of traces) {
    ctx.beginPath()
    ctx.moveTo(x, 0)
    ctx.lineTo(x, height * t0)
    ctx.lineTo(x + jog, height * t1)
    ctx.lineTo(x + jog, height * t2)
    ctx.lineTo(x, height * t3)
    ctx.lineTo(x, height)
    ctx.stroke()
    ctx.beginPath()
    ctx.arc(x, height * t0, 2.2, 0, Math.PI * 2)
    ctx.fill()
    ctx.beginPath()
    ctx.arc(x + jog, height * t2, 2.2, 0, Math.PI * 2)
    ctx.fill()
  }
  texture.update()
  texture.wrapU = Texture.WRAP_ADDRESSMODE
  texture.wrapV = Texture.WRAP_ADDRESSMODE
  return texture
}

function radialMaskTexture(scene: Scene): DynamicTexture {
  const texture = new DynamicTexture('neon track radial mask', { width: 64, height: 64 }, scene, true)
  const ctx = texture.getContext() as CanvasRenderingContext2D
  const gradient = ctx.createRadialGradient(32, 32, 1, 32, 32, 31)
  gradient.addColorStop(0, 'rgba(0, 0, 0, 1)')
  gradient.addColorStop(0.55, 'rgba(0, 0, 0, 0.5)')
  gradient.addColorStop(1, 'rgba(0, 0, 0, 0)')
  ctx.fillStyle = gradient
  ctx.fillRect(0, 0, 64, 64)
  texture.hasAlpha = true
  texture.update()
  return texture
}

function edgeSpillTexture(scene: Scene): DynamicTexture {
  const w = 32
  const h = 4
  const texture = new DynamicTexture('neon track spill mask', { width: w, height: h }, scene, true)
  const ctx = texture.getContext() as CanvasRenderingContext2D
  // NullEngine (tests) has no real 2D canvas; skip the pixel write there.
  const img = typeof ctx.createImageData === 'function' ? ctx.createImageData(w, h) : null
  if (img) {
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const t = (x + 0.5) / w
        const a = Math.round(255 * 0.8 * Math.pow(t, 1.6))
        const at = (y * w + x) * 4
        img.data[at] = 0
        img.data[at + 1] = 0
        img.data[at + 2] = 0
        img.data[at + 3] = a
      }
    }
    ctx.putImageData(img, 0, 0)
  }
  texture.hasAlpha = true
  texture.update()
  return texture
}

// Trail mask: opaque at the wheel (v = 0), fading along the tail (v = 1) and
// soft at both edges (u = 0 and u = 1).
function trailMaskTexture(scene: Scene): DynamicTexture {
  const w = 32
  const h = 128
  const texture = new DynamicTexture('neon track trail mask', { width: w, height: h }, scene, true)
  const ctx = texture.getContext() as CanvasRenderingContext2D
  const img = typeof ctx.createImageData === 'function' ? ctx.createImageData(w, h) : null
  if (img) {
    for (let y = 0; y < h; y++) {
      const along = Math.min(1, y / 24)
      for (let x = 0; x < w; x++) {
        const t = (x + 0.5) / w
        const edge = Math.min(1, (1 - Math.abs(2 * t - 1)) * 8)
        const a = Math.round(255 * along * Math.max(0, edge))
        const at = (y * w + x) * 4
        img.data[at] = 0
        img.data[at + 1] = 0
        img.data[at + 2] = 0
        img.data[at + 3] = a
      }
    }
    ctx.putImageData(img, 0, 0)
  }
  texture.hasAlpha = true
  texture.update()
  return texture
}

// Moving rail-flow dashes, tiled along the lap (v).
function flowTexture(scene: Scene): DynamicTexture {
  const texture = new DynamicTexture('neon track flow texture', { width: 8, height: 64 }, scene, true)
  const ctx = texture.getContext() as CanvasRenderingContext2D
  ctx.clearRect(0, 0, 8, 64)
  const grad = ctx.createLinearGradient(0, 25, 0, 39)
  grad.addColorStop(0, 'rgba(255,255,255,0)')
  grad.addColorStop(0.25, 'rgba(255,255,255,0.9)')
  grad.addColorStop(0.75, 'rgba(255,255,255,0.9)')
  grad.addColorStop(1, 'rgba(255,255,255,0)')
  ctx.fillStyle = grad
  ctx.fillRect(1, 25, 6, 14)
  texture.hasAlpha = true
  texture.update()
  texture.wrapU = Texture.WRAP_ADDRESSMODE
  texture.wrapV = Texture.WRAP_ADDRESSMODE
  return texture
}

// Long speed streaks along both road edges, only while boosting.
function streakTexture(scene: Scene): DynamicTexture {
  const texture = new DynamicTexture('neon track streak texture', { width: 16, height: 64 }, scene, true)
  const ctx = texture.getContext() as CanvasRenderingContext2D
  ctx.clearRect(0, 0, 16, 64)
  ctx.fillStyle = 'rgba(255,255,255,0.9)'
  ctx.fillRect(3, 8, 2, 48)
  ctx.fillStyle = 'rgba(255,255,255,0.55)'
  ctx.fillRect(8, 22, 1.5, 34)
  ctx.fillStyle = 'rgba(255,255,255,0.75)'
  ctx.fillRect(12, 4, 1.5, 38)
  texture.hasAlpha = true
  texture.update()
  texture.wrapU = Texture.WRAP_ADDRESSMODE
  texture.wrapV = Texture.WRAP_ADDRESSMODE
  return texture
}

// A single bright band across v = 0.5, used to slide a collision wave along the lap.
function waveTexture(scene: Scene): DynamicTexture {
  const texture = new DynamicTexture('neon track wave texture', { width: 4, height: 128 }, scene, true)
  const ctx = texture.getContext() as CanvasRenderingContext2D
  ctx.clearRect(0, 0, 4, 128)
  for (let y = 0; y < 128; y++) {
    const t = Math.abs((y + 0.5) / 128 - 0.5) * 2
    const a = Math.max(0, 1 - t * 5.5)
    ctx.fillStyle = `rgba(255,255,255,${(a * a).toFixed(3)})`
    ctx.fillRect(0, y, 4, 1)
  }
  texture.hasAlpha = true
  texture.update()
  texture.wrapU = Texture.WRAP_ADDRESSMODE
  texture.wrapV = Texture.WRAP_ADDRESSMODE
  return texture
}

// Chequered finish strip: gold / white / carbon checks, distinct from the court lines.
function finishTexture(scene: Scene): DynamicTexture {
  const texture = new DynamicTexture('neon track finish texture', { width: 128, height: 64 }, scene, true)
  const ctx = texture.getContext() as CanvasRenderingContext2D
  const cols = 8
  const rows = 2
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const odd = (r + c) % 2 === 0
      ctx.fillStyle = odd ? '#F6FAFF' : '#0A101C'
      ctx.fillRect((c * 128) / cols, (r * 64) / rows, 128 / cols, 64 / rows)
    }
  }
  ctx.strokeStyle = NEON.gold
  ctx.lineWidth = 4
  ctx.strokeRect(2, 2, 124, 60)
  texture.update()
  return texture
}

function fireworkTexture(scene: Scene): DynamicTexture {
  const texture = new DynamicTexture('neon track firework texture', { width: 32, height: 32 }, scene, true)
  const ctx = texture.getContext() as CanvasRenderingContext2D
  const grad = ctx.createRadialGradient(16, 16, 0, 16, 16, 16)
  grad.addColorStop(0, 'rgba(255,255,255,1)')
  grad.addColorStop(0.35, 'rgba(255,255,255,0.8)')
  grad.addColorStop(1, 'rgba(255,255,255,0)')
  ctx.fillStyle = grad
  ctx.clearRect(0, 0, 32, 32)
  ctx.fillRect(0, 0, 32, 32)
  texture.hasAlpha = true
  texture.update()
  return texture
}

function signTexture(scene: Scene, name: string, label: string): DynamicTexture {
  const texture = new DynamicTexture(name, { width: 512, height: 112 }, scene, true)
  const ctx = texture.getContext() as CanvasRenderingContext2D
  ctx.clearRect(0, 0, 512, 112)
  ctx.fillStyle = 'rgba(4, 12, 26, 0.62)'
  ctx.fillRect(4, 4, 504, 104)
  ctx.strokeStyle = 'rgba(0, 229, 255, 0.9)'
  ctx.lineWidth = 5
  ctx.strokeRect(4, 4, 504, 104)
  ctx.fillStyle = '#9FF7FF'
  ctx.font = '700 54px system-ui, sans-serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(label, 256, 58, 470)
  texture.hasAlpha = true
  texture.update()
  return texture
}

function countdownTexture(scene: Scene): DynamicTexture {
  const texture = new DynamicTexture('neon track countdown', { width: 256, height: 128 }, scene, true)
  const ctx = texture.getContext() as CanvasRenderingContext2D
  ctx.clearRect(0, 0, 256, 128)
  texture.hasAlpha = true
  texture.update()
  return texture
}

function drawCountdown(texture: DynamicTexture, text: string) {
  const ctx = texture.getContext() as CanvasRenderingContext2D
  ctx.clearRect(0, 0, 256, 128)
  ctx.fillStyle = 'rgba(4, 12, 26, 0.55)'
  ctx.fillRect(6, 6, 244, 116)
  ctx.strokeStyle = 'rgba(0, 229, 255, 0.95)'
  ctx.lineWidth = 6
  ctx.strokeRect(6, 6, 244, 116)
  ctx.fillStyle = text === 'GO!' ? '#FFE36E' : '#B8FAFF'
  ctx.font = '900 84px system-ui, sans-serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(text, 128, 68, 220)
  texture.update()
}

// --- Materials ------------------------------------------------------------
function emissiveMaterial(scene: Scene, name: string, hex: string, gain: number): StandardMaterial {
  const mat = new StandardMaterial(name, scene)
  mat.diffuseColor = Color3.Black()
  mat.specularColor = Color3.Black()
  mat.emissiveColor = Color3.FromHexString(hex).scale(gain)
  mat.disableLighting = true
  mat.backFaceCulling = false
  return mat
}

function additiveMaskMaterial(scene: Scene, name: string, hex: string, mask: Texture, gain: number, baseAlpha = 1): StandardMaterial {
  const mat = new StandardMaterial(name, scene)
  mat.diffuseColor = Color3.Black()
  mat.specularColor = Color3.Black()
  mat.emissiveTexture = mask
  mat.opacityTexture = mask
  mat.emissiveColor = Color3.FromHexString(hex).scale(gain)
  mat.disableLighting = true
  mat.disableDepthWrite = true
  mat.backFaceCulling = false
  mat.alphaMode = Constants.ALPHA_ADD
  mat.alpha = baseAlpha
  return mat
}

function additiveColorMaterial(scene: Scene, name: string, hex: string, gain: number, alpha: number): StandardMaterial {
  const mat = new StandardMaterial(name, scene)
  mat.diffuseColor = Color3.Black()
  mat.specularColor = Color3.Black()
  mat.emissiveColor = Color3.FromHexString(hex).scale(gain)
  mat.disableLighting = true
  mat.disableDepthWrite = true
  mat.backFaceCulling = false
  mat.alphaMode = Constants.ALPHA_ADD
  mat.alpha = alpha
  return mat
}

function litMaterial(scene: Scene, name: string, hex: string): StandardMaterial {
  const mat = new StandardMaterial(name, scene)
  mat.diffuseColor = Color3.FromHexString(hex)
  mat.specularColor = new Color3(0.08, 0.1, 0.14)
  mat.specularPower = 48
  mat.backFaceCulling = false
  return mat
}

// Deterministic pseudo-random sequence for track-side décor.
function makeRng(seed: number) {
  let state = seed >>> 0
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0
    return state / 4294967296
  }
}

const TRAIL_SCRATCH: TrailInput = { speed: 0, boosting: false, drifting: false, underwater: false }

export function createNeonTrackLayer(
  scene: Scene,
  racers: readonly TransformNode[],
  accents: readonly string[],
  addGlow: AddGlow,
  removeGlow?: RemoveGlow,
  initialQuality: NeonQuality = 'high',
  coins: readonly Mesh[] = [],
  trackPoints: readonly TrackPoint[] = grandPrixPath,
  trackRollFn: (s: number) => number = rollAt,
): NeonTrackLayer {
  layerPoints = trackPoints
  layerRoll = trackRollFn
  deckFrames[0].s = NaN
  deckFrames[1].s = NaN
  const root = new TransformNode('neon track layer', scene)
  const coinRest = coins.map(coin => coin.rotationQuaternion?.clone())
  const lap = trackLength(trackPoints)
  const landmarks = trackLandmarks(lap, trackPoints)
  const isAlternateTrack = trackPoints !== grandPrixPath
  // Tile lengths divide the lap exactly so the hex grid, circuit traces and
  // moving rail lights join seamlessly across the start/finish seam.
  const roadTile = lap / Math.round(lap / 2.3)
  const flowTile = lap / Math.round(lap / 4.2)
  const streakTile = lap / Math.round(lap / 5.4)
  const accentList: string[] = []
  for (let i = 0; i < RACER_COUNT; i++) accentList.push(accents[i] ?? NEON.cyan)

  // --- Shared track materials ---------------------------------------------
  const roadMat = litMaterial(scene, 'neon track road', '#1B2330')
  roadMat.specularColor.setAll(0)
  const roadTex = hexRoadTexture(scene)
  roadTex.anisotropicFilteringLevel = 8
  roadMat.diffuseTexture = roadTex
  roadMat.transparencyMode = StandardMaterial.MATERIAL_OPAQUE
  // Keep the texture legible when the city sun is dimmed for Lantern Night.
  roadMat.emissiveTexture = roadTex
  roadMat.emissiveColor.setAll(0)

  const cyanMat = emissiveMaterial(scene, 'neon track cyan', NEON.cyan, 0.8)
  const lipCyanMat = emissiveMaterial(scene, 'neon track lip cyan', NEON.cyan, 0.95)
  const boostPadMat = emissiveMaterial(scene, 'neon track boost pad', '#33EEFF', 1.1)
  const violetMat = emissiveMaterial(scene, 'neon track violet', NEON.violet, 1.35)
  const goldMat = emissiveMaterial(scene, 'neon track gold', NEON.gold, 1.2)
  const railBaseMat = litMaterial(scene, 'neon track rail base', '#070C15')
  const deckSideMat = litMaterial(scene, 'neon track deck side', '#05080E')
  const filmMat = additiveMaskMaterial(scene, 'neon track energy film', NEON.cyan, flowTexture(scene), 0.25, 0.24)
  const spillTex = edgeSpillTexture(scene)
  const railStripeMat = emissiveMaterial(scene, 'neon rail top stripe', '#A8F6FF', 1.05)
  const spillMat = additiveMaskMaterial(scene, 'neon track spill', NEON.cyan, spillTex, 0.5)
  const flowTex = flowTexture(scene)
  const flowMat = additiveMaskMaterial(scene, 'neon track flow', '#E8F9FF', flowTex, 0.85, 0.9)
  const streakTex = streakTexture(scene)
  const streakMat = additiveMaskMaterial(scene, 'neon track streak', '#82bedb', streakTex, 0.78, 0)
  const waveTexA = waveTexture(scene)
  const waveTexB = waveTexture(scene)
  const waveMatA = additiveMaskMaterial(scene, 'neon track wave a', '#9FF3FF', waveTexA, 1.3, 0)
  const waveMatB = additiveMaskMaterial(scene, 'neon track wave b', '#9FF3FF', waveTexB, 1.3, 0)
  const moteTex = radialMaskTexture(scene)
  const moteMat = additiveMaskMaterial(scene, 'neon airborne sparks', '#A8C4D7', moteTex, 0.55, 0.58)
  const darkSolidMat = litMaterial(scene, 'neon track ruin solid', '#16202F')
  // StandardMaterial adds the emissive uniform to the emissive texture
  // (emissive = vEmissiveColor + texture.rgb), so a White uniform would wash
  // every textured emissive to solid white. Keep the uniform black and let
  // the drawn texture be the light.
  const finishMat = new StandardMaterial('neon track finish', scene)
  finishMat.diffuseColor = Color3.Black()
  finishMat.specularColor = Color3.Black()
  finishMat.emissiveTexture = finishTexture(scene)
  finishMat.disableLighting = true
  finishMat.backFaceCulling = false

  // --- Batches across the whole lap ---------------------------------------
  const roadBatch = newBatch()
  const trimBatch = newBatch()
  const spillBatch = newBatch()
  const railBaseBatch = newBatch()
  const railTopBatch = newBatch()
  const railGlowBatch = newBatch()
  const skirtBatch = newBatch()
  const flowBatch = newBatch()
  const streakBatch = newBatch()
  const waveBatch = newBatch()
  const lipBatch = newBatch()
  const boostPadBatch = newBatch()

  // The road is cut into slabs; the last slab ends exactly at the seam so the
  // texture and edge lines join without a gap.
  const kiteSeg = computeKiteSegment(trackPoints)
  const cuts = trackCuts(lap, trackPoints, trackRollFn)
  for (let i = 0; i < cuts.length - 1; i++) {
    const s0 = cuts[i]
    const s1 = cuts[i + 1]
    // Open-air flight gap: omit road surface, kerbs, rails, and energy strips from launch lip to water entry.
    if (isInKiteFlightGap((s0 + s1) * 0.5, kiteSeg)) continue
    const v0 = s0 / roadTile
    const v1 = s1 / roadTile
    // Match the edge spill's triangle splits so it stays above a twisted slab.
    for (let band = 1; band < ROAD_BANDS.length; band++) {
      const left = ROAD_BANDS[band - 1]
      const right = ROAD_BANDS[band]
      addStrip(roadBatch, s0, s1, left, right, ROAD_H, (left + ROAD_HALF) / roadTile, (right + ROAD_HALF) / roadTile, v0, v1)
    }
    // Cyan edge line on both deck edges, continuous round the lap.
    addStrip(trimBatch, s0, s1, EDGE_LINE_IN, ROAD_HALF, EDGE_H, 0, 1, s0, s1)
    addStrip(trimBatch, s0, s1, -ROAD_HALF, -EDGE_LINE_IN, EDGE_H, 0, 1, s0, s1)
    // Light spilling inward from each edge tube across the graphite.
    addStrip(spillBatch, s0, s1, SPILL_IN, EDGE_LINE_IN, SPILL_H, 0, 1, s0, s1)
    addStrip(spillBatch, s0, s1, -EDGE_LINE_IN, -SPILL_IN, SPILL_H, 1, 0, s0, s1)
    // Three-layer rail: dark metal base, translucent energy film, neon top bar.
    addWall(railBaseBatch, s0, s1, RAIL_BASE_LAT, ROAD_H, RAIL_TOP_H - 0.05, s0 / 2.4, s1 / 2.4)
    addWall(railBaseBatch, s0, s1, -RAIL_BASE_LAT, ROAD_H, RAIL_TOP_H - 0.05, s0 / 2.4, s1 / 2.4)
    addStrip(railTopBatch, s0, s1, -ROAD_HALF - 0.188, -ROAD_HALF + 0.025, RAIL_TOP_H, 0, 1, s0, s1)
    addStrip(railTopBatch, s0, s1, ROAD_HALF - 0.025, ROAD_HALF + 0.188, RAIL_TOP_H, 0, 1, s0, s1)
    // Outer rail face and under-deck underline: the glowing edges the track
    // shows from the plaza and from the elevated helices seen from below.
    addWall(railGlowBatch, s0, s1, RAIL_OUT, RAIL_GLOW_H0, RAIL_TOP_H, s0 / 2.4, s1 / 2.4)
    addWall(railGlowBatch, s0, s1, -RAIL_OUT, RAIL_GLOW_H0, RAIL_TOP_H, s0 / 2.4, s1 / 2.4)
    addWall(railGlowBatch, s0, s1, SKIRT_LAT, UNDER_H0, UNDER_H1, s0 / 2.4, s1 / 2.4)
    addWall(railGlowBatch, s0, s1, -SKIRT_LAT, UNDER_H0, UNDER_H1, s0 / 2.4, s1 / 2.4)
    // Near-black skirt hides the grey deck side and girder from outside.
    addWall(skirtBatch, s0, s1, SKIRT_LAT, UNDER_H1, ROAD_H, s0 / 2.4, s1 / 2.4)
    addWall(skirtBatch, s0, s1, -SKIRT_LAT, UNDER_H1, ROAD_H, s0 / 2.4, s1 / 2.4)
    // Chasers ride above the rail and move toward the player.
    addStrip(flowBatch, s0, s1, FLOW_IN, RAIL_OUT, RAIL_TOP_H + 0.012, 0, 1, s0 / flowTile, s1 / flowTile)
    addStrip(flowBatch, s0, s1, -RAIL_OUT, -FLOW_IN, RAIL_TOP_H + 0.012, 0, 1, s0 / flowTile, s1 / flowTile)
    addStrip(streakBatch, s0, s1, STREAK_IN, STREAK_OUT, EDGE_H + 0.006, 0, 1, s0 / streakTile, s1 / streakTile)
    addStrip(streakBatch, s0, s1, -STREAK_OUT, -STREAK_IN, EDGE_H + 0.006, 0, 1, s0 / streakTile, s1 / streakTile)
    // Collision wave slides over the rail top and edge line.
    addStrip(waveBatch, s0, s1, ROAD_HALF - 0.02, RAIL_OUT, WAVE_H, 0, 1, s0 / lap, s1 / lap)
    addStrip(waveBatch, s0, s1, -RAIL_OUT, -(ROAD_HALF - 0.02), WAVE_H, 0, 1, s0 / lap, s1 / lap)
  }

  // Boost-pad chevrons are the only arrows painted on the road; turn and
  // hazard reads come from the road edges, rocks and their beacon lights.
  for (const strip of tailwindStrips(trackPoints)) {
    for (const offset of [-1.9, 0, 1.9]) {
      addDoubleChevron(boostPadBatch, strip.s + offset, strip.lat, CHEVRON_H + 0.002, BOOST_CHEVRON_WIDTH, BOOST_CHEVRON_STROKE)
    }
  }

  // --- Helix Core: energy pillar and rings at the helix centre ------------
  const pillarBatch = newBatch()
  {
    const cx = landmarks.helixCentre.x
    const cz = landmarks.helixCentre.z
    const y0 = landmarks.helixMinY - 5
    const y1 = landmarks.helixMaxY + 3.5
    const hw = 0.42
    // Two crossed vertical beams.
    pushQuad(pillarBatch, cx - hw, y0, cz, cx + hw, y0, cz, cx - hw, y1, cz, cx + hw, y1, cz, 0, 0, 1, 1)
    pushQuad(pillarBatch, cx, y0, cz - hw, cx, y0, cz + hw, cx, y1, cz - hw, cx, y1, cz + hw, 0, 0, 1, 1)
    for (let k = 0; k < 6; k++) {
      const y = y0 + ((y1 - y0) * (k + 0.6)) / 6.4
      addFlatRing(pillarBatch, cx, y, cz, 2.4 + k * 0.42, 0.11, 22)
    }
  }

  // --- Gravity Tunnel: concentric rings ending bright at 512..520m (before 526m) ---
  // A hoop can pass in front of the chase camera as it follows the bank.
  // Additive light keeps the vehicle and the route visible through the hoop.
  const tunnelMat = additiveColorMaterial(scene, 'neon track tunnel light', NEON.cyan, 0.9, 0.22)
  const ringBatch = newBatch()
  const tunnelCap = Math.min(landmarks.loopEnd, 510)
  for (let s = landmarks.loopStart; s <= tunnelCap; s += 10) {
    addTrackRing(ringBatch, s, ROAD_HALF + 0.95, 0.045, 20)
  }
  for (let k = 0; k < 3; k++) {
    addTrackRing(ringBatch, 512 + k * 4, ROAD_HALF + 0.7 + k * 0.45, 0.045, 22)
  }

  // --- Dive Portal: massive launch gate at the broken ramp lip + mid-air arc hoops + splashdown portal ---
  const portalMat = additiveColorMaterial(scene, 'neon track portal light', NEON.violet, 1.05, 0.36)
  const portalSections: { s: number; batch: Batch }[] = []
  const portalSection = (s: number) => {
    const batch = newBatch()
    portalSections.push({ s, batch })
    return batch
  }
  const ruinBatch = newBatch()
  {
    const gStart = kiteSeg.gapStartS
    const portalBatch = portalSection(gStart)
    const gp = pointAt(gStart, trackPoints)
    const rx = Math.cos(gp.yaw)
    const rz = -Math.sin(gp.yaw)
    const fx = Math.sin(gp.yaw)
    const fz = Math.cos(gp.yaw)
    const pHalf = ROAD_HALF + 0.65
    const archTopY = gp.y + 5.6
    // Keep the launch edges legible without opaque pylon faces crossing the
    // view from the adjacent hairpin.
    for (const side of [-1, 1]) {
      const px = gp.x + rx * side * pHalf
      const pz = gp.z + rz * side * pHalf
      const bx = px - fx * 0.58
      const bz = pz - fz * 0.58
      pushQuad(portalBatch, bx - rx * 0.14, gp.y - 1.2, bz - rz * 0.14, bx + rx * 0.14, gp.y - 1.2, bz + rz * 0.14, bx - rx * 0.14, archTopY, bz - rz * 0.14, bx + rx * 0.14, archTopY, bz + rz * 0.14, 0, 0, 1, 1)
    }
    // Sweeping curved glowing launch arch spanning the pylons, crowned at gp.y + 4.25m so it
    // stays clearly inside the portrait 375x844 FOV when approaching s=522..526.9m.
    const archSegs = 16
    const archSpringY = gp.y + 2.0
    const archPeakY = gp.y + 4.25
    const archThick = 0.14
    const axOff = -fx * 0.22
    const azOff = -fz * 0.22
    for (let k = 0; k < archSegs; k++) {
      const t0 = k / archSegs
      const t1 = (k + 1) / archSegs
      const u0 = -1 + t0 * 2
      const u1 = -1 + t1 * 2
      const x0 = gp.x + rx * u0 * pHalf + axOff, z0 = gp.z + rz * u0 * pHalf + azOff
      const x1 = gp.x + rx * u1 * pHalf + axOff, z1 = gp.z + rz * u1 * pHalf + azOff
      const y0 = archSpringY + (archPeakY - archSpringY) * (1 - u0 * u0)
      const y1 = archSpringY + (archPeakY - archSpringY) * (1 - u1 * u1)
      pushQuad(portalBatch, x0, y0 - archThick, z0, x1, y1 - archThick, z1, x0, y0 + archThick, z0, x1, y1 + archThick, z1, 0, 0, 1, 1)
    }
    // Inner glowing portal shoulder fins framing the center lane for portrait readability.
    for (const side of [-1, 1]) {
      const fLat = side * 1.45
      const u = fLat / pHalf
      const finTop = archSpringY + (archPeakY - archSpringY) * (1 - u * u) - 0.1
      const finBot = gp.y + 2.6
      const bx = gp.x + rx * fLat + axOff
      const bz = gp.z + rz * fLat + azOff
      pushQuad(portalBatch, bx - rx * 0.11, finBot, bz - rz * 0.11, bx + rx * 0.11, finBot, bz + rz * 0.11, bx - rx * 0.11, finTop, bz - rz * 0.11, bx + rx * 0.11, finTop, bz + rz * 0.11, 0, 0, 1, 1)
    }
    // Crisp glowing launch-lip threshold bar marking the exact break in the road deck.
    const lipY = gp.y + ROAD_H + 0.008
    pushQuad(lipBatch, gp.x - rx * ROAD_HALF, lipY, gp.z - rz * ROAD_HALF, gp.x + rx * ROAD_HALF, lipY, gp.z + rz * ROAD_HALF, gp.x - rx * ROAD_HALF - fx * 0.28, lipY, gp.z - rz * ROAD_HALF - fz * 0.28, gp.x + rx * ROAD_HALF - fx * 0.28, lipY, gp.z + rz * ROAD_HALF - fz * 0.28, 0, 0, 1, 1)
    // Three elevated mid-air sky hoops framing the actual soaring flight arc over open water.
    const arcSpan = kiteSeg.gapEndS - kiteSeg.gapStartS
    for (const frac of [0.22, 0.48, 0.74]) {
      const hs = kiteSeg.gapStartS + arcSpan * frac
      const portalBatch = portalSection(hs)
      const hp = pointAt(hs, trackPoints)
      const hLift = kiteFlightLift(hs, kiteSeg)
      const hrx = Math.cos(hp.yaw), hrz = -Math.sin(hp.yaw)
      const radius = ROAD_HALF + 1.55
      const segs = 22
      const cy = hp.y + hLift + 0.95
      const hw = 0.09
      for (let k = 0; k < segs; k++) {
        const a0 = (k / segs) * Math.PI * 2
        const a1 = ((k + 1) / segs) * Math.PI * 2
        const x0 = hp.x + hrx * Math.cos(a0) * radius, y0 = cy + Math.sin(a0) * radius, z0 = hp.z + hrz * Math.cos(a0) * radius
        const x1 = hp.x + hrx * Math.cos(a1) * radius, y1 = cy + Math.sin(a1) * radius, z1 = hp.z + hrz * Math.cos(a1) * radius
        const rIn = radius - hw
        const xi0 = hp.x + hrx * Math.cos(a0) * rIn, yi0 = cy + Math.sin(a0) * rIn, zi0 = hp.z + hrz * Math.cos(a0) * rIn
        const xi1 = hp.x + hrx * Math.cos(a1) * rIn, yi1 = cy + Math.sin(a1) * rIn, zi1 = hp.z + hrz * Math.cos(a1) * rIn
        pushQuad(portalBatch, xi0, yi0, zi0, xi1, yi1, zi1, x0, y0, z0, x1, y1, z1, 0, 0, 1, 1)
      }
    }
    // Crisp landing threshold bar at the touchdown deck edge (gapEndS).
    const lp = pointAt(kiteSeg.gapEndS, trackPoints)
    const lrx = Math.cos(lp.yaw), lrz = -Math.sin(lp.yaw)
    const lfx = Math.sin(lp.yaw), lfz = Math.cos(lp.yaw)
    const landY = lp.y + ROAD_H + 0.008
    pushQuad(lipBatch, lp.x - lrx * ROAD_HALF, landY, lp.z - lrz * ROAD_HALF, lp.x + lrx * ROAD_HALF, landY, lp.z + lrz * ROAD_HALF, lp.x - lrx * ROAD_HALF + lfx * 0.28, landY, lp.z - lrz * ROAD_HALF + lfz * 0.28, lp.x + lrx * ROAD_HALF + lfx * 0.28, landY, lp.z + lrz * ROAD_HALF + lfz * 0.28, 0, 0, 1, 1)
  }
  addTrackRing(portalSection(landmarks.diveS), landmarks.diveS, ROAD_HALF + 1.4, 0.17, 26, true)
  addTrackRing(portalSection(landmarks.diveS - 3), landmarks.diveS - 3, ROAD_HALF + 1.9, 0.08, 26, true)
  addTrackRing(portalSection(landmarks.diveS + 2.5), landmarks.diveS + 2.5, ROAD_HALF + 1.1, 0.09, 26, true)

  // Signature spectacle for Sky Serpent: giant glowing Aurora Arch Rings framing
  // the banked S-chicanes, Twin Mega-Helix climb, and Triple-Wave Roller Coaster.
  if (isAlternateTrack) {
    const archStep = lap / 18
    for (let i = 1; i < 18; i++) {
      const s = i * archStep
      if (isInKiteFlightGap(s, kiteSeg) || s < 18 || s > lap - 18) continue
      const target = i % 3 === 0 ? portalSection(s) : ringBatch
      addTrackRing(target, s, ROAD_HALF + 2.35, i % 3 === 0 ? 0.14 : 0.09, 24, true)
    }
  }

  // World signifiers for trick jump crests (Solar Gold arches) and seabed shortcut entrance.
  const trickArchBatch = newBatch()
  for (const zone of trickZones(trackPoints)) {
    if (zone.label !== 'crest' || isInKiteFlightGap(zone.s, kiteSeg)) continue
    addTrackRing(trickArchBatch, zone.s, ROAD_HALF + 1.55, 0.11, 20, true)
  }
  if (!isAlternateTrack) {
    const shortcut = seabedShortcutRange(trackPoints)
    addPost(trickArchBatch, shortcut.startS, shortcut.minLat, ROAD_H, 2.4, 0.12, 0.14, 0, 1)
    addPost(trickArchBatch, shortcut.startS, ROAD_HALF - 0.1, ROAD_H, 2.4, 0.12, 0.14, 0, 1)
  }

  // --- Abyss Circuit: glowing coral, fish and tech ruins -------------------
  const coralCyanBatch = newBatch()
  const coralVioletBatch = newBatch()
  const coralGoldBatch = newBatch()
  {
    const rnd = makeRng(0x5eed1234)
    let step = 0
    for (let s = landmarks.abyssStart + 4; s <= landmarks.abyssEnd - 4; s += 3.6, step++) {
      const p = pointAt(s, trackPoints)
      const yaw = p.yaw
      const rx = Math.cos(yaw)
      const rz = -Math.sin(yaw)
      const fx = Math.sin(yaw)
      const fz = Math.cos(yaw)
      const side = step % 2 === 0 ? 1 : -1
      // Keep +lat 643..686 clear for the seabed shortcut approach.
      if (side > 0 && s >= 643 && s <= 686) continue
      // Coral cluster: three crossed low glowing fronds.
      const lat = side * (ROAD_HALF + 1.0 + rnd() * 2.8)
      const hBase = -1.7 + rnd() * 1.5
      const base = deckPoint(s, lat, hBase, pA)
      const bx = base.x
      const by = base.y
      const bz = base.z
      const pick = rnd()
      const batch = pick < 0.5 ? coralCyanBatch : pick < 0.78 ? coralVioletBatch : coralGoldBatch
      for (let k = 0; k < 3; k++) {
        const w = 0.07 + rnd() * 0.07
        const h = 0.42 + rnd() * 0.55
        const lean = (rnd() - 0.5) * 0.5
        // Frond along the road direction and across it.
        pushQuad(batch, bx - rx * w, by, bz - rz * w, bx + rx * w, by, bz + rz * w,
          bx + fx * lean, by + h, bz + fz * lean, bx + rx * w * 0.4, by + h, bz + rz * w * 0.4, 0, 0, 1, 1)
        pushQuad(batch, bx - fx * w, by, bz - fz * w, bx + fx * w, by, bz + fz * w,
          bx + fx * lean, by + h, bz + fz * lean, bx + fx * w * 0.4 + rx * w * 0.2, by + h, bz + fx * w * 0.4 + rz * w * 0.2, 0, 0, 1, 1)
      }
      // Tech ruin every fifth step on the opposite side: dark monolith with a
      // cyan energy seam.
      if (step % 5 === 0) {
        const ruinLat = -side * (ROAD_HALF + 2.1 + rnd() * 1.4)
        const ruinH = 2.2 + rnd() * 1.8
        const ruinW = 0.32 + rnd() * 0.22
        const ruinBase = deckPoint(s, ruinLat, -1.4, pC)
        const ux = ruinBase.x
        const uy = ruinBase.y
        const uz = ruinBase.z
        pushQuad(ruinBatch, ux - rx * ruinW, uy, uz - rz * ruinW, ux + rx * ruinW, uy, uz + rz * ruinW,
          ux - rx * ruinW * 0.8, uy + ruinH, uz - rz * ruinW * 0.8, ux + rx * ruinW * 0.8, uy + ruinH, uz + rz * ruinW * 0.8, 0, 0, 1, 1)
        pushQuad(ruinBatch, ux - fx * ruinW, uy, uz - fz * ruinW, ux + fx * ruinW, uy, uz + fz * ruinW,
          ux - fx * ruinW * 0.8, uy + ruinH, uz - fz * ruinW * 0.8, ux + fx * ruinW * 0.8, uy + ruinH, uz + fz * ruinW * 0.8, 0, 0, 1, 1)
        // Energy seam on the track-facing side.
        const inner = ruinLat - Math.sign(ruinLat) * ruinW * 0.9
        const seam = deckPoint(s, inner, -1.3, pD)
        const sx = seam.x
        const sy = seam.y
        const sz = seam.z
        pushQuad(coralCyanBatch, sx - fx * 0.06, sy, sz - fz * 0.06, sx + fx * 0.06, sy, sz + fz * 0.06,
          sx + fx * 0.06 * 0.7, sy + ruinH * 0.85, sz + fz * 0.06 * 0.7, sx - fx * 0.06 * 0.7, sy + ruinH * 0.85, sz - fz * 0.06 * 0.7, 0, 0, 1, 1)
      }
    }
  }

  // --- Ambient energy motes (High tier only) -------------------------------
  const moteBatch = newBatch()
  {
    const rnd = makeRng(0x0f1e2d3c)
    for (let i = 0; i < 180; i++) {
      const s = (i / 180) * lap + rnd() * 3
      // Clear ambient background motes through 520..548m so wind cues stay crisp.
      if (s >= 520 && s <= 548) continue
      const lat = (rnd() * 2 - 1) * (ROAD_HALF + 2.1)
      const h = 0.7 + rnd() * 2.8
      const p = deckPoint(s, lat, h, pA)
      const w = 0.025 + rnd() * 0.025
      const z = Math.sin(s) * w
      pushQuad(moteBatch, p.x - w, p.y - w, p.z - z, p.x + w, p.y - w, p.z + z,
        p.x - w * 2.6, p.y + w * 3.4, p.z - z, p.x + w * 0.1, p.y + w * 3.4, p.z + z, 0, 1, 0, 1)
    }
  }

  // --- Start / finish gate -------------------------------------------------
  const gateP = pointAt(0, trackPoints)
  const gateBatch = newBatch()
  {
    // Side markers frame the seam without crossing the chase-camera sightline.
    addPost(gateBatch, 0, ROAD_HALF + 0.65, ROAD_H, 3.7, 0.16, 0.26, 0, 1)
    addPost(gateBatch, 0, -(ROAD_HALF + 0.65), ROAD_H, 3.7, 0.16, 0.26, 0, 1)
    // Outer light fins either side of the arch.
    addPost(gateBatch, 0, ROAD_HALF + 1.15, 0.9, 3.2, 0.1, 0.1, 0, 1)
    addPost(gateBatch, 0, -(ROAD_HALF + 1.15), 0.9, 3.2, 0.1, 0.1, 0, 1)
  }
  const finishBatch = newBatch()
  addStrip(finishBatch, -0.7, 0.7, -ROAD_HALF, ROAD_HALF, ROAD_H + 0.004, 0, 1, 0, 1)
  // Start grid stripe just behind the grid slots.
  addStrip(trimBatch, -0.95, -0.8, -ROAD_HALF, ROAD_HALF, EDGE_H - 0.008, 0, 1, 0, 1)

  // --- Build the shared track meshes --------------------------------------
  const make = (name: string, b: Batch, mat: StandardMaterial) => makeMesh(scene, name, b, mat, root)
  const roadMesh = make('neon track road', roadBatch, roadMat)
  const trimMesh = make('neon track trim', trimBatch, cyanMat)
  const spillMesh = make('neon track spill', spillBatch, spillMat)
  const railBaseMesh = make('neon track rail base', railBaseBatch, railBaseMat)
  const railTopMesh = make('neon track rail top', railTopBatch, railStripeMat)
  const flowMesh = make('neon track flow', flowBatch, flowMat)
  const streakMesh = make('neon track streak', streakBatch, streakMat)
  const waveMeshA = make('neon track wave a', waveBatch, waveMatA)
  const waveMeshB = make('neon track wave b', waveBatch, waveMatB)
  const lipMesh = make('neon track lips', lipBatch, lipCyanMat)
  const boostPadMesh = make('neon track boost pads', boostPadBatch, boostPadMat)
  const pillarMesh = make('neon track helix pillar', pillarBatch, violetMat)
  const ringMesh = make('neon track loop rings', ringBatch, tunnelMat)
  const trickArchMesh = make('neon track trick arches', trickArchBatch, goldMat)
  void trickArchMesh
  const portalMeshes = portalSections.map(({ s, batch }, index) => {
    const p = pointAt(s, trackPoints)
    const mesh = make(`neon track dive portal ${index}`, batch, portalMat)
    const before = index < 4 ? p : pointAt(s - 1, trackPoints)
    const after = index < 4 ? p : pointAt(s + 1, trackPoints)
    const length = index < 4 ? 1 : Math.hypot(after.x - before.x, after.y - before.y, after.z - before.z)
    return {
      mesh, x: p.x, y: p.y, z: p.z,
      nx: index < 4 ? Math.sin(p.yaw) : (after.x - before.x) / length,
      ny: (after.y - before.y) / length,
      nz: index < 4 ? Math.cos(p.yaw) : (after.z - before.z) / length,
    }
  })
  const coralCyanMesh = make('neon track coral cyan', coralCyanBatch, cyanMat)
  const coralVioletMesh = make('neon track coral violet', coralVioletBatch, violetMat)
  const coralGoldMesh = make('neon track coral gold', coralGoldBatch, goldMat)
  const ruinMesh = make('neon track ruins', ruinBatch, darkSolidMat)
  const moteMesh = make('neon track motes', moteBatch, moteMat)
  const gateMesh = make('neon track gate', gateBatch, cyanMat)
  const finishMesh = make('neon track finish strip', finishBatch, finishMat)
  const railGlowMesh = make('neon track rail glow', railGlowBatch, cyanMat)
  const skirtMesh = make('neon track skirt', skirtBatch, deckSideMat)

  // Energy film is built after its texture exists; keep it as a separate batch
  // so the wall helper above can stay simple.
  const filmBatch = newBatch()
  for (let i = 0; i < cuts.length - 1; i++) {
    const s0 = cuts[i]
    const s1 = cuts[i + 1]
    addWall(filmBatch, s0, s1, FILM_LAT, 0.2, RAIL_TOP_H - 0.06, s0 / 3.1, s1 / 3.1)
    addWall(filmBatch, s0, s1, -FILM_LAT, 0.2, RAIL_TOP_H - 0.06, s0 / 3.1, s1 / 3.1)
  }
  const filmMesh = make('neon track energy film', filmBatch, filmMat)

  // --- Hologram signs, countdown and gate window ---------------------------
  const signMeshes: Mesh[] = []
  const signMats: StandardMaterial[] = []
  const signTextures: DynamicTexture[] = []
  for (const sign of trackSigns(lap, trackPoints)) {
    const p = pointAt(sign.s, trackPoints)
    const tex = signTexture(scene, `neon track sign ${sign.id}`, sign.label)
    const mat = new StandardMaterial(`neon track sign mat ${sign.id}`, scene)
    mat.diffuseColor = Color3.Black()
    mat.specularColor = Color3.Black()
    mat.emissiveTexture = tex
    mat.disableLighting = true
    mat.disableDepthWrite = true
    mat.backFaceCulling = false
    mat.alphaMode = Constants.ALPHA_ADD
    mat.alpha = 0.9
    const plane = CreatePlane(`neon track sign ${sign.id}`, { width: 3.4, height: 0.74 }, scene)
    plane.parent = root
    const at = deckPoint(sign.s, 0, 4.35, pD)
    plane.position.set(at.x, at.y, at.z)
    plane.rotation.y = p.yaw + Math.PI
    plane.material = mat
    plane.isPickable = false
    plane.setEnabled(false)
    signMeshes.push(plane)
    signMats.push(mat)
    signTextures.push(tex)
  }
  const countTex = countdownTexture(scene)
  const countMat = new StandardMaterial('neon track countdown mat', scene)
  countMat.diffuseColor = Color3.Black()
  countMat.specularColor = Color3.Black()
  countMat.emissiveTexture = countTex
  countMat.disableLighting = true
  countMat.disableDepthWrite = true
  countMat.backFaceCulling = false
  countMat.alphaMode = Constants.ALPHA_ADD
  countMat.alpha = 0
  const countWidth = 2.5
  const countHeight = 1.25
  const countPlane = CreatePlane('neon track countdown', { width: countWidth, height: countHeight }, scene)
  countPlane.parent = root
  {
    // Clear the start gantry crossbeam (top 5.02), pink trim (top 5.095), and chequered board (top 4.84)
    // while sitting slightly camera-side so 3/2/1/GO! read cleanly in both portrait and landscape.
    const at = deckPoint(-0.25, 0, 5.85, pD)
    countPlane.position.set(at.x, gateP.y + 5.85, at.z)
    countPlane.rotation.y = gateP.yaw + Math.PI
    countPlane.material = countMat
    countPlane.isPickable = false
    countPlane.setEnabled(false)
  }

  // --- Digital fireworks at the Victory Gate ------------------------------
  const fwTex = fireworkTexture(scene)
  const fwMats = [
    additiveMaskMaterial(scene, 'neon track firework cyan', NEON.cyan, fwTex, 2.4),
    additiveMaskMaterial(scene, 'neon track firework gold', NEON.gold, fwTex, 2.4),
    additiveMaskMaterial(scene, 'neon track firework violet', NEON.violet, fwTex, 2.4),
  ]
  const fwMeshes: Mesh[] = []
  for (let i = 0; i < FIREWORK_COUNT; i++) {
    const mesh = CreatePlane(`neon track firework ${i}`, { size: 0.62 }, scene)
    mesh.parent = root
    mesh.material = fwMats[i % 3]
    mesh.billboardMode = Mesh.BILLBOARDMODE_ALL
    mesh.isPickable = false
    mesh.setEnabled(false)
    fwMeshes.push(mesh)
  }
  const fwX = new Float32Array(FIREWORK_COUNT)
  const fwY = new Float32Array(FIREWORK_COUNT)
  const fwZ = new Float32Array(FIREWORK_COUNT)
  const fwVX = new Float32Array(FIREWORK_COUNT)
  const fwVY = new Float32Array(FIREWORK_COUNT)
  const fwVZ = new Float32Array(FIREWORK_COUNT)
  const fwDelay = new Float32Array(FIREWORK_COUNT)
  const fwMax = new Float32Array(FIREWORK_COUNT)
  let fwStart = -1

  // --- Per-racer effects and trails ---------------------------------------
  const radialMask = radialMaskTexture(scene)
  const trailMask = trailMaskTexture(scene)
  const trailMats: StandardMaterial[] = []
  const bounceMats: StandardMaterial[] = []
  const pulseMats: StandardMaterial[] = []
  const ringMats: StandardMaterial[] = []
  const driftMats: StandardMaterial[] = []
  const arcMats: StandardMaterial[] = []
  const accentR = new Float32Array(RACER_COUNT)
  const accentG = new Float32Array(RACER_COUNT)
  const accentB = new Float32Array(RACER_COUNT)
  const bounceMeshes: Mesh[] = []
  const pulseMeshes: Mesh[] = []
  const driftMeshes: Mesh[] = []
  const perfectMeshes: Mesh[] = []
  const releaseMeshes: Mesh[] = []
  const arcMeshes: Mesh[] = []
  const tierR = new Float32Array(DRIFT_TIERS.length)
  const tierG = new Float32Array(DRIFT_TIERS.length)
  const tierB = new Float32Array(DRIFT_TIERS.length)
  for (let k = 0; k < DRIFT_TIERS.length; k++) {
    const c = Color3.FromHexString(DRIFT_TIERS[k])
    tierR[k] = c.r
    tierG[k] = c.g
    tierB[k] = c.b
  }
  const scratchColor = new Color3()

  // Small fan of drift rays attached to the chair (local space: x right, y up,
  // z along the nose). Built once per racer and recoloured per drift tier.
  function driftRayBatch(): Batch {
    const b = newBatch()
    for (const side of [-1, 1]) {
      for (let k = 0; k < 3; k++) {
        const rootX = side * 0.38
        const rootZ = 0.06
        const len = 0.45 + k * 0.18
        const spread = (k - 1) * 0.16
        const w = 0.035
        const tipX = rootX + side * (0.12 + spread) + spread * 0.4
        const tipZ = rootZ - len
        pushQuad(b,
          rootX + w, 0.04, rootZ,
          rootX - w, 0.04, rootZ,
          tipX + w * 0.3, 0.04 + k * 0.02, tipZ,
          tipX - w * 0.3, 0.04 + k * 0.02, tipZ,
          0, 0, 1, 0)
      }
    }
    return b
  }
  function arcBatch(): Batch {
    const b = newBatch()
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2
      const x0 = Math.cos(a) * 0.12
      const z0 = Math.sin(a) * 0.12
      const x1 = Math.cos(a + 0.9) * 0.62
      const z1 = Math.sin(a + 0.9) * 0.62
      const y = 0.25 + (k % 3) * 0.16
      const w = 0.04
      pushQuad(b, x0, y, z0, x0 + w, y, z0 + w, x1, y + 0.14, z1, x1 + w, y + 0.14, z1 + w, 0, 0, 1, 1)
    }
    return b
  }

  for (let i = 0; i < racers.length && i < RACER_COUNT; i++) {
    const accent = accentList[i]
    const c = Color3.FromHexString(accent)
    accentR[i] = c.r
    accentG[i] = c.g
    accentB[i] = c.b
    const bounceMat = additiveMaskMaterial(scene, `neon track bounce ${i}`, accent, radialMask, 0.52, 0.66)
    const trailMat = additiveMaskMaterial(scene, `neon track trail ${i}`, accent, trailMask, i === 0 ? 0.9 : 0.53)
    const pulseMat = additiveColorMaterial(scene, `neon track pulse ${i}`, accent, 1.5, 0)
    const ringMat = emissiveMaterial(scene, `neon track ring ${i}`, accent, 1.7)
    const driftMat = additiveMaskMaterial(scene, `neon track drift ${i}`, DRIFT_TIERS[0], trailMask, 0.72)
    const arcMat = additiveMaskMaterial(scene, `neon track arc ${i}`, '#91c6e5', trailMask, 0.75)
    bounceMats.push(bounceMat)
    trailMats.push(trailMat)
    pulseMats.push(pulseMat)
    ringMats.push(ringMat)
    driftMats.push(driftMat)
    arcMats.push(arcMat)

    const bounce = CreateGround(`neon track bounce ${i}`, { width: 2.1, height: 2.5 }, scene)
    bounce.parent = racers[i]
    bounce.position.set(0, 0.17, -0.04)
    bounce.material = bounceMat
    bounce.isPickable = false
    bounce.setEnabled(false)
    bounceMeshes.push(bounce)

    const pulse = CreateTorus(`neon track pulse ${i}`, { diameter: 0.5, thickness: 0.035, tessellation: 14 }, scene)
    pulse.parent = racers[i]
    pulse.position.set(0, 0.5, 0)
    pulse.material = pulseMat
    pulse.isPickable = false
    pulse.setEnabled(false)
    pulseMeshes.push(pulse)

    const rays = makeMesh(scene, `neon track drift ${i}`, driftRayBatch(), driftMat, racers[i])
    rays.setEnabled(false)
    driftMeshes.push(rays)

    const perfect = CreateTorus(`neon track perfect ${i}`, { diameter: 1.5, thickness: 0.05, tessellation: 20 }, scene)
    perfect.parent = racers[i]
    perfect.position.set(0, 0.055, 0)
    perfect.material = ringMat
    perfect.isPickable = false
    perfect.setEnabled(false)
    perfectMeshes.push(perfect)

    const release = CreateTorus(`neon track release ${i}`, { diameter: 1.2, thickness: 0.04, tessellation: 20 }, scene)
    release.parent = racers[i]
    release.position.set(0, 0.05, 0)
    release.material = ringMat
    release.isPickable = false
    release.setEnabled(false)
    releaseMeshes.push(release)

    const arc = makeMesh(scene, `neon track arc ${i}`, arcBatch(), arcMat, racers[i])
    arc.setEnabled(false)
    arcMeshes.push(arc)
  }

  // Wheel trails: one static index buffer per strip, positions and UVs
  // rewritten in place every frame from the ring buffer in raceTrails.hot.ts.
  const trailMeshes: Mesh[] = []
  const trailPositions: Float32Array[] = []
  const trailUvs: Float32Array[] = []
  const trailIndices: number[] = []
  for (let row = 0; row < TRAIL_SAMPLES - 1; row++) {
    const v0 = row * 2
    trailIndices.push(v0, v0 + 1, v0 + 2, v0 + 2, v0 + 1, v0 + 3)
  }
  const trailNormals: number[] = []
  for (let i = 0; i < TRAIL_STRIP_VERTS; i++) trailNormals.push(0, 1, 0)
  for (let strip = 0; strip < TRAIL_STRIPS; strip++) {
    const positions = new Float32Array(TRAIL_STRIP_VERTS * 3)
    const uvs = new Float32Array(TRAIL_STRIP_VERTS * 2)
    trailPositions.push(positions)
    trailUvs.push(uvs)
    const mesh = new Mesh(`neon track trail ${strip}`, scene)
    mesh.parent = root
    const data = new VertexData()
    data.positions = positions
    data.normals = trailNormals
    data.uvs = uvs
    data.indices = trailIndices
    data.applyToMesh(mesh, true)
    mesh.material = trailMats[Math.floor(strip / 2) % trailMats.length]
    mesh.isPickable = false
    mesh.alwaysSelectAsActiveMesh = true
    mesh.setEnabled(false)
    trailMeshes.push(mesh)
  }

  // --- Per-frame state -----------------------------------------------------
  let visible = false
  let bounceOn = true
  let reduced = false
  let variantGain = 1
  let quality: NeonQuality = initialQuality
  let fx: NeonFx = neonFxFor(initialQuality)
  let countdownShown = ''
  let countdownVisible = false
  let goUntil = -1
  let lastLap = false
  let flowTime = 0
  let motionTime = 0
  let lastFlowAt = 0
  let lapGlow = 0
  let waveS = 0
  let waveAt = -1

  const racerBoost = new Uint8Array(RACER_COUNT)
  const racerDriftActive = new Uint8Array(RACER_COUNT)
  const racerDriftLevel = new Int32Array(RACER_COUNT)
  const racerActive = new Uint8Array(RACER_COUNT)
  const racerSpeed = new Float32Array(RACER_COUNT)
  const relAt = new Float32Array(RACER_COUNT).fill(-1)
  const relLevel = new Int32Array(RACER_COUNT)
  const arcAt = new Float32Array(RACER_COUNT).fill(-1)
  const stripLife = new Float32Array(TRAIL_STRIPS)
  const stripHalf = new Float32Array(TRAIL_STRIPS)

  // Track emissive materials whose colour scales with the variant gain.
  const flowR = 0.82
  const flowG = 0.9
  const flowB = 0.95
  const gainMats: { mat: StandardMaterial; r: number; g: number; b: number }[] = []
  for (const mat of [cyanMat, tunnelMat, portalMat, lipCyanMat, boostPadMat, violetMat, goldMat, flowMat, streakMat, waveMatA, waveMatB]) {
    gainMats.push({ mat, r: mat.emissiveColor.r, g: mat.emissiveColor.g, b: mat.emissiveColor.b })
  }

  // Bloom the rails once. Additive flow, film and collision overlays
  // already emit directly and would stack extra light over the rail core.
  addGlow(railTopMesh, 0.58)

  function applyVisibility() {
    root.setEnabled(visible)
    for (const bounce of bounceMeshes) bounce.setEnabled(visible && bounceOn && fx.roadBounce)
    ringMesh.setEnabled(visible && !bounceOn)
    lipMesh.setEnabled(visible && !bounceOn)
    trimMesh.setEnabled(visible && !bounceOn)
    spillMesh.setEnabled(visible && !bounceOn)
    railGlowMesh.setEnabled(visible && !bounceOn)
    filmMesh.setEnabled(visible && !bounceOn)
    flowMesh.setEnabled(visible && bounceOn && fx.railMotion && !reduced)
    streakMesh.setEnabled(visible && fx.boostTrails && !reduced)
    moteMesh.setEnabled(visible && bounceOn && fx.ambientParticles && !reduced)
    for (const plane of signMeshes) plane.setEnabled(visible && fx.hologram)
    countPlane.setEnabled(visible && fx.hologram && (countdownVisible || goUntil > 0))
    if (!visible || !bounceOn || reduced) stepNeonSyncMotion(coins, coinRest, moteMesh, 0)
    if (!visible) {
      for (const mesh of trailMeshes) mesh.setEnabled(false)
      for (const mesh of pulseMeshes) mesh.setEnabled(false)
      for (const mesh of driftMeshes) mesh.setEnabled(false)
      for (const mesh of perfectMeshes) mesh.setEnabled(false)
      for (const mesh of releaseMeshes) mesh.setEnabled(false)
      for (const mesh of arcMeshes) mesh.setEnabled(false)
      for (const mesh of fwMeshes) mesh.setEnabled(false)
      waveMeshA.setEnabled(false)
      waveMeshB.setEnabled(false)
    }
  }

  function setTrailSpecsFor(index: number) {
    const stripL = index * 2
    const stripR = stripL + 1
    if (!racerActive[index] || index >= racers.length) {
      stripLife[stripL] = 0
      stripLife[stripR] = 0
      return
    }
    TRAIL_SCRATCH.speed = racerSpeed[index]
    TRAIL_SCRATCH.boosting = racerBoost[index] === 1
    TRAIL_SCRATCH.drifting = racerDriftActive[index] === 1
    TRAIL_SCRATCH.underwater = false
    const state = trailStateFor(TRAIL_SCRATCH)
    const isPlayer = index === 0
    let life = trailLifeMs(state, isPlayer)
    const half = isPlayer && state === 'boost' ? 0.105 : trailHalfWidth(state, isPlayer)
    const cruise = isPlayer && fx.cruiseTrails && !reduced && (state === 'cruise' || state === 'fast')
    if (state !== 'boost' && state !== 'drift' && !cruise) life = 0
    if ((!fx.boostTrails || reduced) && state === 'boost') life = 0
    stripLife[stripL] = life
    stripLife[stripR] = life
    stripHalf[stripL] = half
    stripHalf[stripR] = half
  }

  for (const mesh of root.getChildMeshes()) mesh.layerMask |= neonRaceViewLayer

  return {
    setVisible(on: boolean) {
      if (visible === on) return
      visible = on
      applyVisibility()
    },
    setBounce(on: boolean) {
      bounceOn = on
      applyVisibility()
    },
    setFx(next: NeonFx) {
      fx = next
      applyVisibility()
    },
    setQuality(q: NeonQuality) {
      quality = q
      fx = neonFxFor(q)
      applyVisibility()
    },
    setReduced(value: boolean) {
      reduced = value
      applyVisibility()
    },
    setVariant(variant: CupRaceVariant) {
      variantGain = neonGainFor(variant)
      roadMat.diffuseColor.copyFrom(Color3.FromHexString(NEON_ATMOSPHERES[variant].roadTint))
      for (const entry of gainMats) {
        entry.mat.emissiveColor.set(entry.r * variantGain, entry.g * variantGain, entry.b * variantGain)
      }
    },
    setCountdown(seconds: number, go: boolean) {
      if (go) {
        const text = 'GO!'
        if (countdownShown !== text) {
          countdownShown = text
          drawCountdown(countTex, text)
        }
        countdownVisible = false
        goUntil = performance.now() + 650
        if (visible && fx.hologram) {
          countPlane.setEnabled(true)
          countMat.alpha = 0.95
        }
        return
      }
      if (!(seconds > 0)) {
        countdownVisible = false
        if (goUntil < 0) countMat.alpha = 0
        return
      }
      const text = String(Math.min(9, Math.ceil(seconds)))
      if (countdownShown !== text) {
        countdownShown = text
        drawCountdown(countTex, text)
      }
      countdownVisible = true
      goUntil = -1
      if (visible && fx.hologram) {
        countPlane.setEnabled(true)
        countMat.alpha = 0.95
      }
    },
    setLastLap(value: boolean) {
      lastLap = value
    },
    setRacerState(index, speed, boosting, drifting, driftLevel, underwater, active) {
      if (index < 0 || index >= RACER_COUNT) return
      racerSpeed[index] = speed
      racerBoost[index] = boosting ? 1 : 0
      racerDriftActive[index] = drifting ? 1 : 0
      racerDriftLevel[index] = driftLevel
      racerActive[index] = active ? 1 : 0
      // Water changes the trail state; stash it in a spare bit through speed sign
      // avoidance by computing the table directly here.
      if (active && underwater) {
        stripLife[index * 2] = trailLifeMs('underwater', index === 0)
        stripLife[index * 2 + 1] = stripLife[index * 2]
        stripHalf[index * 2] = trailHalfWidth('underwater', index === 0)
        stripHalf[index * 2 + 1] = stripHalf[index * 2]
        if (boosting) setTrailSpecsFor(index)
        else if (!fx.cruiseTrails) {
          stripLife[index * 2] = 0
          stripLife[index * 2 + 1] = 0
        }
        return
      }
      setTrailSpecsFor(index)
    },
    releaseDrift(index: number, level: number) {
      if (index < 0 || index >= RACER_COUNT) return
      relAt[index] = performance.now()
      relLevel[index] = Math.max(1, Math.min(3, Math.floor(level)))
    },
    collision(index: number, s: number, _lat: number, now: number) {
      if (index >= 0 && index < RACER_COUNT) {
        arcAt[index] = now
        return
      }
      waveS = ((s % lap) + lap) % lap
      waveAt = now
    },
    triggerFinish(now: number) {
      if (!visible) return
      if (layerPoints !== trackPoints) { layerPoints = trackPoints; layerRoll = trackRollFn; deckFrames[0].s = NaN; deckFrames[1].s = NaN }
      fwStart = now
      const rnd = makeRng(0x2468ace)
      for (let i = 0; i < FIREWORK_COUNT; i++) {
        const group = i < 8 ? 0 : i < 13 ? 1 : 2
        const lateral = (rnd() * 2 - 1) * (ROAD_HALF - 0.1)
        const at = deckPoint(0, lateral, 3.9 + rnd() * 1.6, pA)
        fwX[i] = at.x
        fwY[i] = at.y
        fwZ[i] = at.z
        const angle = rnd() * Math.PI * 2
        const speed = 2.0 + rnd() * 2.6
        fwVX[i] = Math.cos(angle) * speed + Math.cos(gateP.yaw) * lateral * 0.4
        fwVZ[i] = Math.sin(angle) * speed - Math.sin(gateP.yaw) * lateral * 0.4
        fwVY[i] = 2.2 + rnd() * 2.4
        fwDelay[i] = group * 220 + rnd() * 90
        fwMax[i] = 0.9 + rnd() * 0.75
        fwMeshes[i].setEnabled(false)
      }
    },
    update(now: number) {
      if (!visible) return
      // Rail flow: moving dashes along both edges; faster and brighter on the last lap.
      const pulseRate = railPulseSpeed(lastLap, reduced)
      const flowDt = lastFlowAt ? Math.max(0, Math.min(0.05, (now - lastFlowAt) / 1000)) : 0
      lastFlowAt = now
      if (!reduced) {
        flowTime = (flowTime + flowDt * pulseRate * 0.55) % 1
        motionTime = (motionTime + flowDt) % (Math.PI * 20)
      }
      if (bounceOn && !reduced) {
        stepNeonSyncMotion(coins, coinRest, moteMesh, motionTime, scene.activeCamera?.globalPosition)
      }
      lapGlow += ((lastLap ? 0.16 : 0) - lapGlow) * Math.min(1, flowDt * 8)
      flowTex.vOffset = flowTime
      flowMat.alpha = 0.88 + lapGlow * 0.35
      flowMat.emissiveColor.set(flowR * variantGain, flowG * variantGain, flowB * variantGain)

      // Boost streaks: only while the player is boosting, not in reduced motion.
      const boostStrength = speedLineStrength(
        racerActive[0] === 1 && racerBoost[0] === 1,
        racerSpeed[0],
        reduced,
      )
      if (boostStrength > 0) {
        if (!streakMesh.isEnabled()) streakMesh.setEnabled(true)
        streakTex.vOffset = ((now / 1000) * 1.9) % 1
        streakMat.alpha = boostStrength * 0.52 * flashScale(reduced)
      } else if (streakMesh.isEnabled()) {
        streakMesh.setEnabled(false)
      }

      // Collision wave spreading along the rails in both directions.
      const waveAge = waveAt >= 0 ? now - waveAt : Infinity
      if (waveAge >= 0 && waveAge <= COLLISION_WAVE_LIFE_MS && bounceOn) {
        const radius = collisionWaveRadius(waveAge)
        const fade = collisionWaveFade(waveAge) * flashScale(reduced)
        waveMatA.alpha = 0.40 * fade
        waveMatB.alpha = 0.40 * fade
        const aS = (((waveS + radius) % lap) + lap) % lap
        const bS = (((waveS - radius) % lap) + lap) % lap
        waveTexA.vOffset = 0.5 - aS / lap
        waveTexB.vOffset = 0.5 - bS / lap
        if (!waveMeshA.isEnabled()) waveMeshA.setEnabled(true)
        if (!waveMeshB.isEnabled()) waveMeshB.setEnabled(true)
      } else {
        if (waveMeshA.isEnabled()) waveMeshA.setEnabled(false)
        if (waveMeshB.isEnabled()) waveMeshB.setEnabled(false)
      }

      // Countdown / GO hologram fade.
      if (goUntil > 0) {
        const left = goUntil - now
        if (left <= 0) {
          goUntil = -1
          countMat.alpha = 0
          countPlane.setEnabled(false)
        } else if (visible && fx.hologram) {
          countMat.alpha = Math.min(0.95, left / 260)
        }
      }

      // Fade and shrink overhead zone signs (ABYSS CIRCUIT, etc.) as the camera
      // gets close so they never block the driving lane on portrait screens.
      const cam = scene.activeCamera
      if (cam && visible) {
        // A ribbon viewed edge-on near the camera can span the screen.
        // Fade each portal plane independently before the camera crosses it.
        const eye = cam.globalPosition
        for (const portal of portalMeshes) {
          const dx = eye.x - portal.x, dy = eye.y - portal.y, dz = eye.z - portal.z
          const planeDistance = Math.abs(dx * portal.nx + dy * portal.ny + dz * portal.nz)
          const distance = Math.max(planeDistance, Math.hypot(dx, dy, dz) - 8)
          const t = Math.max(0, Math.min(1, (distance - 2) / 5))
          portal.mesh.visibility = t * t * (3 - 2 * t)
        }
      }
      if (cam && visible && fx.hologram) {
        const cx = cam.globalPosition.x
        const cy = cam.globalPosition.y
        const cz = cam.globalPosition.z
        const eng = scene.getEngine()
        const portraitScale = eng.getRenderWidth() / Math.max(1, eng.getRenderHeight()) < 0.85 ? 0.68 : 1
        for (let i = 0; i < signMeshes.length; i++) {
          const plane = signMeshes[i]
          const mat = signMats[i]
          const dx = plane.position.x - cx
          const dy = plane.position.y - cy
          const dz = plane.position.z - cz
          const dist = Math.hypot(dx, dy, dz)
          const t = Math.max(0, Math.min(1, (dist - 6) / 10))
          mat.alpha = 0.88 * t * t
          const sc = portraitScale * (0.55 + 0.45 * t)
          plane.scaling.set(sc, sc, 1)
          const show = mat.alpha > 0.01
          if (plane.isEnabled() !== show) plane.setEnabled(show)
        }
      }

      // Digital fireworks.
      if (fwStart >= 0) {
        const elapsed = now - fwStart
        let any = false
        for (let i = 0; i < FIREWORK_COUNT; i++) {
          const localMs = elapsed - fwDelay[i]
          const maxMs = fwMax[i] * 1000
          if (localMs < 0 || localMs > maxMs) {
            if (fwMeshes[i].isEnabled()) fwMeshes[i].setEnabled(false)
            continue
          }
          any = true
          const t = localMs / 1000
          const u = localMs / maxMs
          const mesh = fwMeshes[i]
          mesh.position.set(
            fwX[i] + fwVX[i] * t,
            fwY[i] + fwVY[i] * t - 2.4 * t * t,
            fwZ[i] + fwVZ[i] * t,
          )
          const sc = (1.25 - u) * (0.7 + 0.6 * flashScale(reduced))
          mesh.scaling.set(sc, sc, sc)
          if (!mesh.isEnabled()) mesh.setEnabled(true)
        }
        if (!any && elapsed > 2400) {
          fwStart = -1
          for (let i = 0; i < FIREWORK_COUNT; i++) fwMeshes[i].setEnabled(false)
        }
      }

      // Per-racer boosts, drift tiers, release waves and collision arcs.
      for (let i = 0; i < racers.length && i < RACER_COUNT; i++) {
        const active = racerActive[i] === 1 && bounceOn
        const boosting = active && racerBoost[i] === 1
        const pulseMesh = pulseMeshes[i]
        if (boosting && !reduced) {
          // A soft pulse runs from the seat to the wheel hubs.
          const phase = ((now + i * 90) % 420) / 420
          pulseMesh.position.y = 0.52 - phase * 0.34
          const sc = 0.72 + phase * 0.72
          pulseMesh.scaling.set(sc, 1, sc)
          pulseMats[i].alpha = (1 - phase) * 0.29
          if (!pulseMesh.isEnabled()) pulseMesh.setEnabled(true)
        } else if (pulseMesh.isEnabled()) {
          pulseMesh.setEnabled(false)
        }

        // Trail brightness flares on boost and dims to steady otherwise.
        const trailMat = trailMats[i]
        const flare = (boosting ? 1.15 : 1) * (i === 0 ? 1 : 0.73)
        trailMat.emissiveColor.set(
          accentR[i] * 0.58 * flare * variantGain,
          accentG[i] * 0.58 * flare * variantGain,
          accentB[i] * 0.58 * flare * variantGain,
        )

        const drifting = active && racerDriftActive[i] === 1 && racerDriftLevel[i] > 0
        const level = Math.max(1, Math.min(3, racerDriftLevel[i]))
        const tier = level - 1
        const rays = driftMeshes[i]
        if (drifting && !bounceOn) {
          scratchColor.set(tierR[tier], tierG[tier], tierB[tier])
          driftMats[i].emissiveColor.set(
            tierR[tier] * variantGain,
            tierG[tier] * variantGain,
            tierB[tier] * variantGain,
          )
          driftMats[i].alpha = reduced ? 0.28 : 0.62
          if (!rays.isEnabled()) rays.setEnabled(true)
        } else if (rays.isEnabled()) {
          rays.setEnabled(false)
        }

        // Perfect drift (level 3) ring pulses around the chair.
        const perfect = perfectMeshes[i]
        const isPerfect = active && drifting && level >= 3 && !reduced && !bounceOn
        if (isPerfect) {
          const sc = 1 + 0.1 * Math.sin((now / 1000) * 9)
          perfect.scaling.set(sc, 1, sc)
          scratchColor.set(tierR[2], tierG[2], tierB[2])
          ringMats[i].emissiveColor.set(
            tierR[2] * 0.56 * variantGain,
            tierG[2] * 0.56 * variantGain,
            tierB[2] * 0.56 * variantGain,
          )
          if (!perfect.isEnabled()) perfect.setEnabled(true)
        } else if (perfect.isEnabled()) {
          perfect.setEnabled(false)
        }

        // Release wave expands from the wheels and fades out.
        const release = releaseMeshes[i]
        const relAge = relAt[i] >= 0 ? now - relAt[i] : Infinity
        if (relAge >= 0 && relAge <= 420 && !reduced) {
          const lvl = relLevel[i] - 1
          const u = relAge / 420
          const sc = 0.7 + u * 2.1
          release.scaling.set(sc, 1, sc)
          release.position.y = 0.05
          ringMats[i].emissiveColor.set(
            tierR[lvl] * 0.56 * variantGain,
            tierG[lvl] * 0.56 * variantGain,
            tierB[lvl] * 0.56 * variantGain,
          )
          if (!release.isEnabled()) release.setEnabled(true)
        } else if (release.isEnabled()) {
          release.setEnabled(false)
        }

        // Collision arc: a short electric flicker around the chair.
        const arc = arcMeshes[i]
        const cAge = arcAt[i] >= 0 ? now - arcAt[i] : Infinity
        if (cAge >= 0 && cAge <= 140 && !reduced) {
          arcMats[i].alpha = (1 - cAge / 140) * 0.52
          if (!arc.isEnabled()) arc.setEnabled(true)
        } else if (arc.isEnabled()) {
          arc.setEnabled(false)
        }
      }
    },
    sampleWheelTrails(index, s, lat, now) {
      if (layerPoints !== trackPoints) { layerPoints = trackPoints; layerRoll = trackRollFn; deckFrames[0].s = NaN; deckFrames[1].s = NaN }
      const left = deckPoint(s, lat - WHEEL_TRAIL_OFFSET, WHEEL_TRAIL_HEIGHT, pA)
      const right = deckPoint(s, lat + WHEEL_TRAIL_OFFSET, WHEEL_TRAIL_HEIGHT, pB)
      const span = 2 * WHEEL_TRAIL_OFFSET
      const rightX = (right.x - left.x) / span
      const rightY = (right.y - left.y) / span
      const rightZ = (right.z - left.z) / span
      pushTrailSample(index * 2, right.x, right.y, right.z, rightX, rightZ, now, rightY)
      pushTrailSample(index * 2 + 1, left.x, left.y, left.z, rightX, rightZ, now, rightY)
    },
    writeTrails(now: number) {
      if (!visible) return
      for (let strip = 0; strip < TRAIL_STRIPS; strip++) {
        const mesh = trailMeshes[strip]
        const life = stripLife[strip]
        const active = life > 0 ? writeTrailStrip(strip, now, life, stripHalf[strip], trailPositions[strip], trailUvs[strip], 0) : 0
        if (active >= 2) {
          mesh.updateVerticesData(VertexBuffer.PositionKind, trailPositions[strip], false, false)
          mesh.updateVerticesData(VertexBuffer.UVKind, trailUvs[strip], false, false)
          if (!mesh.isEnabled()) mesh.setEnabled(true)
        } else if (mesh.isEnabled()) {
          mesh.setEnabled(false)
        }
      }
    },
    resetTrails() {
      resetTrailSamples()
      for (const mesh of trailMeshes) mesh.setEnabled(false)
    },
    resetRacerTrails(index: number) {
      if (index < 0 || index >= RACER_COUNT) return
      resetTrailStrip(index * 2)
      resetTrailStrip(index * 2 + 1)
    },
    dispose() {
      visible = false
      removeGlow?.(railTopMesh)
      for (const mesh of fwMeshes) mesh.dispose()
      for (const mesh of trailMeshes) mesh.dispose()
      for (const mesh of bounceMeshes) mesh.dispose()
      for (const mesh of pulseMeshes) mesh.dispose()
      for (const mesh of driftMeshes) mesh.dispose()
      for (const mesh of perfectMeshes) mesh.dispose()
      for (const mesh of releaseMeshes) mesh.dispose()
      for (const mesh of arcMeshes) mesh.dispose()
      for (const plane of signMeshes) plane.dispose()
      countPlane.dispose()
      const track = [
        roadMesh, trimMesh, spillMesh, railBaseMesh, railTopMesh, flowMesh, streakMesh,
        waveMeshA, waveMeshB, lipMesh, boostPadMesh, pillarMesh, ringMesh,
        coralCyanMesh, coralVioletMesh, coralGoldMesh, ruinMesh, moteMesh, gateMesh, finishMesh, filmMesh,
        railGlowMesh, skirtMesh,
      ]
      for (const mesh of track) mesh.dispose()
      for (const portal of portalMeshes) portal.mesh.dispose()
      root.dispose()
      for (const mat of [
        roadMat, cyanMat, railStripeMat, tunnelMat, portalMat, lipCyanMat, boostPadMat, violetMat, goldMat, railBaseMat, deckSideMat, filmMat, spillMat, flowMat,
        streakMat, waveMatA, waveMatB, darkSolidMat, moteMat, finishMat, countMat, ...fwMats,
      ]) mat.dispose()
      for (const mat of [...bounceMats, ...trailMats, ...pulseMats, ...ringMats, ...driftMats, ...arcMats]) mat.dispose()
      for (const mat of scene.materials) {
        if (mat.name.startsWith('neon track sign mat ')) mat.dispose()
      }
      roadTex.dispose()
      const textures = [
        spillTex, flowTex, streakTex, waveTexA, waveTexB, radialMask, trailMask, moteTex, fwTex, countTex,
        ...signTextures,
      ]
      for (const tex of textures) tex.dispose()
      if (finishMat.emissiveTexture) finishMat.emissiveTexture.dispose()
      for (const mat of fwMats) {
        if (mat.emissiveTexture) mat.emissiveTexture?.dispose()
      }
    },
  }
}
