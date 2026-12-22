import { MaterialPluginBase } from '@babylonjs/core/Materials/materialPluginBase'
import { color, type makeGeometry } from './geometry'
import { Color3 } from '@babylonjs/core/Maths/math.color'
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture'
import { Texture } from '@babylonjs/core/Materials/Textures/texture'
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { CreateCylinder } from '@babylonjs/core/Meshes/Builders/cylinderBuilder'
import { CreateSphere } from '@babylonjs/core/Meshes/Builders/sphereBuilder'
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh'
import type { Scene } from '@babylonjs/core/scene'

export const sunsetPosition = { x: -5, y: 19.5, z: -112 } as const

export function sunDisc(scene: Scene, name: string, diameter: number, height: number, depth: number, material: StandardMaterial) {
  const disc = CreateCylinder(name, { diameter, height, tessellation: 8 }, scene)
  disc.rotation.set(Math.PI / 2, 0, Math.PI / 8)
  disc.position.set(sunsetPosition.x, sunsetPosition.y, sunsetPosition.z - depth)
  disc.material = material
  return disc
}

class SunsetHaze extends MaterialPluginBase {
  constructor(material: StandardMaterial) {
    super(material, 'SunsetHaze', 200)
    this._enable(true)
  }

  getCustomCode(stage: string) {
    if (stage !== 'fragment') return null
    return {
      CUSTOM_FRAGMENT_BEFORE_FOG: `
        vec3 skyRay = normalize(vPositionW - vEyePosition.xyz);
        vec3 solarRay = normalize(vec3(${sunsetPosition.x.toFixed(2)}, ${sunsetPosition.y.toFixed(2)}, ${sunsetPosition.z.toFixed(2)}) - vEyePosition.xyz);
        float alignment = max(0.0, dot(skyRay, solarRay));
        float halo = pow(alignment, 24.0);
        color.rgb = mix(color.rgb, vec3(1.0, 0.70, 0.36), halo * 0.52);
        color.rgb += vec3(0.19, 0.20, 0.11) * halo * halo * halo;
        // Broken ribbons of high cloud catch the last light above the mountains.
        // Snap cloud bands in world space to match the stepped shoreline silhouettes.
        vec2 wind = floor(skyRay.xz / max(0.08, skyRay.y) * 24.0) / 24.0;
        float variation = sin(wind.x * 2.7 + sin(wind.y * 1.9)) + sin(wind.y * 6.0 - wind.x);
        float wisps = smoothstep(1.1, 1.95, variation + 0.18 * sin(wind.y * 31.0));
        wisps *= smoothstep(0.10, 0.25, skyRay.y) * (1.0 - smoothstep(0.39, 0.66, skyRay.y));
        color.rgb = mix(color.rgb, vec3(1.0, 0.81, 0.66), wisps * 0.28);`,
    }
  }
}

// Seamless spherical Sunset Resort sky dome (CreateSphere BACKSIDE — eliminates cylinder cap seam).
// Radius must stay well beyond the sky track's farthest camera excursion
// (~180 m past the west hairpin), or the dome surface crosses the view and
// cuts the scene in half there.
export const skyDomeRadius = 360

export function makeSunsetSkyDome(scene: Scene, radius = skyDomeRadius, centerY = 0, centerZ = 0) {
  const tex = new DynamicTexture('sunset spherical sky', { width: 16, height: 512 }, scene, false, Texture.BILINEAR_SAMPLINGMODE)
  const ctx = tex.getContext()
  const grad = ctx.createLinearGradient(0, 0, 0, 512)
  // Babylon CreateSphere maps +Y (zenith) to v = 0 (Canvas bottom with invertY=true) and -Y to v = 1 (Canvas top).
  // Bottom half (nadir -> horizon): deep twilight sea reflection
  grad.addColorStop(0.00, '#183854')
  grad.addColorStop(0.43, '#2d5776')
  // Horizon -> Zenith: honey gold -> vivid orange -> coral rose -> mauve -> twilight violet-blue
  grad.addColorStop(0.485, '#ffcf72')
  grad.addColorStop(0.505, '#ffdf91')
  grad.addColorStop(0.54, '#ffab74')
  grad.addColorStop(0.60, '#f78777')
  grad.addColorStop(0.68, '#bc648a')
  grad.addColorStop(0.78, '#795b8c')
  grad.addColorStop(0.90, '#434080')
  grad.addColorStop(1.00, '#4c4280')
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, 16, 512)
  tex.wrapU = Texture.CLAMP_ADDRESSMODE
  tex.wrapV = Texture.CLAMP_ADDRESSMODE
  tex.update()

  const mat = new StandardMaterial('sunset spherical sky mat', scene)
  mat.disableLighting = true
  mat.emissiveTexture = tex
  new SunsetHaze(mat)
  mat.specularColor = Color3.Black()
  mat.backFaceCulling = false
  mat.fogEnabled = false
  mat.disableDepthWrite = true

  const mesh = CreateSphere('sunset sky dome', {
    diameter: radius * 2,
    segments: 24,
    sideOrientation: Mesh.BACKSIDE,
  }, scene)
  mesh.position.set(0, centerY, centerZ)
  mesh.material = mat
  mesh.isPickable = false
  mesh.infiniteDistance = false
  mesh.freezeWorldMatrix()

  function setNight(night: number) {
    const t = Math.max(0, Math.min(1, night))
    // Smoothly fade the sunset dome into scene.clearColor (starry night indigo) without redrawing the texture.
    mat.alpha = Math.max(0.08, 1 - t * 0.92)
  }

  return { mesh, material: mat, setNight }
}

