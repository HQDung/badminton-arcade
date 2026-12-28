import { Constants } from '@babylonjs/core/Engines/constants'
import { FresnelParameters } from '@babylonjs/core/Materials/fresnelParameters'
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import { Color3 } from '@babylonjs/core/Maths/math.color'
import { CreateSphere } from '@babylonjs/core/Meshes/Builders/sphereBuilder'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { Scene } from '@babylonjs/core/scene'
import type { makeGeometry } from './geometry'

export const KAME_SPARK_COUNT = 26
export const KAME_DEFAULT_MAX_LENGTH = 4.4

export interface KamehamehaBeamEffect {
  readonly root: TransformNode
  readonly headCore: Mesh
  readonly headRim: Mesh
  readonly headAuraInner: Mesh
  readonly headAuraOuter: Mesh
  readonly shaftCore: Mesh
  readonly shaftSheathInner: Mesh
  readonly shaftSheathOuter: Mesh
  readonly shaftAuraInner: Mesh
  readonly shaftAuraOuter: Mesh
  readonly ribbonsCyan: Mesh
  readonly ribbonsWhite: Mesh
  readonly flareInner: Mesh
  readonly flareMid: Mesh
  readonly flareOuter: Mesh
  readonly wispsForward: Mesh
  readonly impactCore: Mesh
  readonly impactAura: Mesh
  readonly headCoreMat: StandardMaterial
  readonly headRimMat: StandardMaterial
  readonly headAuraInnerMat: StandardMaterial
  readonly headAuraOuterMat: StandardMaterial
  readonly shaftCoreMat: StandardMaterial
  readonly shaftSheathInnerMat: StandardMaterial
  readonly shaftSheathOuterMat: StandardMaterial
  readonly shaftAuraInnerMat: StandardMaterial
  readonly shaftAuraOuterMat: StandardMaterial
  readonly ribbonsCyanMat: StandardMaterial
  readonly ribbonsWhiteMat: StandardMaterial
  readonly flareInnerMat: StandardMaterial
  readonly flareMidMat: StandardMaterial
  readonly flareOuterMat: StandardMaterial
  readonly wispsForwardMat: StandardMaterial
  readonly impactCoreMat: StandardMaterial
  readonly impactAuraMat: StandardMaterial
  readonly sparks: readonly Mesh[]
  readonly sparkMats: readonly StandardMaterial[]
  readonly sparkAngles: Float32Array
  readonly sparkRadii: Float32Array
  readonly sparkSpeeds: Float32Array
  readonly sparkOffsets: Float32Array
  readonly sparkSizes: Float32Array
}

function seeded(seed: number): () => number {
  let state = seed >>> 0
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0
    return state / 4294967296
  }
}

/**
 * Texture-free silky feathered glow material using Babylon opacityFresnelParameters.
 *
 * Shader math (defaultFragmentAlpha.js):
 *   f = clamp(pow(bias + abs(dot(V, N)), power), 0, 1)
 *   alpha += leftColor.toLuminance() * (1 - f) + f * rightColor.toLuminance()
 *
 * Keeping mat.alpha = 0 and leftColor = Black (0) guarantees silhouette edges
 * feather strictly to 0 while rightColor controls the camera-facing peak alpha.
 */
function makeFresnelGlowMaterial(
  geometry: ReturnType<typeof makeGeometry>,
  name: string,
  hex: string,
  alphaMode: number,
  bias: number,
  power: number,
): StandardMaterial {
  const mat = geometry.paint(name, hex, 1)
  mat.diffuseColor = Color3.Black()
  mat.emissiveColor = Color3.FromHexString(hex)
  mat.specularColor = Color3.Black()
  mat.disableLighting = true
  mat.disableDepthWrite = true
  mat.backFaceCulling = false
  mat.alphaMode = alphaMode
  mat.alpha = 0
  mat.opacityFresnelParameters = new FresnelParameters({
    isEnabled: true,
    leftColor: Color3.Black(),
    rightColor: Color3.Black(),
    bias,
    power,
  })
  return mat
}

