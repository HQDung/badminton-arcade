// Gameplay instance of the approved Goku R1 model. The same rig and material
// are used in the lobby and on the court; the player's own body is hidden
// while Goku is active.
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import { Color3 } from '@babylonjs/core/Maths/math.color'
import { Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector'
import { CreateCylinder } from '@babylonjs/core/Meshes/Builders/cylinderBuilder'
import { CreateTube } from '@babylonjs/core/Meshes/Builders/tubeBuilder'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { Scene } from '@babylonjs/core/scene'
import type { makeGeometry } from './geometry'
import { createGoku, type GokuJoints, type GokuRig } from './gokuModel'

export type GokuGameForm = 'base' | 'gold'
export type GokuGameAura = {
  root: TransformNode
  material: StandardMaterial
  ground: StandardMaterial
}
export type GokuKamehamehaEffect = {
  root: TransformNode
  orb: Mesh
  orbCore: Mesh
  beamHalo: Mesh
  beamGlow: Mesh
  beam: Mesh
  beamMid: Mesh
  beamCore: Mesh
  streakA: Mesh
  streakB: Mesh
  streakC: Mesh
  flareOuter: Mesh
  flareMid: Mesh
  flareCore: Mesh
  meshes: Mesh[]
  orbMaterial: StandardMaterial
  coreMaterial: StandardMaterial
  beamHaloMaterial: StandardMaterial
  beamGlowMaterial: StandardMaterial
  beamMaterial: StandardMaterial
  beamMidMaterial: StandardMaterial
  beamCoreMaterial: StandardMaterial
  flareMaterial: StandardMaterial
}

export type GokuPlayer = {
  root: TransformNode
  model: ReturnType<typeof createGoku>
  aura: GokuGameAura
  effect: GokuKamehamehaEffect
  joints: GokuJoints
  rig: GokuRig
  gold: boolean
  shownGold: boolean
  active: boolean
  reduced: boolean
  transformStartedAt: number
  kamehamehaStartedAt: number
}

const animated = ['pelvis', 'torso', 'head', 'armL', 'forearmL', 'handL', 'armR', 'forearmR', 'handR',
  'thighL', 'shinL', 'bootL', 'thighR', 'shinR', 'bootR'] as const

function prepareRig(rig: GokuRig) {
  for (const name of animated) {
    rig.joints[name].rotationQuaternion = Quaternion.Identity()
  }
  rig.joints.pelvis.rotationQuaternion = null
}

function makeAura(scene: Scene, geometry: ReturnType<typeof makeGeometry>, parent: TransformNode): GokuGameAura {
  const root = new TransformNode('goku gameplay aura', scene)
  root.parent = parent
  const glow = (name: string) => {
    const material = geometry.paint(name, '#ffb62a', 0.9)
    material.emissiveColor = Color3.FromHexString('#ffb62a')
    material.disableLighting = true
    material.backFaceCulling = false
    material.alpha = 0
    return material
  }
  const material = glow('goku aura flame')
  const ground = glow('goku aura ground')
  const ring = geometry.ball('goku aura ring', 0, .018, 0, 1.16, .026, .82, ground, 22)
  ring.parent = root
  ring.isPickable = false
  const flames = [
    [0, -.24, 1.95, .36, 0, -.05],
    [-.35, .02, 1.68, .33, .16, .02],
    [.35, .02, 1.68, .33, -.16, .02],
    [-.43, .03, 1.38, .27, .20, .02],
    [.43, .03, 1.38, .27, -.20, .02],
    [0, -.10, 2.22, .30, 0, 0],
    [-.20, -.14, 1.72, .25, .10, 0],
    [.20, -.14, 1.72, .25, -.10, 0],
  ] as const
  for (const [x, z, height, diameter, rz, rx] of flames) {
    const flame = CreateCylinder('goku aura flame', { diameterTop: .015, diameterBottom: diameter, height, tessellation: 7 }, scene)
    flame.parent = root
    flame.position.set(x, height / 2 + .045, z)
    flame.rotation.set(rx, 0, rz)
    flame.material = material
    flame.isPickable = false
  }
  root.setEnabled(false)
  return { root, material, ground }
}

function ease(value: number) {
  const t = value <= 0 ? 0 : value >= 1 ? 1 : value
  return t * t * (3 - 2 * t)
}

function beamRadius(z: number) {
  const start = 0.55 + 0.45 * ease(z / 0.05)
  const end = ease((z - 0.92) / 0.08)
  return 0.15 * start * (1 - 0.55 * end)
}

function energyBeam(name: string, scene: Scene, material: StandardMaterial, scale: number, phase: number, wisp = 0.06) {
  const sides = 20
  const rings = 30
  const positions: number[] = []
  const indices: number[] = []
  const uvs: number[] = []
  for (let i = 0; i <= rings; i++) {
    const z = i / rings
    const radius = beamRadius(z) * scale
    const start = ease(z / 0.08)
    const cx = Math.sin(z * 7.5 + phase) * 0.007 * start
    const cy = Math.sin(z * 5.2 + phase * 1.7) * 0.006 * start
    for (let j = 0; j < sides; j++) {
      const theta = j / sides * Math.PI * 2
      const edge = 1 + wisp * Math.sin(theta * 2 + z * 17 + phase) + wisp * 0.45 * Math.sin(theta * 3 - z * 11 - phase)
      const r = radius * edge
      positions.push(cx + Math.cos(theta) * r, cy + Math.sin(theta) * r, z)
      uvs.push(j / sides, z)
    }
  }
  for (let i = 0; i < rings; i++) {
    for (let j = 0; j < sides; j++) {
      const a = i * sides + j
      const b = i * sides + (j + 1) % sides
      const c = (i + 1) * sides + j
      const d = (i + 1) * sides + (j + 1) % sides
      indices.push(a, c, b, b, c, d)
    }
  }
  const normals: number[] = []
  VertexData.ComputeNormals(positions, indices, normals)
  const mesh = new Mesh(name, scene)
  const data = new VertexData()
  Object.assign(data, { positions, normals, uvs, indices })
  data.applyToMesh(mesh)
  mesh.material = material
  mesh.isPickable = false
  return mesh
}

function energyStreak(name: string, scene: Scene, material: StandardMaterial, phase: number, radius: number, spread: number) {
  const path: Vector3[] = []
  for (let i = 0; i <= 26; i++) {
    const z = i / 26
    const taper = Math.max(0, Math.min(1, z / 0.10, (1 - z) / 0.10))
    path.push(new Vector3(
      Math.sin(z * Math.PI * 3.2 + phase) * spread * taper,
      Math.sin(z * Math.PI * 2.6 + phase * 1.9) * spread * 0.8 * taper,
      z,
    ))
  }
  const mesh = CreateTube(name, { path, radius, tessellation: 6 }, scene)
  mesh.material = material
  mesh.isPickable = false
  return mesh
}

function flareBurst(name: string, scene: Scene, material: StandardMaterial, spikes: number,
  inner: number, outer: number, width: number, thickness: number, phase: number, tilt: number) {
  const positions: number[] = []
  const indices: number[] = []
  const uvs: number[] = []
  for (let i = 0; i < spikes; i++) {
    const angle = i / spikes * Math.PI * 2 + phase * 0.37 + 0.22 * Math.sin(i * 1.93 + phase)
    const emphasis = i === 0 ? 1.25 : 1
    const length = (inner + (outer - inner) * (0.45 + 0.55 * Math.abs(Math.sin(i * 2.17 + phase * 1.4)))) * emphasis
    const cos = Math.cos(angle), sin = Math.sin(angle)
    const offset = positions.length / 3
    const startRadius = 0.03
    const zBase = 0.05 + 0.014 * Math.sin(i * 1.7 + phase)
    const zTip = zBase + tilt * length
    const bx = cos * startRadius, by = sin * startRadius
    const vx = -sin * width, vy = cos * width
    const ring = [
      [bx + vx, by + vy, zBase],
      [bx, by, zBase + thickness],
      [bx - vx, by - vy, zBase],
      [bx, by, zBase - thickness],
    ]
    for (const [px, py, pz] of ring) {
      positions.push(px, py, pz)
      uvs.push(0, 0)
    }
    positions.push(cos * length, sin * length, zTip)
    uvs.push(0, 0)
    indices.push(offset, offset + 1, offset + 4, offset + 1, offset + 2, offset + 4,
      offset + 2, offset + 3, offset + 4, offset + 3, offset, offset + 4)
  }
  const normals: number[] = []
  VertexData.ComputeNormals(positions, indices, normals)
  const mesh = new Mesh(name, scene)
  const data = new VertexData()
  Object.assign(data, { positions, normals, uvs, indices })
  data.applyToMesh(mesh)
  mesh.material = material
  mesh.isPickable = false
  return mesh
}

function disposeEffect(effect: GokuKamehamehaEffect) {
  for (const mesh of effect.meshes) {
    if (!mesh.isDisposed()) mesh.dispose()
  }
  effect.orbMaterial.dispose()
  effect.coreMaterial.dispose()
  effect.beamHaloMaterial.dispose()
  effect.beamGlowMaterial.dispose()
  effect.beamMaterial.dispose()
  effect.beamMidMaterial.dispose()
  effect.beamCoreMaterial.dispose()
  effect.flareMaterial.dispose()
}

function makeKamehameha(scene: Scene, geometry: ReturnType<typeof makeGeometry>, parent: TransformNode): GokuKamehamehaEffect {
  const root = new TransformNode('goku kamehameha', scene)
  root.parent = parent
  const glow = (name: string, hex: string) => {
    const material = geometry.paint(name, hex, 0)
    material.emissiveColor = Color3.FromHexString(hex)
    material.disableLighting = true
    material.backFaceCulling = false
    material.disableDepthWrite = true
    material.alpha = 0
    return material
  }
  const orbMaterial = glow('kamehameha orb', '#2f7bff')
  const coreMaterial = glow('kamehameha orb core', '#f2fdff')
  const beamHaloMaterial = glow('kamehameha halo', '#d4f4ff')
  const beamGlowMaterial = glow('kamehameha glow', '#9fe2ff')
  const beamMaterial = glow('kamehameha beam', '#2b5cff')
  const beamMidMaterial = glow('kamehameha wave', '#4fd3ff')
  const beamCoreMaterial = glow('kamehameha beam core', '#ffffff')
  const flareMaterial = glow('kamehameha flare light', '#6acbff')
  const orb = geometry.ball('kamehameha orb', 0, 0, 0, .24, .24, .24, orbMaterial, 20)
  const orbCore = geometry.ball('kamehameha orb core', 0, 0, 0, .12, .12, .12, coreMaterial, 16)
  const beamHalo = energyBeam('kamehameha halo', scene, beamHaloMaterial, 1, 0.5, 0.10)
  const beamGlow = energyBeam('kamehameha glow', scene, beamGlowMaterial, 1, 0.2, 0.07)
  const beam = energyBeam('kamehameha beam', scene, beamMaterial, 0.80, 0.9, 0.05)
  const beamMid = energyBeam('kamehameha wave', scene, beamMidMaterial, 0.68, 2.1, 0.045)
  const beamCore = energyBeam('kamehameha beam core', scene, beamCoreMaterial, 0.54, 4.0, 0.035)
  const streakA = energyStreak('kamehameha streak a', scene, beamMidMaterial, 0.6, 0.014, 0.045)
  const streakB = energyStreak('kamehameha streak b', scene, beamMaterial, 2.4, 0.012, 0.030)
  const streakC = energyStreak('kamehameha streak c', scene, beamMidMaterial, 4.1, 0.011, 0.038)
  const flareOuter = flareBurst('kamehameha flare', scene, flareMaterial, 9, 0.30, 0.52, 0.075, 0.028, 0, -0.34)
  const flareMid = flareBurst('kamehameha flare glow', scene, beamMidMaterial, 8, 0.20, 0.38, 0.058, 0.022, 1.7, -0.22)
  const flareCore = flareBurst('kamehameha flare core', scene, beamCoreMaterial, 7, 0.12, 0.24, 0.042, 0.016, 3.1, -0.10)
  const meshes = [beamHalo, beamGlow, beam, beamMid, beamCore, streakA, streakB, streakC,
    flareOuter, flareMid, flareCore, orb, orbCore]
  for (let i = 0; i < meshes.length; i++) {
    const mesh = meshes[i]
    mesh.parent = root
    mesh.isPickable = false
    mesh.alphaIndex = i
  }
  root.setEnabled(false)
  const effect = { root, orb, orbCore, beamHalo, beamGlow, beam, beamMid, beamCore, streakA, streakB, streakC,
    flareOuter, flareMid, flareCore, meshes,
    orbMaterial, coreMaterial, beamHaloMaterial, beamGlowMaterial, beamMaterial, beamMidMaterial,
    beamCoreMaterial, flareMaterial }
  root.onDisposeObservable.addOnce(() => disposeEffect(effect))
  return effect
}

export function createGokuPlayer(scene: Scene, geometry: ReturnType<typeof makeGeometry>, parent: TransformNode | null, baseZ: number): GokuPlayer {
  const root = new TransformNode('goku gameplay player', scene)
  if (parent) root.parent = parent
  root.position.set(0, 0, baseZ)
  root.rotation.y = Math.PI
  root.setEnabled(false)
  const model = createGoku(scene, undefined, root)
  const aura = makeAura(scene, geometry, root)
  const effect = makeKamehameha(scene, geometry, root)
  const rig = model.rig()
  prepareRig(rig)
  model.select('base')
  return {
    root, model, aura, effect, joints: rig.joints, rig,
    gold: false, shownGold: false, active: false, reduced: false, transformStartedAt: -1, kamehamehaStartedAt: -1,
  }
}

export function syncGokuPlayer(goku: GokuPlayer) {
  const rig = goku.model.rig()
  if (rig === goku.rig) return
  goku.rig = rig
  goku.joints = rig.joints
  prepareRig(rig)
  goku.shownGold = goku.gold
  goku.model.select(goku.gold ? 'gold' : 'base')
}

export function cancelGokuPlayerKamehameha(goku: GokuPlayer) {
  goku.kamehamehaStartedAt = -1
  if (goku.effect.root.isEnabled()) goku.effect.root.setEnabled(false)
  for (const mesh of goku.effect.meshes) {
    if (mesh.isEnabled()) mesh.setEnabled(false)
  }
}

export function setGokuPlayerActive(goku: GokuPlayer, active: boolean) {
  goku.active = active
  goku.root.setEnabled(active)
  if (!active) {
    goku.aura.root.setEnabled(false)
    cancelGokuPlayerKamehameha(goku)
  }
}

export function setGokuPlayerForm(goku: GokuPlayer, form: GokuGameForm) {
  cancelGokuPlayerKamehameha(goku)
  goku.gold = form === 'gold'
  goku.shownGold = goku.gold
  goku.model.select(form)
  goku.transformStartedAt = -1
  goku.aura.root.setEnabled(false)
}

export function startGokuPlayerTransform(goku: GokuPlayer, now: number) {
  if (!goku.active || goku.transformStartedAt >= 0 || goku.kamehamehaStartedAt >= 0) return false
  goku.gold = false
  goku.shownGold = false
  goku.model.select('base')
  goku.transformStartedAt = now
  return true
}

export function startGokuPlayerKamehameha(goku: GokuPlayer, now: number) {
  if (!goku.active || goku.transformStartedAt >= 0 || goku.kamehamehaStartedAt >= 0) return false
  goku.kamehamehaStartedAt = now
  return true
}

export function gokuPlayerCasting(goku: GokuPlayer) {
  return goku.kamehamehaStartedAt >= 0
}

export function gokuPlayerAnimating(goku: GokuPlayer) {
  return goku.active && (goku.transformStartedAt >= 0 || goku.kamehamehaStartedAt >= 0)
}

export function setGokuPlayerReduced(goku: GokuPlayer, reduced: boolean) {
  goku.reduced = reduced
}