// The same star field surrounds both cameras, including the zenith.
export function makeStadiumSky(scene: Scene, { box, paint }: ReturnType<typeof makeGeometry>) {
  const dome = makeSunsetSkyDome(scene)
  const material = paint('stadium night stars', '#ffffff')
  material.disableLighting = true
  material.emissiveColor = color('#e1eaff')
  material.fogEnabled = false
  const parts: Mesh[] = []
  for (let i = 0; i < 180; i++) {
    const azimuth = i * 2.399963
    const y = 0.14 + i * 0.84 / 179
    const reach = 100 * Math.sqrt(1 - y * y)
    const size = i % 7 === 0 ? 0.45 : i % 3 === 0 ? 0.31 : 0.20
    parts.push(box('voxel star', Math.cos(azimuth) * reach, y * 100, Math.sin(azimuth) * reach, size, size, size, material))
  }
  const stars = Mesh.MergeMeshes(parts, true, true)!
  stars.name = 'stadium night stars'
  stars.isPickable = false
  stars.freezeWorldMatrix()
  function setNight(night: number, enabled = true) {
    dome.setNight(night)
    material.alpha = Math.max(0, Math.min(1, (night - 0.12) / 0.65))
    stars.setEnabled(enabled && material.alpha > 0.01)
  }
  setNight(0)
  return { mesh: dome.mesh, stars, setNight }
}

// Crisp 128x128 pixel-art sunset cobblestone/brick paving texture (NEAREST_SAMPLINGMODE).
// Where a spot on the ground falls on the paver texture, the same everywhere.
export const plazaPaverUv = (x: number, z: number): [number, number] => [(x + 16.7) / 3.34, (z - 19.7) * 6 / 19.6]