/** Pure smooth glowing solid material (used for crisp tiny spark orbs & core spikes). */
function makeSolidGlowMaterial(
  geometry: ReturnType<typeof makeGeometry>,
  name: string,
  hex: string,
  alphaMode: number,
): StandardMaterial {
  const mat = geometry.paint(name, hex, 1)
  mat.diffuseColor = Color3.Black()
  mat.emissiveColor = Color3.FromHexString(hex)
  mat.specularColor = Color3.Black()
  mat.disableLighting = true
  mat.disableDepthWrite = true
  mat.backFaceCulling = false
  mat.alphaMode = alphaMode
  mat.alpha = 0
  return mat
}

/**
 * High-tessellation smooth beam tube along +Z (0..1) with gentle organic undulation
 * and a short clean rounded nose/tail taper (no jagged lumps, no giant rocket cone).
 */
function buildSmoothBeamTube(
  name: string,
  scene: Scene,
  baseRadius: number,
  sides: number,
  rings: number,
  wavyAmp: number,
  waveCycles: number,
  noseTaper: number,
  tailTaper: number,
): Mesh {
  const positions: number[] = []
  const normals: number[] = []
  const uvs: number[] = []
  const indices: number[] = []

  for (let l = 0; l <= rings; l++) {
    const v = l / rings
    const z = v
    const nose = v < noseTaper ? Math.sin((v / noseTaper) * Math.PI * 0.5) : 1
    const tail = v > 1 - tailTaper ? Math.cos(((v - (1 - tailTaper)) / tailTaper) * Math.PI * 0.5) : 1
    const profile = 0.04 + 0.96 * nose * tail

    for (let r = 0; r <= sides; r++) {
      const u = r / sides
      const angle = u * Math.PI * 2
      const ripple = wavyAmp > 0
        ? 1 + wavyAmp * Math.sin(v * Math.PI * 2 * waveCycles + angle * 2)
          + wavyAmp * 0.5 * Math.cos(v * Math.PI * 2 * (waveCycles + 1) - angle * 3)
        : 1
      const radius = baseRadius * profile * ripple
      const nx = Math.cos(angle)
      const ny = Math.sin(angle)
      positions.push(nx * radius, ny * radius, z)
      normals.push(nx, ny, 0)
      uvs.push(u, v)
    }
  }

  const stride = sides + 1
  for (let l = 0; l < rings; l++) {
    for (let r = 0; r < sides; r++) {
      const a = l * stride + r
      const b = a + 1
      const c = a + stride
      const d = c + 1
      indices.push(a, c, b)
      indices.push(b, c, d)
    }
  }

  const mesh = new Mesh(name, scene)
  const vd = new VertexData()
  vd.positions = positions
  vd.normals = normals
  vd.uvs = uvs
  vd.indices = indices
  vd.applyToMesh(mesh)
  mesh.isPickable = false
  return mesh
}

/**
 * Sleek spiral plasma filaments wrapping gently along the shaft (+Z, 0..1)
 * for lively DBZ energy turbulence with ZERO textures and ZERO UV seams.
 */
function buildPlasmaRibbonsMesh(
  name: string,
  scene: Scene,
  count: number,
  radiusMin: number,
  radiusMax: number,
  ribbonRadius: number,
  turns: number,
  seedValue: number,
): Mesh {
  const positions: number[] = []
  const normals: number[] = []
  const uvs: number[] = []
  const indices: number[] = []
  const rand = seeded(seedValue)
  const lengthSegs = 40
  const tubeSides = 5
  let vertexOffset = 0

  for (let i = 0; i < count; i++) {
    const startAngle = (i / count) * Math.PI * 2 + (rand() - 0.5) * 0.25
    const baseR = radiusMin + rand() * (radiusMax - radiusMin)
    const freq = turns * (0.85 + rand() * 0.35) * (i % 2 === 0 ? 1 : -1)
    const zStart = rand() * 0.06
    const zEnd = 0.92 + rand() * 0.08
    const wobblePhase = rand() * Math.PI * 2

    for (let l = 0; l <= lengthSegs; l++) {
      const t = l / lengthSegs
      const z = zStart + (zEnd - zStart) * t
      const taper = Math.sin(t * Math.PI)
      const rCore = ribbonRadius * (0.2 + 0.8 * Math.pow(taper, 0.55))
      const orbitR = baseR * (0.9 + 0.14 * Math.sin(t * Math.PI * 4 + wobblePhase))
      const theta = startAngle + t * Math.PI * 2 * freq
      const cx = Math.cos(theta) * orbitR
      const cy = Math.sin(theta) * orbitR

      for (let s = 0; s <= tubeSides; s++) {
        const phi = (s / tubeSides) * Math.PI * 2
        const nx = Math.cos(phi)
        const ny = Math.sin(phi)
        positions.push(cx + nx * rCore, cy + ny * rCore, z)
        normals.push(nx, ny, 0)
        uvs.push(s / tubeSides, t)
      }
    }

    const stride = tubeSides + 1
    for (let l = 0; l < lengthSegs; l++) {
      for (let s = 0; s < tubeSides; s++) {
        const a = vertexOffset + l * stride + s
        const b = a + 1
        const c = a + stride
        const d = c + 1
        indices.push(a, c, b)
        indices.push(b, c, d)
      }
    }
    vertexOffset += (lengthSegs + 1) * stride
  }

  const mesh = new Mesh(name, scene)
  const vd = new VertexData()
  vd.positions = positions
  vd.normals = normals
  vd.uvs = uvs
  vd.indices = indices
  vd.applyToMesh(mesh)
  mesh.isPickable = false
  return mesh
}