export function makePlazaPaverTexture(scene: Scene, uScale = 10, vScale = 6) {
  const size = 128
  const tex = new DynamicTexture('sunset pixel pavers 128', { width: size, height: size }, scene, false, Texture.NEAREST_SAMPLINGMODE)
  const ctx = tex.getContext()
  // Warm terracotta mortar/grout base
  ctx.fillStyle = '#9a7259'
  ctx.fillRect(0, 0, size, size)

  const shades = ['#e3ae80', '#d89d70', '#ce9066', '#ebb98c', '#dc9e72', '#d2956b']
  const highlights = ['#e6b68d', '#ddab82', '#d6a27a', '#ebbe96', '#e0af87', '#d8a67e']
  const lowlights = ['#b67b55', '#aa704d', '#a26746', '#be835c', '#b07550', '#a76c4a']
  const rows = 8
  const rowH = size / rows // 16px per course

  for (let row = 0; row < rows; row++) {
    const y = row * rowH
    const offset = (row % 2) * 16
    const cols = 4
    const colW = size / cols // 32px per brick
    for (let col = -1; col <= cols; col++) {
      const x = col * colW + offset
      const seed = ((row * 31 + (col + 4) * 17) & 0xff) % shades.length
      const bx = x + 1
      const by = y + 1
      const bw = colW - 2
      const bh = rowH - 2
      ctx.fillStyle = shades[seed]
      ctx.fillRect(bx, by, bw, bh)
      // Top & left sunlit bevel (1px pixel-art edge)
      ctx.fillStyle = highlights[seed]
      ctx.fillRect(bx, by, bw, 2)
      ctx.fillRect(bx, by, 2, bh - 1)
      // Bottom & right warm shade edge
      ctx.fillStyle = lowlights[seed]
      ctx.fillRect(bx, by + bh - 2, bw, 2)
      ctx.fillRect(bx + bw - 2, by + 1, 2, bh - 1)
      // Subtle internal stone speckles
      ctx.fillStyle = highlights[(seed + 2) % highlights.length]
      ctx.fillRect(bx + 5 + (seed % 7) * 2, by + 4 + (row % 3) * 2, 3, 2)
      ctx.fillStyle = lowlights[(seed + 3) % lowlights.length]
      ctx.fillRect(bx + 14 + (seed % 5) * 2, by + 7 + (col % 2) * 2, 3, 2)
      // Occasional subtle moss pixel accents along mortar edges
      if ((row * 7 + col * 13) % 11 === 0) {
        ctx.fillStyle = '#5c7d42'
        ctx.fillRect(bx, by + bh, 5, 1)
        ctx.fillStyle = '#73964d'
        ctx.fillRect(bx + 1, by + bh - 1, 3, 1)
      }
    }
  }
  tex.wrapU = Texture.WRAP_ADDRESSMODE
  tex.wrapV = Texture.WRAP_ADDRESSMODE
  tex.uScale = uScale
  tex.vScale = vScale
  tex.update()
  return tex
}

// Animated 64x64 pixel-art deep sunset ocean ripple texture (NEAREST_SAMPLINGMODE).
export function makeOceanRippleTexture(scene: Scene, uScale = 26, vScale = 24) {
  const size = 64
  const tex = new DynamicTexture('sunset ocean ripples', { width: size, height: size }, scene, false, Texture.NEAREST_SAMPLINGMODE)
  const ctx = tex.getContext()
  ctx.fillStyle = '#19446e'
  ctx.fillRect(0, 0, size, size)
  // Subtle horizontal voxel wave bands
  for (let i = 0; i < 42; i++) {
    const x = (i * 19 + 5) % size
    const y = (i * 11 + 3) % size
    const w = 6 + (i % 4) * 3
    ctx.fillStyle = i % 3 === 0 ? '#21688a' : i % 3 === 1 ? '#20345b' : '#137f99'
    ctx.fillRect(x, y, w, 2)
    if (x + w > size) ctx.fillRect(0, y, x + w - size, 2)
  }
  // Bright crests that catch the sun glint in the water material
  for (let i = 0; i < 22; i++) {
    const x = (i * 23 + 9) % (size - 4)
    const y = (i * 17 + 7) % (size - 2)
    ctx.fillStyle = i % 2 === 0 ? '#39969e' : '#58b7b6'
    ctx.fillRect(x, y, 3, 1)
  }
  tex.wrapU = Texture.WRAP_ADDRESSMODE
  tex.wrapV = Texture.WRAP_ADDRESSMODE
  tex.uScale = uScale
  tex.vScale = vScale
  tex.update()

  function update(nowMs: number) {
    const t = nowMs * 0.00018
    tex.uOffset = (t * 0.65) % 1
    tex.vOffset = Math.sin(t * 1.4) * 0.08
  }
  return { texture: tex, update }
}

// Applies warm honey-gold emissive glow to all `lantern_core` materials on loaded Forma GLB models.
export function boostLanternMaterials(meshes: readonly AbstractMesh[], nightFactor = 0) {
  const warm = Color3.FromHexString('#ffca57')
  const bright = Color3.FromHexString('#ffe282')
  const emissive = Color3.Lerp(warm, bright, Math.max(0, Math.min(1, nightFactor))).scale(1.1 + nightFactor * 0.45)
  const seen = new Set<unknown>()
  for (const mesh of meshes) {
    const mat = mesh.material
    if (!mat || seen.has(mat)) continue
    seen.add(mat)
    if (!mat.name.toLowerCase().includes('lantern_core')) continue
    if (mat instanceof PBRMaterial) {
      mat.emissiveColor = emissive.clone()
      mat.emissiveIntensity = 1.45 + nightFactor * 0.45
      mat.unlit = false
    } else if (mat instanceof StandardMaterial) {
      mat.emissiveColor = emissive.clone()
      mat.disableLighting = true
    }
  }
}