/**
 * Compact 3D tapered curved diamond-section energy spikes radiating around the
 * glowing muzzle head at z = 0 (never flat card leaves).
 * Negative sweepZ streams swept-back comet crown spikes; positive sweepZ creates
 * slender forward side wisps along the beam wake.
 */
function buildCrownSpikesMesh(
  name: string,
  scene: Scene,
  count: number,
  innerRadius: number,
  outerRadiusMin: number,
  outerRadiusMax: number,
  baseThickness: number,
  sweepZMin: number,
  sweepZMax: number,
  curveArch: number,
  seedValue: number,
): Mesh {
  const positions: number[] = []
  const normals: number[] = []
  const uvs: number[] = []
  const indices: number[] = []
  const rand = seeded(seedValue)
  const segs = 6
  const sides = 4
  let vertexOffset = 0

  for (let i = 0; i < count; i++) {
    const theta = (i / count) * Math.PI * 2 + (rand() - 0.5) * (Math.PI / count) * 0.45
    const dirX = Math.cos(theta)
    const dirY = Math.sin(theta)
    const tanX = -dirY
    const tanY = dirX
    const outerR = outerRadiusMin + rand() * (outerRadiusMax - outerRadiusMin)
    const sweepZ = sweepZMin + rand() * (sweepZMax - sweepZMin)
    const thick = baseThickness * (0.78 + rand() * 0.44)
    const zBase = (rand() - 0.5) * 0.04
    const swirl = (rand() - 0.5) * 0.08

    for (let s = 0; s <= segs; s++) {
      const t = s / segs
      const radial = innerRadius + (outerR - innerRadius) * Math.pow(t, 0.88) + Math.sin(t * Math.PI) * curveArch
      const z = zBase + sweepZ * Math.pow(t, 0.92)
      const rCross = thick * Math.max(0.02, 1 - Math.pow(t, 0.9)) * (0.8 + 0.35 * Math.sin(t * Math.PI))
      const cx = dirX * radial + tanX * swirl * t * t
      const cy = dirY * radial + tanY * swirl * t * t

      for (let k = 0; k <= sides; k++) {
        const phi = (k / sides) * Math.PI * 2
        const cosP = Math.cos(phi)
        const sinP = Math.sin(phi)
        // Slight radial flattening gives razor-sharp energy fin silhouette.
        const ox = tanX * cosP * rCross * 1.15 + dirX * sinP * rCross * 0.55
        const oy = tanY * cosP * rCross * 1.15 + dirY * sinP * rCross * 0.55
        const oz = sinP * rCross * 0.72
        positions.push(cx + ox, cy + oy, z + oz)
        const len = Math.hypot(ox, oy, oz) || 1
        normals.push(ox / len, oy / len, oz / len)
        uvs.push(k / sides, t)
      }
    }

    const stride = sides + 1
    for (let s = 0; s < segs; s++) {
      for (let k = 0; k < sides; k++) {
        const a = vertexOffset + s * stride + k
        const b = a + 1
        const c = a + stride
        const d = c + 1
        indices.push(a, c, b)
        indices.push(b, c, d)
      }
    }
    vertexOffset += (segs + 1) * stride
  }

  const mesh = new Mesh(name, scene)
  const vd = new VertexData()
  vd.positions = positions
  vd.normals = normals
  vd.uvs = uvs
  vd.indices = indices
  vd.applyToMesh(mesh)
  mesh.isPickable = false
  return mesh
}

export function createKamehamehaBeam(
  scene: Scene,
  geometry: ReturnType<typeof makeGeometry>,
  parent?: TransformNode,
): KamehamehaBeamEffect {
  const root = new TransformNode('kamehameha beam root', scene)
  if (parent) root.parent = parent

  // True DBZ vibrant layering: royal-blue ALPHA_COMBINE outer glow stays rich
  // on both Night and bright Sky backdrops; cyan/white ALPHA_ADD inner layers blaze.
  const headCoreMat = makeFresnelGlowMaterial(geometry, 'kame head core', '#ffffff', Constants.ALPHA_ADD, 0.14, 1.45)
  const headRimMat = makeFresnelGlowMaterial(geometry, 'kame head rim', '#5cf6ff', Constants.ALPHA_ADD, 0.05, 1.9)
  const headAuraInnerMat = makeFresnelGlowMaterial(geometry, 'kame head aura inner', '#1b6cff', Constants.ALPHA_COMBINE, 0.02, 2.3)
  const headAuraOuterMat = makeFresnelGlowMaterial(geometry, 'kame head aura outer', '#1148ff', Constants.ALPHA_COMBINE, 0.0, 3.0)

  const shaftCoreMat = makeFresnelGlowMaterial(geometry, 'kame shaft core', '#ffffff', Constants.ALPHA_ADD, 0.18, 1.4)
  const shaftSheathInnerMat = makeFresnelGlowMaterial(geometry, 'kame shaft sheath inner', '#42f4ff', Constants.ALPHA_ADD, 0.05, 1.9)
  const shaftSheathOuterMat = makeFresnelGlowMaterial(geometry, 'kame shaft sheath outer', '#0adfff', Constants.ALPHA_COMBINE, 0.03, 2.15)
  const shaftAuraInnerMat = makeFresnelGlowMaterial(geometry, 'kame shaft aura inner', '#1d6eff', Constants.ALPHA_COMBINE, 0.02, 2.35)
  const shaftAuraOuterMat = makeFresnelGlowMaterial(geometry, 'kame shaft aura outer', '#1048ff', Constants.ALPHA_COMBINE, 0.0, 2.95)

  const ribbonsCyanMat = makeFresnelGlowMaterial(geometry, 'kame ribbons cyan', '#6cf8ff', Constants.ALPHA_ADD, 0.28, 1.1)
  const ribbonsWhiteMat = makeFresnelGlowMaterial(geometry, 'kame ribbons white', '#e8feff', Constants.ALPHA_ADD, 0.34, 1.0)

  const flareOuterMat = makeFresnelGlowMaterial(geometry, 'kame flare outer', '#185eff', Constants.ALPHA_COMBINE, 0.08, 1.75)
  const flareMidMat = makeFresnelGlowMaterial(geometry, 'kame flare mid', '#24eeff', Constants.ALPHA_ADD, 0.12, 1.5)
  const flareInnerMat = makeFresnelGlowMaterial(geometry, 'kame flare inner', '#ffffff', Constants.ALPHA_ADD, 0.24, 1.25)
  const wispsForwardMat = makeFresnelGlowMaterial(geometry, 'kame wisps forward', '#5cf6ff', Constants.ALPHA_ADD, 0.14, 1.6)
  const impactCoreMat = makeFresnelGlowMaterial(geometry, 'kame impact core', '#ffffff', Constants.ALPHA_ADD, 0.16, 1.4)
  const impactAuraMat = makeFresnelGlowMaterial(geometry, 'kame impact aura', '#25d8ff', Constants.ALPHA_COMBINE, 0.04, 2.1)

  // 4 concentric feathered smooth spheres at the muzzle origin (z = 0).
  const headCore = CreateSphere('kame head core mesh', { diameter: 0.28, segments: 24 }, scene)
  headCore.parent = root
  headCore.material = headCoreMat
  headCore.alphaIndex = 40
  headCore.isPickable = false

  const headRim = CreateSphere('kame head rim mesh', { diameter: 0.42, segments: 24 }, scene)
  headRim.parent = root
  headRim.material = headRimMat
  headRim.alphaIndex = 32
  headRim.isPickable = false

  const headAuraInner = CreateSphere('kame head aura inner mesh', { diameter: 0.56, segments: 24 }, scene)
  headAuraInner.parent = root
  headAuraInner.material = headAuraInnerMat
  headAuraInner.alphaIndex = 14
  headAuraInner.isPickable = false

  const headAuraOuter = CreateSphere('kame head aura outer mesh', { diameter: 0.78, segments: 22 }, scene)
  headAuraOuter.parent = root
  headAuraOuter.material = headAuraOuterMat
  headAuraOuter.alphaIndex = 8
  headAuraOuter.isPickable = false

  // Sleek high-tessellation smooth shaft tubes along +Z (0..1).
  const shaftCore = buildSmoothBeamTube('kame shaft core mesh', scene, 0.085, 32, 32, 0, 1, 0.03, 0.08)
  shaftCore.parent = root
  shaftCore.material = shaftCoreMat
  shaftCore.alphaIndex = 38

  const shaftSheathInner = buildSmoothBeamTube('kame shaft sheath inner mesh', scene, 0.13, 32, 48, 0.022, 3.0, 0.035, 0.085)
  shaftSheathInner.parent = root
  shaftSheathInner.material = shaftSheathInnerMat
  shaftSheathInner.alphaIndex = 28

  const shaftSheathOuter = buildSmoothBeamTube('kame shaft sheath outer mesh', scene, 0.165, 32, 48, 0.028, 3.5, 0.04, 0.09)
  shaftSheathOuter.parent = root
  shaftSheathOuter.material = shaftSheathOuterMat
  shaftSheathOuter.alphaIndex = 22

  const shaftAuraInner = buildSmoothBeamTube('kame shaft aura inner mesh', scene, 0.215, 32, 48, 0.025, 2.5, 0.045, 0.10)
  shaftAuraInner.parent = root
  shaftAuraInner.material = shaftAuraInnerMat
  shaftAuraInner.alphaIndex = 12

  const shaftAuraOuter = buildSmoothBeamTube('kame shaft aura outer mesh', scene, 0.285, 28, 40, 0.018, 2.0, 0.055, 0.12)
  shaftAuraOuter.parent = root
  shaftAuraOuter.material = shaftAuraOuterMat
  shaftAuraOuter.alphaIndex = 6

  // 7 sleek twisting plasma ribbons streaming swiftly along the shaft.
  const ribbonsCyan = buildPlasmaRibbonsMesh('kame ribbons cyan mesh', scene, 4, 0.105, 0.148, 0.014, 1.35, 505)
  ribbonsCyan.parent = root
  ribbonsCyan.material = ribbonsCyanMat
  ribbonsCyan.alphaIndex = 30

  const ribbonsWhite = buildPlasmaRibbonsMesh('kame ribbons white mesh', scene, 3, 0.088, 0.122, 0.009, 1.75, 606)
  ribbonsWhite.parent = root
  ribbonsWhite.material = ribbonsWhiteMat
  ribbonsWhite.alphaIndex = 34

  // Compact fierce 3D swept-back comet crown spikes + forward side wisps.
  const flareOuter = buildCrownSpikesMesh('kame flare outer mesh', scene, 14, 0.12, 0.26, 0.44, 0.042, -0.18, -0.40, 0.04, 303)
  flareOuter.parent = root
  flareOuter.material = flareOuterMat
  flareOuter.alphaIndex = 16

  const flareMid = buildCrownSpikesMesh('kame flare mid mesh', scene, 12, 0.10, 0.20, 0.35, 0.032, -0.12, -0.28, 0.03, 202)
  flareMid.parent = root
  flareMid.material = flareMidMat
  flareMid.alphaIndex = 26

  const flareInner = buildCrownSpikesMesh('kame flare inner mesh', scene, 10, 0.08, 0.15, 0.26, 0.024, -0.07, -0.18, 0.02, 101)
  flareInner.parent = root
  flareInner.material = flareInnerMat
  flareInner.alphaIndex = 36

  const wispsForward = buildCrownSpikesMesh('kame wisps forward mesh', scene, 8, 0.14, 0.19, 0.25, 0.016, 0.36, 0.92, 0.03, 404)
  wispsForward.parent = root
  wispsForward.material = wispsForwardMat
  wispsForward.alphaIndex = 24

  // Pre-allocated obstacle impact flare spheres (shown only when clamped by an obstacle).
  const impactCore = CreateSphere('kame impact core mesh', { diameter: 0.42, segments: 18 }, scene)
  impactCore.parent = root
  impactCore.material = impactCoreMat
  impactCore.alphaIndex = 41
  impactCore.isPickable = false
  impactCore.setEnabled(false)

  const impactAura = CreateSphere('kame impact aura mesh', { diameter: 0.82, segments: 18 }, scene)
  impactAura.parent = root
  impactAura.material = impactAuraMat
  impactAura.alphaIndex = 20
  impactAura.isPickable = false
  impactAura.setEnabled(false)

  // Pre-allocated pool of 26 crisp glowing orb spark motes.
  const rand = seeded(73129)
  const sparks: Mesh[] = []
  const sparkMats: StandardMaterial[] = []
  const sparkAngles = new Float32Array(KAME_SPARK_COUNT)
  const sparkRadii = new Float32Array(KAME_SPARK_COUNT)
  const sparkSpeeds = new Float32Array(KAME_SPARK_COUNT)
  const sparkOffsets = new Float32Array(KAME_SPARK_COUNT)
  const sparkSizes = new Float32Array(KAME_SPARK_COUNT)

  for (let i = 0; i < KAME_SPARK_COUNT; i++) {
    sparkAngles[i] = rand() * Math.PI * 2
    sparkRadii[i] = 0.16 + rand() * 0.24
    sparkSpeeds[i] = 0.65 + rand() * 1.15
    sparkOffsets[i] = rand()
    sparkSizes[i] = 0.032 + rand() * 0.044

    const mat = makeSolidGlowMaterial(
      geometry,
      `kame spark mat ${i}`,
      i % 3 === 0 ? '#ffffff' : '#5cf6ff',
      Constants.ALPHA_ADD,
    )
    const spark = CreateSphere(`kame spark ${i}`, { diameter: 1, segments: 8 }, scene)
    spark.parent = root
    spark.material = mat
    spark.alphaIndex = 42
    spark.isPickable = false
    spark.setEnabled(false)
    sparks.push(spark)
    sparkMats.push(mat)
  }

  let disposed = false
  root.onDisposeObservable.add(() => {
    if (disposed) return
    disposed = true
    headCoreMat.dispose(false, false)
    headRimMat.dispose(false, false)
    headAuraInnerMat.dispose(false, false)
    headAuraOuterMat.dispose(false, false)
    shaftCoreMat.dispose(false, false)
    shaftSheathInnerMat.dispose(false, false)
    shaftSheathOuterMat.dispose(false, false)
    shaftAuraInnerMat.dispose(false, false)
    shaftAuraOuterMat.dispose(false, false)
    ribbonsCyanMat.dispose(false, false)
    ribbonsWhiteMat.dispose(false, false)
    flareInnerMat.dispose(false, false)
    flareMidMat.dispose(false, false)
    flareOuterMat.dispose(false, false)
    wispsForwardMat.dispose(false, false)
    impactCoreMat.dispose(false, false)
    impactAuraMat.dispose(false, false)
    for (let i = 0; i < sparkMats.length; i++) sparkMats[i].dispose(false, false)
  })

  return {
    root,
    headCore,
    headRim,
    headAuraInner,
    headAuraOuter,
    shaftCore,
    shaftSheathInner,
    shaftSheathOuter,
    shaftAuraInner,
    shaftAuraOuter,
    ribbonsCyan,
    ribbonsWhite,
    flareInner,
    flareMid,
    flareOuter,
    wispsForward,
    impactCore,
    impactAura,
    headCoreMat,
    headRimMat,
    headAuraInnerMat,
    headAuraOuterMat,
    shaftCoreMat,
    shaftSheathInnerMat,
    shaftSheathOuterMat,
    shaftAuraInnerMat,
    shaftAuraOuterMat,
    ribbonsCyanMat,
    ribbonsWhiteMat,
    flareInnerMat,
    flareMidMat,
    flareOuterMat,
    wispsForwardMat,
    impactCoreMat,
    impactAuraMat,
    sparks,
    sparkMats,
    sparkAngles,
    sparkRadii,
    sparkSpeeds,
    sparkOffsets,
    sparkSizes,
  }
}
